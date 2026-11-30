const { OAuth2Client } = require('google-auth-library');
const { Firestore } = require('@google-cloud/firestore');
const path = require('path');
const os = require('os');
const fs = require('fs');

const PROJECT_ID = 'tiendapraxis';
const configPath = path.join(os.homedir(), '.config/configstore/firebase-tools.json');
const config = JSON.parse(fs.readFileSync(configPath, 'utf8'));
const tokens = config.tokens;

const oauth2Client = new OAuth2Client(
  '563584335869-fgrhgmd47bqnekij5i8b5pr03ho849e6.apps.googleusercontent.com',
  'j9iVZfS8kkqWEntmZJbEhFZQ',
  'urn:ietf:wg:oauth:2.0:oob'
);
oauth2Client.setCredentials({ refresh_token: tokens.refresh_token, access_token: tokens.access_token });

const db = new Firestore({ projectId: PROJECT_ID, authClient: oauth2Client });

async function scanProducts() {
  console.log('\n══════════════════════════════════════════════════');
  console.log('  PRODUCTS COLLECTION SCAN');
  console.log('══════════════════════════════════════════════════\n');

  const snap = await db.collection('products').get();
  const all = snap.docs.map(d => ({ id: d.id, ...d.data() }));
  console.log(`Total products in Firestore: ${all.length}\n`);

  // publishStatus breakdown
  const byStatus = {};
  all.forEach(p => { const s = p.publishStatus || 'MISSING'; byStatus[s] = (byStatus[s]||0)+1; });
  console.log('📊 By publishStatus:');
  Object.entries(byStatus).sort().forEach(([k,v]) => {
    const icon = k==='published'?'✅':k==='draft'?'📝':k==='archived'?'🗄️':'❓';
    console.log(`   ${icon} ${k}: ${v}`);
  });

  // active breakdown
  const actTrue  = all.filter(p => p.active === true).length;
  const actFalse = all.filter(p => p.active === false).length;
  const actMiss  = all.filter(p => p.active === undefined || p.active === null).length;
  console.log('\n📊 By active field:');
  console.log(`   ✅ active=true    : ${actTrue}`);
  console.log(`   ❌ active=false   : ${actFalse}`);
  console.log(`   ❓ active=MISSING : ${actMiss} (legacy, shown on storefront)`);

  // invisible
  const invisible = all.filter(p => p.active === false);
  console.log(`\n🚫 INVISIBLE on /comprar (active=false): ${invisible.length}`);
  invisible.forEach(p => console.log(`   - [${p.sku||'NO-SKU'}] ${String(p.name?.es||p.name?.en||'?').slice(0,40)} | publishStatus: ${p.publishStatus||'MISSING'}`));

  // draft but visible (storefront doesn't check publishStatus for products)
  const draftsVisible = all.filter(p => p.publishStatus === 'draft' && p.active !== false);
  console.log(`\n⚠️  DRAFT but VISIBLE (storefront ignores publishStatus for products): ${draftsVisible.length}`);
  draftsVisible.forEach(p => console.log(`   - [${p.sku||'NO-SKU'}] ${String(p.name?.es||p.name?.en||'?').slice(0,40)}`));

  // stubs
  const stubs = all.filter(p => Array.isArray(p.tags) && p.tags.includes('stub'));
  console.log(`\n🔧 STUBS (procurement quick-create, likely incomplete): ${stubs.length}`);
  stubs.forEach(p => console.log(`   - [${p.sku}] ${String(p.name?.es||'').slice(0,40)} | active: ${p.active} | publishStatus: ${p.publishStatus}`));

  // missing critical fields
  const noImage    = all.filter(p => !p.images?.main || p.images.main === '');
  const noPrice    = all.filter(p => !p.price || p.price === 0);
  const noSlug     = all.filter(p => !p.slug || p.slug === '');
  const noBrand    = all.filter(p => !p.brand || p.brand === '' || p.brand === 'GENERIC');
  const noCategory = all.filter(p => !p.categoryId || p.categoryId === '' || p.categoryId === 'uncategorized');

  console.log('\n⚠️  INCOMPLETE (missing critical fields):');
  console.log(`   No/empty image  : ${noImage.length}`);
  console.log(`   No/zero price   : ${noPrice.length}`);
  console.log(`   No slug         : ${noSlug.length}`);
  console.log(`   No/generic brand: ${noBrand.length}`);
  console.log(`   No/uncategorized: ${noCategory.length}`);

  if (noImage.length > 0) {
    console.log('\n   No-image detail:');
    noImage.slice(0,10).forEach(p => console.log(`     [${p.sku||'NO-SKU'}] ${String(p.name?.es||p.name?.en||'?').slice(0,40)} | active:${p.active??'?'} | publishStatus:${p.publishStatus||'?'}`));
    if (noImage.length > 10) console.log(`     ... and ${noImage.length-10} more`);
  }

  const visibleNow = all.filter(p => p.active !== false);
  console.log(`\n✅ VISIBLE on /comprar right now: ${visibleNow.length} products`);
}

async function scanKits() {
  console.log('\n══════════════════════════════════════════════════');
  console.log('  PRODUCT KITS SCAN');
  console.log('══════════════════════════════════════════════════\n');

  const snap = await db.collection('productKits').get();
  const all = snap.docs.map(d => ({ id: d.id, ...d.data() }));
  console.log(`Total kits in Firestore: ${all.length}\n`);

  if (all.length === 0) { console.log('   (no kits found)\n'); return; }

  all.forEach(k => {
    const visible = k.active === true && k.publishStatus === 'published';
    const icon = visible ? '✅' : '🚫';
    const reasons = [];
    if (k.active !== true) reasons.push(`active=${k.active??'MISSING'}`);
    if (k.publishStatus !== 'published') reasons.push(`publishStatus='${k.publishStatus||'MISSING'}'`);
    console.log(`${icon} [${k.sku||'NO-SKU'}] ${String(k.name?.es||k.name?.en||'?').slice(0,45)}`);
    console.log(`   active:${k.active??'?'} | publishStatus:${k.publishStatus||'?'} | components:${k.components?.length??0} | price:$${k.price||0}`);
    if (!visible) console.log(`   Hidden because: ${reasons.join(', ')}`);
  });

  const visible = all.filter(k => k.active === true && k.publishStatus === 'published');
  console.log(`\n✅ VISIBLE in combos section: ${visible.length} / ${all.length} kits`);
}

async function main() {
  try {
    await scanProducts();
    await scanKits();
    console.log('\n══════════════════════════════════════════════════');
    console.log('  SCAN COMPLETE');
    console.log('══════════════════════════════════════════════════\n');
  } catch (err) { console.error('Error:', err.message); }
}
main();
