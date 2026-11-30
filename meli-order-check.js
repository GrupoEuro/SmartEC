const admin = require('./functions/node_modules/firebase-admin');
admin.initializeApp({ projectId: 'tiendapraxis' });
const db = admin.firestore();

async function run() {
    const cfgSnap = await db.collection('config').doc('integrations').get();
    const meli = cfgSnap.data()?.meli;
    if (!meli?.accessToken) { console.error('No meli.accessToken in config/integrations'); process.exit(1); }
    
    const token = meli.accessToken;
    const headers = { 'Authorization': `Bearer ${token}`, 'Accept': 'application/json' };
    const orderIds = ['2000018164631664', '2000018165271400'];

    for (const orderId of orderIds) {
        console.log('\n═══════════════════════════════════════════════');
        console.log(`ORDER: ML-${orderId}`);
        console.log('═══════════════════════════════════════════════');

        const orderRes = await fetch(`https://api.mercadolibre.com/orders/${orderId}`, { headers });
        const order = await orderRes.json();
        if (order.error) { console.log('API Error:', order.error, order.message); continue; }

        console.log(`MeLi order.status:         ${order.status}`);
        console.log(`MeLi order.status_detail:  ${order.status_detail}`);
        console.log(`Date Created:              ${order.date_created}`);
        console.log(`Last Updated:              ${order.last_updated}`);
        console.log(`Buyer:                     ${order.buyer?.nickname}`);

        const shipId = order.shipping?.id;
        console.log(`\nShipping ID:               ${shipId ?? 'none'}`);
        
        if (shipId) {
            const shipRes = await fetch(`https://api.mercadolibre.com/shipments/${shipId}`, { headers });
            const ship = await shipRes.json();
            console.log(`MeLi ship.status:          ${ship.status}`);
            console.log(`MeLi ship.substatus:       ${ship.substatus}`);
            console.log(`MeLi ship.mode:            ${ship.mode}`);
            console.log(`MeLi ship.logistic_type:   ${ship.logistic_type}`);
            console.log(`Tracking:                  ${ship.tracking_number ?? 'not yet'}`);
            const hist = ship.status_history || {};
            ['date_first_printed','date_handling','date_ready_to_ship','date_shipped','date_delivered','date_not_delivered'].forEach(k => {
                if (hist[k]) console.log(`  ${k}: ${hist[k]}`);
            });
        }

        // Compare with Firestore
        const fsSnap = await db.collection('orders').where('orderId', '==', `ML-${orderId}`).limit(1).get();
        if (!fsSnap.empty) {
            const d = fsSnap.docs[0].data();
            console.log(`\nOur Firestore says:`);
            console.log(`  status:         ${d.status}`);
            console.log(`  meliShipStatus: ${d.meliShipStatus ?? 'NOT SET'}`);
            console.log(`  meliSubstatus:  ${d.meliSubstatus ?? 'NOT SET'}`);
            const mismatch = (ship) => {
                if (d.status === 'shipped' && ship?.status === 'ready_to_ship') return '⚠ BUG: should be processing';
                return '✅ OK';
            };
        } else {
            console.log(`\n⚠  No Firestore record found for ML-${orderId}`);
        }
    }
    process.exit(0);
}
run().catch(e => { console.error('Error:', e.message); process.exit(1); });
