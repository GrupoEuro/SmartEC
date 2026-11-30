/**
 * Directly call MeLi API using the stored MeLi access token from Firestore
 * Uses firebase-tools admin SDK approach
 */
const admin = require('firebase-admin');
const fs = require('fs');
const https = require('https');

// Initialize using application default credentials via firebase-tools
const serviceAccountPath = process.env.GOOGLE_APPLICATION_CREDENTIALS;

let app;
if (serviceAccountPath && fs.existsSync(serviceAccountPath)) {
    const serviceAccount = require(serviceAccountPath);
    app = admin.initializeApp({
        credential: admin.credential.cert(serviceAccount),
        projectId: 'tiendapraxis'
    });
} else {
    // Try using firebase-tools token from configstore
    const os = require('os');
    const path = require('path');
    const configPath = path.join(os.homedir(), '.config/configstore/firebase-tools.json');
    const config = JSON.parse(fs.readFileSync(configPath, 'utf8'));
    const tokens = config.tokens || {};
    
    // Use RefreshToken credential
    app = admin.initializeApp({
        credential: admin.credential.refreshToken({
            type: 'authorized_user',
            client_id: '563584335869-fgrhgmd47bqnekij5i8b5pr03ho849e6.apps.googleusercontent.com',
            client_secret: config.client_secret || '',
            refresh_token: tokens.refresh_token
        }),
        projectId: 'tiendapraxis'
    });
}

const db = admin.firestore();

function httpsGet(hostname, path, headers) {
    return new Promise((resolve, reject) => {
        const req = https.request({ hostname, path, headers, method: 'GET' }, res => {
            const chunks = [];
            res.on('data', c => chunks.push(c));
            res.on('end', () => resolve({
                status: res.statusCode,
                headers: res.headers,
                body: Buffer.concat(chunks)
            }));
        });
        req.on('error', reject);
        req.end();
    });
}

async function run() {
    console.log('Connecting to Firestore...');
    
    const configDoc = await db.collection('config').doc('integrations').get();
    if (!configDoc.exists) {
        console.error('❌ config/integrations document does not exist!');
        process.exit(1);
    }
    
    const data = configDoc.data();
    const meliConfig = data?.meli;
    
    if (!meliConfig) {
        console.error('❌ No meli field in config/integrations!');
        console.log('Fields available:', Object.keys(data || {}));
        process.exit(1);
    }
    
    const meliToken = meliConfig.accessToken;
    const userId = meliConfig.userId;
    
    if (!meliToken) {
        console.error('❌ No accessToken in meli config!');
        console.log('MeLi config fields:', Object.keys(meliConfig));
        process.exit(1);
    }
    
    console.log(`✅ Got MeLi token (last 8 chars): ...${meliToken.slice(-8)}`);
    console.log(`   userId: ${userId}`);
    
    const SHIPMENT_ID = '47874290223';
    
    // Call MeLi PDF label endpoint
    console.log(`\nCalling MeLi PDF label for shipment ${SHIPMENT_ID}...`);
    const resp = await httpsGet(
        'api.mercadolibre.com',
        `/shipment_labels?shipment_ids=${SHIPMENT_ID}&response_type=pdf`,
        { Authorization: `Bearer ${meliToken}` }
    );
    
    console.log(`Status: ${resp.status}`);
    console.log(`Content-Type: ${resp.headers['content-type']}`);
    console.log(`Content-Length: ${resp.headers['content-length']}`);
    console.log(`Body length: ${resp.body.length} bytes`);
    
    const bodyStr = resp.body.toString('utf8', 0, 200);
    const bodyHex = resp.body.slice(0, 8).toString('hex');
    
    console.log(`First bytes (hex): ${bodyHex}`);
    console.log(`First 200 chars: ${bodyStr.substring(0, 200)}`);
    
    if (resp.body.slice(0, 4).toString('ascii') === '%PDF') {
        console.log('\n✅ VALID PDF! Saving to /tmp/test_guia.pdf');
        fs.writeFileSync('/tmp/test_guia.pdf', resp.body);
        console.log(`Saved ${resp.body.length} bytes`);
    } else if (bodyStr.startsWith('PK')) {
        console.log('\n⚠️ Response is a ZIP file!');
        fs.writeFileSync('/tmp/test_guia.zip', resp.body);
        console.log('Saved to /tmp/test_guia.zip');
    } else {
        try {
            const json = JSON.parse(bodyStr);
            console.log('\n❌ JSON error:', JSON.stringify(json, null, 2));
        } catch {
            console.log('\n❌ Unknown binary format');
        }
    }
    
    process.exit(0);
}

run().catch(err => {
    console.error('Fatal:', err.message);
    process.exit(1);
});
