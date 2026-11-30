const admin = require('firebase-admin');
const serviceAccount = require('/Users/SaulFigueroa/firebase-service-account.json');

if (!admin.apps.length) {
    admin.initializeApp({ credential: admin.credential.cert(serviceAccount) });
}
const db = admin.firestore();

async function run() {
    console.log('Reading config/integrations...');
    const doc = await db.collection('config').doc('integrations').get();
    if (!doc.exists) {
        console.log('Document config/integrations DOES NOT EXIST!');
        return;
    }

    const data = doc.data();
    console.log('Doc keys:', Object.keys(data));
    console.log('MeLi data present:', !!data.meli);
    if (data.meli) {
        console.log('MeLi keys:', Object.keys(data.meli));
        console.log('Access token length:', data.meli.accessToken?.length);
    }
}

run().catch(console.error);
