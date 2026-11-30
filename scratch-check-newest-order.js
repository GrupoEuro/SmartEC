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
  'j9iVZfS8zyPyOgRXQE7zKoZ_',
  'urn:ietf:wg:oauth:2.0:oob'
);
oauth2Client.setCredentials({ refresh_token: tokens.refresh_token, access_token: tokens.access_token });

const db = new Firestore({
  projectId: PROJECT_ID,
  authClient: oauth2Client
});

async function run() {
    console.log('Fetching all orders for numma94@gmail.com...');
    const snap = await db.collection('orders').get();
    console.log(`Fetched ${snap.size} total orders from Firestore.`);
    snap.forEach(doc => {
        const d = doc.data();
        const customer = d.customer || {};
        const email = customer.email || d.customerEmail || d.email || '';
        const uid = customer.id || d.userId || d.uid || '';

        if (email.includes('numma') || uid.includes('numma') || (customer.name && customer.name.includes('Alberto'))) {
            console.log(`\n========================================`);
            console.log(`Order ID: ${doc.id}`);
            console.log(`Order Number: ${d.orderNumber || d.orderId}`);
            console.log(`Status: ${d.status} | PaymentStatus: ${d.paymentStatus} | Source: ${d.sourceChannel}`);
            console.log(`Total: $${d.total} | CreatedAt: ${d.createdAt?.toDate ? d.createdAt.toDate() : d.createdAt}`);
            console.log(`Customer Data:`, JSON.stringify(customer, null, 2));
            console.log(`UserId: ${d.userId} | CustomerEmail: ${d.customerEmail}`);
        }
    });
}

run().catch(console.error);
