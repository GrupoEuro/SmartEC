"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.requestSelfPasswordReset = exports.adminSetUserPassword = exports.activateUserWithToken = exports.validateActivationToken = exports.createWhatsAppInviteToken = exports.claimUserInvitation = exports.backfillUserClaims = exports.syncUserClaims = void 0;
/**
 * user-claims.ts
 * Firebase Auth custom claims sync: syncUserClaims (Firestore trigger),
 * backfillUserClaims (callable).
 */
const functions = require("firebase-functions");
const admin = require("firebase-admin");
const shared_1 = require("./shared");
const VALID_ROLES = ['SUPER_ADMIN', 'ADMIN', 'MANAGER', 'STAFF', 'OPERATIONS', 'EDITOR', 'MARKETING', 'CUSTOMER'];
exports.syncUserClaims = functions.firestore
    .document('users/{uid}')
    .onWrite(async (change, context) => {
    const uid = context.params.uid;
    // Document was deleted — revoke claims
    if (!change.after.exists) {
        await admin.auth().setCustomUserClaims(uid, { role: null });
        console.log(`[Claims] Cleared claims for deleted user: ${uid}`);
        return;
    }
    const data = change.after.data();
    if (!data)
        return;
    const role = VALID_ROLES.includes(data.role) ? data.role : 'CUSTOMER';
    try {
        await admin.auth().setCustomUserClaims(uid, { role });
        console.log(`[Claims] Set role='${role}' for uid=${uid}`);
    }
    catch (err) {
        console.error(`[Claims] Failed to set claim for uid=${uid}:`, err);
    }
});
// ─── Backfill: Set Custom Claims for All Existing Users ──────────────────────
//
// Call this ONE TIME via Firebase Console or CLI after deploying to push Claims
// to all existing users who had roles set before this function existed.
// Only callable by SUPER_ADMIN (verified via existing claims or first-run flag).
//
exports.backfillUserClaims = functions.https.onCall(async (data, context) => {
    var _a, _b;
    // Only allow this to run if the caller is already SUPER_ADMIN
    // OR if there are no admin claims yet (first-time setup)
    const callerRole = (_b = (_a = context.auth) === null || _a === void 0 ? void 0 : _a.token) === null || _b === void 0 ? void 0 : _b.role;
    if (callerRole !== 'SUPER_ADMIN') {
        throw new functions.https.HttpsError('permission-denied', 'Only SUPER_ADMIN can trigger the claims backfill.');
    }
    const usersSnapshot = await shared_1.db.collection('users').get();
    const results = [];
    for (const doc of usersSnapshot.docs) {
        const userData = doc.data();
        const uid = doc.id;
        const role = VALID_ROLES.includes(userData.role) ? userData.role : 'CUSTOMER';
        const email = userData.email || 'unknown';
        try {
            await admin.auth().setCustomUserClaims(uid, { role });
            results.push({ uid, email, role, status: 'ok' });
        }
        catch (err) {
            results.push({ uid, email, role, status: `error: ${err.message}` });
        }
    }
    console.log(`[Claims Backfill] Processed ${results.length} users.`);
    return { processed: results.length, results };
});
exports.claimUserInvitation = functions.https.onCall(async (data, context) => {
    if (!context.auth) {
        throw new functions.https.HttpsError('unauthenticated', 'Debe estar autenticado para reclamar una invitación.');
    }
    const authUid = context.auth.uid;
    const authEmail = context.auth.token.email;
    if (!authEmail) {
        throw new functions.https.HttpsError('invalid-argument', 'El correo de autenticación es nulo.');
    }
    const cleanEmail = authEmail.trim().toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
    // 1. Check if profile already exists at UID
    const userRef = shared_1.db.collection('users').doc(authUid);
    const userSnap = await userRef.get();
    if (userSnap.exists) {
        await userRef.update({ lastLogin: admin.firestore.FieldValue.serverTimestamp() });
        return { success: true, profile: userSnap.data() };
    }
    // 2. Query invitation document by email
    let inviteQuery = await shared_1.db.collection('users').where('email', '==', cleanEmail).get();
    if (inviteQuery.empty && authEmail !== cleanEmail) {
        inviteQuery = await shared_1.db.collection('users').where('email', '==', authEmail).get();
    }
    if (!inviteQuery.empty) {
        const inviteDoc = inviteQuery.docs[0];
        const inviteData = inviteDoc.data();
        const newProfile = Object.assign(Object.assign({}, inviteData), { uid: authUid, email: cleanEmail, displayName: context.auth.token.name || inviteData.displayName || cleanEmail.split('@')[0], photoURL: context.auth.token.picture || inviteData.photoURL || '', lastLogin: admin.firestore.FieldValue.serverTimestamp(), updatedAt: admin.firestore.FieldValue.serverTimestamp() });
        // Create doc at UID
        await userRef.set(newProfile);
        // Delete old temporary invite doc if ID differs
        if (inviteDoc.id !== authUid) {
            await inviteDoc.ref.delete();
        }
        // Set custom claims
        const role = inviteData.role || 'EDITOR';
        await admin.auth().setCustomUserClaims(authUid, { role });
        return { success: true, profile: newProfile };
    }
    return { success: false, reason: 'NO_INVITATION' };
});
// ─── WhatsApp Invitation Token System (4-Hour Expiration) ───────────────────────
exports.createWhatsAppInviteToken = functions.https.onCall(async (data, context) => {
    const email = data === null || data === void 0 ? void 0 : data.email;
    if (!email) {
        throw new functions.https.HttpsError('invalid-argument', 'El correo electrónico es obligatorio.');
    }
    const cleanEmail = String(email).trim().toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
    // Generate secure 32-character random string token
    const crypto = require('crypto');
    const token = crypto.randomBytes(16).toString('hex');
    const FOUR_HOURS_MS = 4 * 60 * 60 * 1000;
    const expiresAt = Date.now() + FOUR_HOURS_MS;
    const inviteRef = shared_1.db.collection('invitations').doc(token);
    await inviteRef.set({
        token,
        email: cleanEmail,
        expiresAt,
        used: false,
        createdAt: admin.firestore.FieldValue.serverTimestamp()
    });
    console.log(`[Invite Token] Created token for ${cleanEmail}, expires in 4 hours.`);
    return { success: true, token, email: cleanEmail, expiresAt };
});
exports.validateActivationToken = functions.https.onCall(async (data, context) => {
    const token = data === null || data === void 0 ? void 0 : data.token;
    if (!token) {
        return { valid: false, reason: 'TOKEN_REQUIRED' };
    }
    const inviteSnap = await shared_1.db.collection('invitations').doc(String(token)).get();
    if (!inviteSnap.exists) {
        return { valid: false, reason: 'TOKEN_NOT_FOUND' };
    }
    const inviteData = inviteSnap.data();
    if (!inviteData) {
        return { valid: false, reason: 'INVALID_DATA' };
    }
    if (inviteData.used) {
        return { valid: false, reason: 'TOKEN_ALREADY_USED' };
    }
    if (inviteData.expiresAt < Date.now()) {
        return { valid: false, reason: 'TOKEN_EXPIRED' };
    }
    const email = inviteData.email;
    // Look for user profile name if existing
    let displayName = email.split('@')[0];
    let role = 'EDITOR';
    const userSnap = await shared_1.db.collection('users').where('email', '==', email).get();
    if (!userSnap.empty) {
        const uData = userSnap.docs[0].data();
        if (uData.displayName)
            displayName = uData.displayName;
        if (uData.role)
            role = uData.role;
    }
    return {
        valid: true,
        email,
        displayName,
        role,
        expiresAt: inviteData.expiresAt
    };
});
exports.activateUserWithToken = functions.https.onCall(async (data, context) => {
    const token = data === null || data === void 0 ? void 0 : data.token;
    const password = data === null || data === void 0 ? void 0 : data.password;
    if (!token || !password) {
        throw new functions.https.HttpsError('invalid-argument', 'El token y la nueva contraseña son obligatorios.');
    }
    if (String(password).length < 6) {
        throw new functions.https.HttpsError('invalid-argument', 'La contraseña debe tener al menos 6 caracteres.');
    }
    const inviteRef = shared_1.db.collection('invitations').doc(String(token));
    const inviteSnap = await inviteRef.get();
    if (!inviteSnap.exists) {
        throw new functions.https.HttpsError('not-found', 'El enlace de activación no existe.');
    }
    const inviteData = inviteSnap.data();
    if (!inviteData) {
        throw new functions.https.HttpsError('failed-precondition', 'El enlace de activación no es válido.');
    }
    if (inviteData.used) {
        // If recently used by the same user (e.g. double submit or client reconnect), issue token smoothly
        if (inviteData.usedByUid) {
            const customToken = await admin.auth().createCustomToken(inviteData.usedByUid);
            return { success: true, customToken, email: inviteData.email, reissued: true };
        }
        throw new functions.https.HttpsError('failed-precondition', 'Este enlace ya ha sido utilizado previamente.');
    }
    if (inviteData.expiresAt < Date.now()) {
        throw new functions.https.HttpsError('deadline-exceeded', 'Este enlace ha expirado. Solicita una nueva invitación.');
    }
    const email = inviteData.email;
    // 1. Create or update user in Firebase Auth
    let userRecord;
    try {
        userRecord = await admin.auth().getUserByEmail(email);
        userRecord = await admin.auth().updateUser(userRecord.uid, { password });
    }
    catch (err) {
        if (err.code === 'auth/user-not-found') {
            userRecord = await admin.auth().createUser({
                email: email,
                password: password,
                emailVerified: true
            });
        }
        else {
            throw new functions.https.HttpsError('internal', `Error en autenticación: ${err.message}`);
        }
    }
    // 2. Fetch pre-provisioned user doc or create active staff profile
    let role = 'EDITOR';
    let allowedPortals = ['marketing', 'operations', 'customer-service', 'training'];
    const userQuerySnap = await shared_1.db.collection('users').where('email', '==', email).get();
    if (!userQuerySnap.empty) {
        const uDoc = userQuerySnap.docs[0];
        const uData = uDoc.data();
        if (uData.role)
            role = uData.role;
        if (uData.allowedPortals)
            allowedPortals = uData.allowedPortals;
        // If invitation doc was created with temporary ID, delete it
        if (uDoc.id !== userRecord.uid) {
            await uDoc.ref.delete();
        }
    }
    const userProfileData = {
        uid: userRecord.uid,
        email: email,
        displayName: userRecord.displayName || email.split('@')[0],
        role: role,
        isActive: true,
        allowedPortals: allowedPortals,
        updatedAt: admin.firestore.FieldValue.serverTimestamp(),
        lastLogin: admin.firestore.FieldValue.serverTimestamp()
    };
    // Save to Firestore UID location
    await shared_1.db.collection('users').doc(userRecord.uid).set(userProfileData, { merge: true });
    // Mark invitation token as used
    await inviteRef.update({
        used: true,
        usedAt: admin.firestore.FieldValue.serverTimestamp(),
        usedByUid: userRecord.uid
    });
    // 3. Create Custom Auth Token for instant automatic client sign-in
    const customToken = await admin.auth().createCustomToken(userRecord.uid, { role });
    console.log(`[Account Activation] User ${email} (UID: ${userRecord.uid}) successfully activated account via token.`);
    return { success: true, customToken, email };
});
// ─── Direct IT Support Password Assignment ───────────────────────────────────
exports.adminSetUserPassword = functions.https.onCall(async (data, context) => {
    var _a, _b, _c, _d;
    // 1. Verify caller is authenticated and has ADMIN or SUPER_ADMIN role
    if (!context.auth) {
        throw new functions.https.HttpsError('unauthenticated', 'Debes estar autenticado para realizar esta acción.');
    }
    const callerUid = context.auth.uid;
    const callerRole = (_a = context.auth.token) === null || _a === void 0 ? void 0 : _a.role;
    // Check custom claims first, or check user doc if claims not populated
    let isAdminRole = callerRole === 'SUPER_ADMIN' || callerRole === 'ADMIN';
    if (!isAdminRole) {
        const callerDoc = await shared_1.db.collection('users').doc(callerUid).get();
        const role = (_b = callerDoc.data()) === null || _b === void 0 ? void 0 : _b.role;
        isAdminRole = role === 'SUPER_ADMIN' || role === 'ADMIN';
    }
    if (!isAdminRole) {
        throw new functions.https.HttpsError('permission-denied', 'Solo personal de TI y Administradores pueden asignar contraseñas directamente.');
    }
    const { uid, email, password } = data || {};
    if (!password || String(password).length < 6) {
        throw new functions.https.HttpsError('invalid-argument', 'La contraseña debe tener al menos 6 caracteres.');
    }
    if (!uid && !email) {
        throw new functions.https.HttpsError('invalid-argument', 'Se requiere el UID o correo electrónico del usuario.');
    }
    const cleanEmail = email ? String(email).trim().toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "") : '';
    // 2. Find target user in Firebase Auth
    let userRecord = null;
    let targetUid = uid;
    if (targetUid) {
        try {
            userRecord = await admin.auth().getUser(targetUid);
        }
        catch (e) {
            if (e.code !== 'auth/user-not-found')
                throw e;
        }
    }
    if (!userRecord && cleanEmail) {
        try {
            userRecord = await admin.auth().getUserByEmail(cleanEmail);
            targetUid = userRecord.uid;
        }
        catch (e) {
            if (e.code !== 'auth/user-not-found')
                throw e;
        }
    }
    // 3. Update or create user in Firebase Auth
    if (userRecord && targetUid) {
        await admin.auth().updateUser(targetUid, {
            password: String(password),
            emailVerified: true
        });
        console.log(`[Admin Password] Password updated directly for user ${userRecord.email} (${targetUid}) by caller ${callerUid}`);
    }
    else {
        // User exists in Firestore but not yet in Firebase Auth
        if (!cleanEmail) {
            throw new functions.https.HttpsError('not-found', 'Usuario no encontrado en Firebase Auth y no se proporcionó correo para crearlo.');
        }
        const createParams = {
            email: cleanEmail,
            password: String(password),
            emailVerified: true
        };
        if (targetUid) {
            createParams.uid = targetUid;
        }
        userRecord = await admin.auth().createUser(createParams);
        targetUid = userRecord.uid;
        console.log(`[Admin Password] Created new Auth user ${cleanEmail} (${targetUid}) with assigned password.`);
    }
    // 4. Update Firestore user document
    const userDocRef = shared_1.db.collection('users').doc(targetUid);
    const userSnap = await userDocRef.get();
    if (userSnap.exists) {
        await userDocRef.update({
            updatedAt: admin.firestore.FieldValue.serverTimestamp(),
            lastPasswordResetBy: callerUid,
            lastPasswordResetAt: admin.firestore.FieldValue.serverTimestamp()
        });
    }
    // 5. Audit log
    await shared_1.db.collection('admin_logs').add({
        action: 'UPDATE_PASSWORD',
        category: 'USER_MANAGEMENT',
        details: `Soporte TI / Admin (${((_c = context.auth.token) === null || _c === void 0 ? void 0 : _c.email) || callerUid}) asignó nueva contraseña para ${cleanEmail || userRecord.email} (${targetUid})`,
        userId: callerUid,
        userEmail: ((_d = context.auth.token) === null || _d === void 0 ? void 0 : _d.email) || 'admin',
        timestamp: admin.firestore.FieldValue.serverTimestamp(),
        createdAt: admin.firestore.FieldValue.serverTimestamp()
    });
    return {
        success: true,
        uid: targetUid,
        email: cleanEmail || userRecord.email,
        message: 'Contraseña asignada exitosamente por Soporte TI.'
    };
});
// ─── 100% Reliable Self-Service Password Reset ─────────────────────────────────
exports.requestSelfPasswordReset = functions.https.onCall(async (data, context) => {
    const rawEmail = data === null || data === void 0 ? void 0 : data.email;
    const portalType = (data === null || data === void 0 ? void 0 : data.portalType) || 'admin'; // 'admin' | 'storefront'
    if (!rawEmail || typeof rawEmail !== 'string') {
        throw new functions.https.HttpsError('invalid-argument', 'El correo electrónico es requerido.');
    }
    const cleanEmail = rawEmail.trim().toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
    // 1. Verify if user exists in Firestore or Firebase Auth
    let userExists = false;
    let displayName = cleanEmail.split('@')[0];
    const firestoreUserSnap = await shared_1.db.collection('users').where('email', '==', cleanEmail).get();
    if (!firestoreUserSnap.empty) {
        userExists = true;
        const uData = firestoreUserSnap.docs[0].data();
        if (uData.displayName)
            displayName = uData.displayName;
    }
    if (!userExists) {
        try {
            const authRecord = await admin.auth().getUserByEmail(cleanEmail);
            if (authRecord) {
                userExists = true;
                if (authRecord.displayName)
                    displayName = authRecord.displayName;
            }
        }
        catch (e) { }
    }
    // Return positive confirmation to avoid email sniffing
    if (!userExists) {
        console.log(`[Password Reset] Requested for unregistered email: ${cleanEmail}`);
        return {
            success: true,
            message: 'Si el correo está registrado, recibirás un enlace de restablecimiento válido por 4 horas.'
        };
    }
    // 2. Generate secure 32-character crypto token valid for 4 hours
    const crypto = require('crypto');
    const token = crypto.randomBytes(16).toString('hex');
    const FOUR_HOURS_MS = 4 * 60 * 60 * 1000;
    const expiresAt = Date.now() + FOUR_HOURS_MS;
    await shared_1.db.collection('invitations').doc(token).set({
        token,
        email: cleanEmail,
        type: 'PASSWORD_RESET',
        portalType,
        expiresAt,
        used: false,
        createdAt: admin.firestore.FieldValue.serverTimestamp()
    });
    // 3. Construct 100% reliable reset URL
    const resetUrl = portalType === 'storefront'
        ? `https://importadoraeuro.com/activar?token=${token}`
        : `https://app.importadoraeuro.com/admin/activate?token=${token}`;
    // 4. Send email via Resend API
    try {
        const snap = await shared_1.db.collection('config').doc('integrations').get();
        const integrations = snap.exists ? (snap.data() || {}) : {};
        const emailConfig = integrations.email || {};
        const apiKey = emailConfig.apiKey || process.env.RESEND_API_KEY;
        if (apiKey) {
            let fromEmail = emailConfig.fromEmail || 'soporte@notificaciones.importadoraeuro.com';
            if (fromEmail.endsWith('@importadoraeuro.com') && !fromEmail.includes('@notificaciones.')) {
                fromEmail = fromEmail.replace('@importadoraeuro.com', '@notificaciones.importadoraeuro.com');
            }
            const fromName = 'Importadora Euro — Soporte';
            const subject = '🔐 Restablece tu contraseña - Importadora Euro';
            const html = `
<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <title>Restablecer Contraseña</title>
  <style>
    body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; background: #0f172a; color: #e2e8f0; margin: 0; padding: 20px; }
    .card { max-width: 520px; margin: 0 auto; background: #1e293b; border-radius: 12px; border: 1px solid #334155; padding: 32px; box-shadow: 0 10px 25px rgba(0,0,0,0.5); }
    .header { text-align: center; margin-bottom: 24px; }
    .logo-text { font-size: 20px; font-weight: 800; color: #f59e0b; letter-spacing: 0.5px; }
    h1 { font-size: 22px; color: #f8fafc; margin-top: 10px; margin-bottom: 8px; }
    p { font-size: 14px; line-height: 1.6; color: #94a3b8; }
    .btn-container { text-align: center; margin: 28px 0; }
    .btn { display: inline-block; background: #f59e0b; color: #000000 !important; font-weight: 700; font-size: 15px; padding: 12px 28px; text-decoration: none; border-radius: 8px; box-shadow: 0 4px 12px rgba(245,158,11,0.3); }
    .alert-box { background: rgba(245,158,11,0.1); border-left: 4px solid #f59e0b; padding: 12px 16px; margin: 20px 0; border-radius: 4px; font-size: 13px; color: #cbd5e1; }
    .footer { margin-top: 32px; border-top: 1px solid #334155; padding-top: 16px; font-size: 12px; color: #64748b; text-align: center; }
  </style>
</head>
<body>
  <div class="card">
    <div class="header">
      <div class="logo-text">IMPORTADORA EURO</div>
      <h1>Restablecimiento de Contraseña</h1>
    </div>
    <p>Hola <strong>${displayName}</strong>,</p>
    <p>Recibimos una solicitud para restablecer la contraseña de tu cuenta asociada a <strong>${cleanEmail}</strong>.</p>
    <div class="btn-container">
      <a href="${resetUrl}" class="btn" target="_blank">Establecer Nueva Contraseña</a>
    </div>
    <div class="alert-box">
      ⏳ <strong>Enlace 100% seguro:</strong> Este enlace estará activo durante <strong>4 horas</strong>. Por seguridad, no lo compartas con nadie.
    </div>
    <p style="font-size: 12px; color: #64748b;">Si no solicitaste este cambio, puedes ignorar este correo; tu contraseña actual continuará siendo segura.</p>
    <div class="footer">
      Importadora Euro &bull; Plataforma Oficial &bull; Soporte de TI
    </div>
  </div>
</body>
</html>`;
            const officialEmail = await (0, shared_1.getOfficialContactEmail)();
            await fetch('https://api.resend.com/emails', {
                method: 'POST',
                headers: {
                    'Authorization': `Bearer ${apiKey}`,
                    'Content-Type': 'application/json',
                },
                body: JSON.stringify({
                    from: `${fromName} <${fromEmail}>`,
                    to: [cleanEmail],
                    subject,
                    html,
                    reply_to: officialEmail
                }),
            });
            console.log(`[Password Reset] Email dispatched to ${cleanEmail} via Resend.`);
        }
        else {
            console.warn(`[Password Reset] No Resend API key found. Link generated: ${resetUrl}`);
        }
    }
    catch (emailErr) {
        console.error('[Password Reset] Failed to send email via Resend:', emailErr);
    }
    return Object.assign({ success: true, message: 'Si el correo está registrado, recibirás un enlace de restablecimiento válido por 4 horas.' }, (process.env.FUNCTIONS_EMULATOR ? { devResetUrl: resetUrl } : {}));
});
// ─── SkyDropX PRO: Shipping Integration ───────────────────────────────────────
//
// Proxies all SkyDropX PRO API calls — API key never hits the browser.
//
// Set these environment variables before deploying (add to .env or Secret Manager):
//   SKYDROPX_API_KEY           = <from SkyDropX PRO dashboard › Conexiones › API>
//   SKYDROPX_ORIGIN_NAME       = Importadora Euro
//   SKYDROPX_ORIGIN_PHONE      = +524441234567
//   SKYDROPX_ORIGIN_STREET     = Av. Salvador Nava
//   SKYDROPX_ORIGIN_NUMBER     = 804
//   SKYDROPX_ORIGIN_COLONIA    = Col. Nuevo Paseo
//   SKYDROPX_ORIGIN_CITY       = San Luis Potosí
//   SKYDROPX_ORIGIN_STATE      = San Luis Potosí
//   SKYDROPX_ORIGIN_ZIPCODE    = 78140
//   SKYDROPX_ORIGIN_COUNTRY    = MX
//
// ─── SkyDropX PRO: Shipping Integration ───────────────────────────────────────
//# sourceMappingURL=user-claims.js.map