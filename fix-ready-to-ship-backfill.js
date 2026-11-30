/**
 * Backfill: Fix orders wrongly set to 'shipped' because webhook incorrectly
 * mapped meliShipStatus='ready_to_ship' → status='shipped'.
 * Correct: ready_to_ship = label printed, awaiting carrier = 'processing'
 * Run: node fix-ready-to-ship-backfill.js
 */
const admin = require('./functions/node_modules/firebase-admin');
admin.initializeApp({ projectId: 'tiendapraxis' });
const db = admin.firestore();

async function run() {
    console.log('Querying: status=shipped AND meliShipStatus=ready_to_ship...');
    const snap = await db.collection('orders')
        .where('meliShipStatus', '==', 'ready_to_ship')
        .where('status', '==', 'shipped')
        .get();
    console.log(`Found ${snap.size} incorrectly shipped orders.`);
    if (snap.size === 0) { console.log('Nothing to fix.'); process.exit(0); }
    snap.docs.slice(0,5).forEach(d => {
        const data = d.data();
        console.log(` -> ${data.orderNumber || d.id} | ${data.createdAt?.toDate?.()?.toISOString?.() ?? ''} | substatus: ${data.meliSubstatus ?? 'none'}`);
    });
    let fixed = 0;
    for (let i = 0; i < snap.docs.length; i += 400) {
        const batch = db.batch();
        snap.docs.slice(i, i+400).forEach(doc => batch.update(doc.ref, {
            status: 'processing',
            updatedAt: admin.firestore.FieldValue.serverTimestamp()
        }));
        await batch.commit();
        fixed += Math.min(400, snap.docs.length - i);
        console.log(`Patched ${fixed}/${snap.size}`);
    }
    console.log(`Done. ${fixed} orders: shipped -> processing`);
    process.exit(0);
}
run().catch(e => { console.error('Error:', e.message); process.exit(1); });
