const admin = require('firebase-admin');
if (!admin.apps.length) admin.initializeApp({ projectId: 'tiendapraxis' });
const db = admin.firestore();

async function inspectCustomerOrders() {
  console.log('--- SCANNING ALL ORDERS IN FIRESTORE ---');
  const snap = await db.collection('orders').limit(100).get();
  console.log(`Total orders fetched: ${snap.size}`);
  
  snap.forEach(d => {
    const data = d.data();
    const c = data.customer || {};
    const email = c.email || data.customerEmail || data.email || 'NO_EMAIL';
    const name = c.name || data.customerName || data.name || 'NO_NAME';
    const uid = c.id || data.userId || data.uid || 'NO_UID';
    
    console.log(`\nOrder ID: ${d.id} | OrderNo: ${data.orderNumber || data.orderId || d.id}`);
    console.log(`  Customer Name: ${name} | Email: ${email} | UID: ${uid}`);
    console.log(`  Status: ${data.status} | PaymentStatus: ${data.paymentStatus || data.payment_status} | Total: $${data.total}`);
  });
}

inspectCustomerOrders().then(() => process.exit(0)).catch(err => {
  console.error(err);
  process.exit(1);
});
