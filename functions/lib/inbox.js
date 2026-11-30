"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.appendOrdersToBQForDate = exports.sendInboxReply = exports.applyInboxChannelConfig = exports.emailInboxWebhook = exports.telegramInboxWebhook = exports.tiktokInboxWebhook = exports.metaInboxWebhook = void 0;
/**
 * inbox.ts
 * Universal Inbox webhooks and management: Meta/WhatsApp/Instagram/Facebook,
 * Telegram, Email, applyInboxChannelConfig, sendInboxReply.
 */
const functions = require("firebase-functions");
const admin = require("firebase-admin");
const shared_1 = require("./shared");
const meli_shared_1 = require("./meli-shared");
const bq_analytics_1 = require("./bq-analytics");
/** Load stored channel credentials from Firestore config/inbox_credentials */
async function loadInboxCredentials() {
    var _a;
    try {
        const snap = await shared_1.db.collection('config').doc('inbox_credentials').get();
        return snap.exists ? ((_a = snap.data()) !== null && _a !== void 0 ? _a : {}) : {};
    }
    catch (_b) {
        return {};
    }
}
/**
 * Upsert a conversation keyed by (channel + channelConversationId).
 * Returns the Firestore document ID.
 */
async function upsertConversation(data) {
    const snap = await shared_1.db.collection('customer_conversations')
        .where('channel', '==', data.channel)
        .where('channelConversationId', '==', data.channelConversationId)
        .limit(1)
        .get();
    if (!snap.empty) {
        const ref = snap.docs[0].ref;
        const existing = snap.docs[0].data();
        const updatePayload = {
            customerHandle: data.customerHandle,
            status: 'open',
            updatedAt: admin.firestore.FieldValue.serverTimestamp(),
        };
        // Only overwrite name if incoming name is non-generic or existing name is empty
        if (data.customerName && (!existing.customerName || existing.customerName.startsWith('FB ') || existing.customerName.startsWith('IG '))) {
            updatePayload.customerName = data.customerName;
        }
        if (data.customerEmail)
            updatePayload.customerEmail = data.customerEmail;
        if (data.customerPhone)
            updatePayload.customerPhone = data.customerPhone;
        if (data.emailSubject)
            updatePayload.emailSubject = data.emailSubject;
        await ref.update(updatePayload);
        return ref.id;
    }
    const ref = await shared_1.db.collection('customer_conversations').add(Object.assign(Object.assign({}, data), { status: 'open', priority: 'normal', tags: [], unreadCount: 0, lastMessage: { text: '', direction: 'inbound', timestamp: admin.firestore.Timestamp.now() }, createdAt: admin.firestore.FieldValue.serverTimestamp(), updatedAt: admin.firestore.FieldValue.serverTimestamp() }));
    return ref.id;
}
/** Add a message to a conversation's subcollection and update the parent's lastMessage preview. */
async function addMessage(conversationId, msg) {
    var _a, _b;
    const now = admin.firestore.FieldValue.serverTimestamp();
    const msgRef = shared_1.db.collection(`customer_conversations/${conversationId}/messages`).doc();
    await msgRef.set(Object.assign(Object.assign({}, msg), { text: msg.content, senderName: (_a = msg.sentByName) !== null && _a !== void 0 ? _a : undefined, timestamp: now }));
    const preview = msg.content.length > 80 ? msg.content.slice(0, 80) + '…' : msg.content;
    await shared_1.db.collection('customer_conversations').doc(conversationId).update({
        lastMessage: {
            text: preview || (msg.type !== 'text' ? `[${msg.type}]` : ''),
            direction: msg.direction,
            timestamp: admin.firestore.Timestamp.now(),
            agentName: (_b = msg.sentByName) !== null && _b !== void 0 ? _b : null,
        },
        unreadCount: msg.direction === 'inbound'
            ? admin.firestore.FieldValue.increment(1)
            : 0,
        updatedAt: now,
    });
}
/** Resolve a Meta media URL to a public download link. */
async function resolveMetaMedia(mediaId, accessToken) {
    if (!accessToken)
        return undefined;
    try {
        const r = await fetch(`https://graph.facebook.com/v19.0/${mediaId}`, {
            headers: { Authorization: `Bearer ${accessToken}` }
        });
        const data = await r.json();
        return data === null || data === void 0 ? void 0 : data.url;
    }
    catch (_a) {
        return undefined;
    }
}
/** Resolve Facebook / Instagram user profile name via Graph API. */
async function resolveMetaProfileName(senderId, token, fallbackPrefix) {
    var _a, _b;
    if (!token)
        return `${fallbackPrefix} ${senderId}`;
    try {
        const r = await fetch(`https://graph.facebook.com/v19.0/${senderId}?fields=name,first_name,last_name,username&access_token=${encodeURIComponent(token)}`);
        if (r.ok) {
            const p = await r.json();
            const fullName = p.name || `${(_a = p.first_name) !== null && _a !== void 0 ? _a : ''} ${(_b = p.last_name) !== null && _b !== void 0 ? _b : ''}`.trim() || p.username;
            if (fullName)
                return fullName;
        }
    }
    catch ( /* ignore */_c) { /* ignore */ }
    return `${fallbackPrefix} ${senderId}`;
}
// ── Meta Webhook (WhatsApp + Instagram + Facebook Messenger) ─────────────────
// Single endpoint for all Meta platforms. Meta distinguishes them via `object` field.
// Webhook URL: https://us-central1-tiendapraxis.cloudfunctions.net/metaInboxWebhook
exports.metaInboxWebhook = functions.https.onRequest(async (req, res) => {
    var _a, _b, _c, _d, _e, _f, _g, _h, _j, _k, _l, _m, _o, _p, _q, _r, _s, _t, _u, _v, _w, _x, _y, _z, _0, _1, _2, _3, _4, _5, _6, _7, _8, _9, _10, _11, _12, _13, _14, _15, _16, _17, _18, _19, _20, _21, _22, _23, _24, _25, _26, _27, _28, _29, _30, _31, _32, _33, _34, _35, _36, _37, _38, _39, _40;
    const creds = await loadInboxCredentials();
    // ── Verification handshake (GET) ──────────────────────────────────────────
    if (req.method === 'GET') {
        const incomingToken = String((_a = req.query['hub.verify_token']) !== null && _a !== void 0 ? _a : '');
        const validTokens = [
            (_b = creds.whatsapp) === null || _b === void 0 ? void 0 : _b.verifyToken,
            (_c = creds.instagram) === null || _c === void 0 ? void 0 : _c.verifyToken,
            (_d = creds.facebook) === null || _d === void 0 ? void 0 : _d.verifyToken,
            (_e = functions.config().meta) === null || _e === void 0 ? void 0 : _e.verify_token,
            process.env.META_VERIFY_TOKEN,
        ].filter(Boolean);
        if (incomingToken && validTokens.includes(incomingToken)) {
            res.status(200).send(req.query['hub.challenge']);
        }
        else {
            res.sendStatus(403);
        }
        return;
    }
    // ── ACK immediately — Meta requires response < 5 s ───────────────────────
    res.sendStatus(200);
    const body = req.body;
    if (!(body === null || body === void 0 ? void 0 : body.object))
        return;
    const waToken = (_k = (_j = (_g = (_f = creds.whatsapp) === null || _f === void 0 ? void 0 : _f.waToken) !== null && _g !== void 0 ? _g : (_h = functions.config().meta) === null || _h === void 0 ? void 0 : _h.wa_token) !== null && _j !== void 0 ? _j : process.env.WA_TOKEN) !== null && _k !== void 0 ? _k : '';
    const igToken = (_q = (_p = (_m = (_l = creds.instagram) === null || _l === void 0 ? void 0 : _l.igToken) !== null && _m !== void 0 ? _m : (_o = functions.config().meta) === null || _o === void 0 ? void 0 : _o.ig_token) !== null && _p !== void 0 ? _p : process.env.IG_TOKEN) !== null && _q !== void 0 ? _q : '';
    const fbPageToken = (_v = (_u = (_s = (_r = creds.facebook) === null || _r === void 0 ? void 0 : _r.fbPageToken) !== null && _s !== void 0 ? _s : (_t = functions.config().meta) === null || _t === void 0 ? void 0 : _t.fb_page_token) !== null && _u !== void 0 ? _u : process.env.FB_PAGE_TOKEN) !== null && _v !== void 0 ? _v : '';
    try {
        if (body.object === 'whatsapp_business_account') {
            for (const entry of (_w = body.entry) !== null && _w !== void 0 ? _w : []) {
                for (const change of (_x = entry.changes) !== null && _x !== void 0 ? _x : []) {
                    const value = change.value;
                    for (const msg of (_y = value === null || value === void 0 ? void 0 : value.messages) !== null && _y !== void 0 ? _y : []) {
                        const phone = msg.from;
                        const contactName = (_2 = (_1 = (_0 = (_z = value.contacts) === null || _z === void 0 ? void 0 : _z[0]) === null || _0 === void 0 ? void 0 : _0.profile) === null || _1 === void 0 ? void 0 : _1.name) !== null && _2 !== void 0 ? _2 : phone;
                        const convId = await upsertConversation({
                            channel: 'whatsapp',
                            channelConversationId: phone,
                            customerHandle: phone,
                            customerPhone: phone,
                            customerName: contactName,
                        });
                        let mediaUrl;
                        if ((_3 = msg.image) === null || _3 === void 0 ? void 0 : _3.id)
                            mediaUrl = await resolveMetaMedia(msg.image.id, waToken);
                        if ((_4 = msg.document) === null || _4 === void 0 ? void 0 : _4.id)
                            mediaUrl = await resolveMetaMedia(msg.document.id, waToken);
                        if ((_5 = msg.audio) === null || _5 === void 0 ? void 0 : _5.id)
                            mediaUrl = await resolveMetaMedia(msg.audio.id, waToken);
                        if ((_6 = msg.video) === null || _6 === void 0 ? void 0 : _6.id)
                            mediaUrl = await resolveMetaMedia(msg.video.id, waToken);
                        await addMessage(convId, {
                            direction: 'inbound',
                            type: msg.image ? 'image' : msg.document ? 'document' : msg.audio ? 'audio' : msg.video ? 'video' : 'text',
                            content: (_9 = (_8 = (_7 = msg.text) === null || _7 === void 0 ? void 0 : _7.body) !== null && _8 !== void 0 ? _8 : msg.caption) !== null && _9 !== void 0 ? _9 : '',
                            mediaUrl,
                            platformMessageId: msg.id,
                            status: 'received',
                        });
                    }
                }
            }
        }
        else if (body.object === 'instagram') {
            for (const entry of (_10 = body.entry) !== null && _10 !== void 0 ? _10 : []) {
                for (const msgEvent of (_11 = entry.messaging) !== null && _11 !== void 0 ? _11 : []) {
                    // Ignore delivery/read receipts and echo messages sent by our own account
                    if (!msgEvent.message || msgEvent.message.is_echo)
                        continue;
                    const senderId = String((_13 = (_12 = msgEvent.sender) === null || _12 === void 0 ? void 0 : _12.id) !== null && _13 !== void 0 ? _13 : '');
                    if (!senderId)
                        continue;
                    const senderName = ((_14 = msgEvent.sender) === null || _14 === void 0 ? void 0 : _14.name) || await resolveMetaProfileName(senderId, igToken, 'IG');
                    const convId = await upsertConversation({
                        channel: 'instagram',
                        channelConversationId: senderId,
                        customerHandle: senderId,
                        customerName: senderName,
                    });
                    await addMessage(convId, {
                        direction: 'inbound',
                        type: ((_17 = (_16 = (_15 = msgEvent.message) === null || _15 === void 0 ? void 0 : _15.attachments) === null || _16 === void 0 ? void 0 : _16[0]) === null || _17 === void 0 ? void 0 : _17.type) === 'image' ? 'image' : 'text',
                        content: (_19 = (_18 = msgEvent.message) === null || _18 === void 0 ? void 0 : _18.text) !== null && _19 !== void 0 ? _19 : '',
                        mediaUrl: (_23 = (_22 = (_21 = (_20 = msgEvent.message) === null || _20 === void 0 ? void 0 : _20.attachments) === null || _21 === void 0 ? void 0 : _21[0]) === null || _22 === void 0 ? void 0 : _22.payload) === null || _23 === void 0 ? void 0 : _23.url,
                        platformMessageId: (_25 = (_24 = msgEvent.message) === null || _24 === void 0 ? void 0 : _24.mid) !== null && _25 !== void 0 ? _25 : `ig_${Date.now()}`,
                        status: 'received',
                    });
                }
            }
        }
        else if (body.object === 'page') {
            for (const entry of (_26 = body.entry) !== null && _26 !== void 0 ? _26 : []) {
                for (const msgEvent of (_27 = entry.messaging) !== null && _27 !== void 0 ? _27 : []) {
                    // Ignore delivery/read receipts and echo messages sent by our own page
                    if (!msgEvent.message || msgEvent.message.is_echo)
                        continue;
                    const senderId = String((_29 = (_28 = msgEvent.sender) === null || _28 === void 0 ? void 0 : _28.id) !== null && _29 !== void 0 ? _29 : '');
                    if (!senderId)
                        continue;
                    const senderName = await resolveMetaProfileName(senderId, fbPageToken, 'FB');
                    const convId = await upsertConversation({
                        channel: 'facebook',
                        channelConversationId: senderId,
                        customerHandle: senderId,
                        customerName: senderName,
                    });
                    await addMessage(convId, {
                        direction: 'inbound',
                        type: ((_32 = (_31 = (_30 = msgEvent.message) === null || _30 === void 0 ? void 0 : _30.attachments) === null || _31 === void 0 ? void 0 : _31[0]) === null || _32 === void 0 ? void 0 : _32.type) === 'image' ? 'image' : 'text',
                        content: (_34 = (_33 = msgEvent.message) === null || _33 === void 0 ? void 0 : _33.text) !== null && _34 !== void 0 ? _34 : '',
                        mediaUrl: (_38 = (_37 = (_36 = (_35 = msgEvent.message) === null || _35 === void 0 ? void 0 : _35.attachments) === null || _36 === void 0 ? void 0 : _36[0]) === null || _37 === void 0 ? void 0 : _37.payload) === null || _38 === void 0 ? void 0 : _38.url,
                        platformMessageId: (_40 = (_39 = msgEvent.message) === null || _39 === void 0 ? void 0 : _39.mid) !== null && _40 !== void 0 ? _40 : `fb_${Date.now()}`,
                        status: 'received',
                    });
                }
            }
        }
    }
    catch (err) {
        console.error('[metaInboxWebhook] Error processing payload:', err);
    }
});
// ── TikTok Business Messaging Webhook ────────────────────────────────────────
// Webhook URL: https://us-central1-tiendapraxis.cloudfunctions.net/tiktokInboxWebhook
exports.tiktokInboxWebhook = functions.https.onRequest(async (req, res) => {
    var _a, _b, _c, _d, _e, _f, _g, _h;
    if (req.method === 'GET') {
        const challenge = req.query['challenge'] || req.query['hub.challenge'] || 'ok';
        res.status(200).send(challenge);
        return;
    }
    res.sendStatus(200);
    try {
        const body = (_a = req.body) !== null && _a !== void 0 ? _a : {};
        // TikTok webhook verification ping inside POST
        if (body.challenge)
            return;
        const contentObj = typeof body.content === 'string'
            ? JSON.parse(body.content)
            : (body.content || body.data || body);
        const senderId = String(((_b = contentObj.from_user) === null || _b === void 0 ? void 0 : _b.open_id)
            || contentObj.sender_id
            || contentObj.user_id
            || body.user_openid
            || '');
        if (!senderId)
            return;
        const senderName = ((_c = contentObj.from_user) === null || _c === void 0 ? void 0 : _c.display_name)
            || ((_d = contentObj.from_user) === null || _d === void 0 ? void 0 : _d.username)
            || contentObj.sender_name
            || `TikTok ${senderId.slice(0, 8)}`;
        const handle = ((_e = contentObj.from_user) === null || _e === void 0 ? void 0 : _e.username)
            ? `@${contentObj.from_user.username}`
            : senderId;
        const text = ((_f = contentObj.text) === null || _f === void 0 ? void 0 : _f.body)
            || contentObj.text
            || ((_g = contentObj.message) === null || _g === void 0 ? void 0 : _g.text)
            || '';
        const mediaUrl = ((_h = contentObj.image) === null || _h === void 0 ? void 0 : _h.url) || contentObj.media_url || undefined;
        if (!text && !mediaUrl)
            return;
        const convId = await upsertConversation({
            channel: 'tiktok',
            channelConversationId: senderId,
            customerHandle: handle,
            customerName: senderName,
        });
        await addMessage(convId, {
            direction: 'inbound',
            type: mediaUrl ? 'image' : 'text',
            content: String(text),
            mediaUrl,
            platformMessageId: String(contentObj.message_id || body.log_id || `tt_${Date.now()}`),
            status: 'received',
        });
    }
    catch (err) {
        console.error('[tiktokInboxWebhook] Error:', err);
    }
});
// ── Telegram Webhook ─────────────────────────────────────────────────────────
// Telegram Bot API — set webhook via:
// curl "https://api.telegram.org/bot<TOKEN>/setWebhook?url=https://us-central1-tiendapraxis.cloudfunctions.net/telegramInboxWebhook"
// No approval needed — create bot instantly with @BotFather.
exports.telegramInboxWebhook = functions.https.onRequest(async (req, res) => {
    var _a, _b, _c, _d, _e, _f, _g;
    res.sendStatus(200);
    const update = req.body;
    const msg = update.message || update.channel_post;
    if (!msg)
        return;
    const chatId = String(msg.chat.id);
    const firstName = (_b = (_a = msg.from) === null || _a === void 0 ? void 0 : _a.first_name) !== null && _b !== void 0 ? _b : '';
    const lastName = (_d = (_c = msg.from) === null || _c === void 0 ? void 0 : _c.last_name) !== null && _d !== void 0 ? _d : '';
    const senderName = `${firstName} ${lastName}`.trim() || `Telegram ${chatId}`;
    const username = ((_e = msg.from) === null || _e === void 0 ? void 0 : _e.username) ? `@${msg.from.username}` : chatId;
    try {
        const convId = await upsertConversation({
            channel: 'telegram',
            channelConversationId: chatId,
            customerHandle: username,
            customerName: senderName,
        });
        await addMessage(convId, {
            direction: 'inbound',
            type: msg.photo ? 'image' : msg.document ? 'document' : msg.voice ? 'audio' : 'text',
            content: (_g = (_f = msg.text) !== null && _f !== void 0 ? _f : msg.caption) !== null && _g !== void 0 ? _g : '',
            platformMessageId: String(msg.message_id),
            status: 'received',
        });
    }
    catch (err) {
        console.error('[telegramInboxWebhook] Error:', err);
    }
});
// ── Email Inbound Webhook (hola@importadoraeuro.com) ─────────────────────────
// Supports both Resend Inbound Webhooks AND SendGrid Inbound Parse Webhooks.
// URL: https://us-central1-tiendapraxis.cloudfunctions.net/emailInboxWebhook
exports.emailInboxWebhook = functions.https.onRequest(async (req, res) => {
    var _a, _b, _c, _d, _e, _f, _g, _h, _j, _k, _l;
    res.sendStatus(200);
    try {
        const payload = ((_a = req.body) === null || _a === void 0 ? void 0 : _a.data) && ((_b = req.body) === null || _b === void 0 ? void 0 : _b.type) === 'email.received'
            ? req.body.data
            : ((_c = req.body) !== null && _c !== void 0 ? _c : {});
        const rawFrom = String((_d = payload.from) !== null && _d !== void 0 ? _d : '');
        const subject = String((_e = payload.subject) !== null && _e !== void 0 ? _e : '(Sin asunto)');
        const text = String((_g = (_f = payload.text) !== null && _f !== void 0 ? _f : payload.html) !== null && _g !== void 0 ? _g : '');
        let envelope = {};
        if (typeof payload.envelope === 'string') {
            try {
                envelope = JSON.parse(payload.envelope);
            }
            catch ( /* ignore */_m) { /* ignore */ }
        }
        else if (payload.envelope && typeof payload.envelope === 'object') {
            envelope = payload.envelope;
        }
        // Extract clean email address: "Juan García <juan@example.com>" → "juan@example.com"
        const angleEmailMatch = rawFrom.match(/<([^>]+)>/);
        const fromEmail = (angleEmailMatch ? angleEmailMatch[1] : String((_h = envelope.from) !== null && _h !== void 0 ? _h : rawFrom)).trim().toLowerCase();
        if (!fromEmail)
            return;
        // Extract display name: "Juan García <juan@example.com>" → "Juan García"
        const nameMatch = rawFrom.match(/^([^<]+)</);
        const displayName = nameMatch ? nameMatch[1].replace(/["']/g, '').trim() : fromEmail;
        const convId = await upsertConversation({
            channel: 'email',
            channelConversationId: fromEmail,
            customerHandle: fromEmail,
            customerEmail: fromEmail,
            customerName: displayName || fromEmail,
            emailSubject: subject,
        });
        await addMessage(convId, {
            direction: 'inbound',
            type: 'text',
            content: `📧 ${subject}\n\n${text.slice(0, 3000)}`,
            platformMessageId: String((_l = (_k = (_j = payload['message-id']) !== null && _j !== void 0 ? _j : payload.email_id) !== null && _k !== void 0 ? _k : payload.id) !== null && _l !== void 0 ? _l : `email_${Date.now()}`),
            status: 'received',
        });
    }
    catch (err) {
        console.error('[emailInboxWebhook] Error:', err);
    }
});
// ── Apply Inbox Channel Config ────────────────────────────────────────────────
// Callable: receives channel credentials from the admin UI and stores them
// securely in Firestore (admin-only collection) so the webhook functions can
// read them at runtime. This removes the need for CLI-based config:set.
exports.applyInboxChannelConfig = functions.https.onCall(async (data, context) => {
    var _a, _b;
    if (!context.auth)
        throw new functions.https.HttpsError('unauthenticated', 'Login required.');
    // Only SUPER_ADMIN / ADMIN can apply channel configs
    const profileSnap = await shared_1.db.collection('users').doc(context.auth.uid).get();
    const role = (_b = (_a = profileSnap.data()) === null || _a === void 0 ? void 0 : _a.role) !== null && _b !== void 0 ? _b : '';
    if (!['SUPER_ADMIN', 'ADMIN'].includes(role)) {
        throw new functions.https.HttpsError('permission-denied', 'Admin role required.');
    }
    const { channel, creds } = data !== null && data !== void 0 ? data : {};
    if (!channel || typeof creds !== 'object') {
        throw new functions.https.HttpsError('invalid-argument', 'channel and creds required.');
    }
    // Store credentials in a secure admin-only Firestore document
    // (protected by Firestore rules — only service account can read)
    await shared_1.db.collection('config').doc('inbox_credentials').set({ [channel]: creds, updatedAt: admin.firestore.FieldValue.serverTimestamp() }, { merge: true });
    // If email channel account (replyFrom) was updated, sync it globally so every
    // module (Storefront, Website Config, Integrations, Transactional Emails) uses it
    if (channel === 'email' && creds.replyFrom && typeof creds.replyFrom === 'string' && creds.replyFrom.trim()) {
        const cleanEmail = creds.replyFrom.trim();
        await Promise.all([
            shared_1.db.collection('config').doc('inbox_channels').set({ email: { handle: cleanEmail }, updatedAt: admin.firestore.FieldValue.serverTimestamp() }, { merge: true }),
            shared_1.db.collection('config').doc('website').set({ general: { email: cleanEmail }, updatedAt: admin.firestore.FieldValue.serverTimestamp() }, { merge: true }),
            shared_1.db.collection('config').doc('integrations').set({ email: { replyTo: cleanEmail } }, { merge: true }),
        ]);
        (0, shared_1.invalidateOfficialEmailCache)();
        (0, shared_1.invalidateWebsiteCache)();
        (0, shared_1.invalidateIntegrationsCache)();
    }
    // For Telegram: auto-register the webhook immediately using the provided bot token
    if (channel === 'telegram' && creds.botToken) {
        const webhookUrl = `https://us-central1-tiendapraxis.cloudfunctions.net/telegramInboxWebhook`;
        try {
            const res = await fetch(`https://api.telegram.org/bot${creds.botToken}/setWebhook?url=${encodeURIComponent(webhookUrl)}`);
            const json = await res.json();
            if (!json.ok) {
                console.warn('[applyInboxChannelConfig] Telegram setWebhook warning:', json.description);
            }
            else {
                console.log('[applyInboxChannelConfig] Telegram webhook registered successfully.');
            }
        }
        catch (err) {
            console.error('[applyInboxChannelConfig] Telegram setWebhook error:', err);
            // Don't throw — creds are saved even if webhook registration fails
        }
    }
    return { success: true, channel };
});
// ── Send Inbox Reply ─────────────────────────────────────────────────────────
// Callable from internal app. Routes the reply to the correct platform API.
exports.sendInboxReply = functions.https.onCall(async (data, context) => {
    var _a, _b, _c, _d, _e, _f, _g, _h;
    if (!context.auth)
        throw new functions.https.HttpsError('unauthenticated', 'Login required.');
    const { conversationId, message } = data !== null && data !== void 0 ? data : {};
    if (!conversationId || !(message === null || message === void 0 ? void 0 : message.trim()))
        throw new functions.https.HttpsError('invalid-argument', 'conversationId and message required.');
    const convSnap = await shared_1.db.collection('customer_conversations').doc(conversationId).get();
    if (!convSnap.exists)
        throw new functions.https.HttpsError('not-found', 'Conversation not found.');
    const conv = convSnap.data();
    const channel = conv.channel;
    const handle = (conv.customerHandle || conv.channelConversationId || '');
    const agentName = (_b = (_a = context.auth.token.name) !== null && _a !== void 0 ? _a : context.auth.token.email) !== null && _b !== void 0 ? _b : 'Soporte';
    const agentUid = context.auth.uid;
    // ── Send via platform ──────────────────────────────────────────────────────
    let sent = false;
    let errorReason;
    // ── Website channel: direct Firestore write ──────────────────────────────
    // The storefront chat widget listens in real time — no external API needed.
    if (channel === 'website') {
        await addMessage(conversationId, {
            direction: 'outbound',
            type: 'text',
            content: message,
            sentBy: agentUid,
            sentByName: agentName,
            platformMessageId: `web_reply_${Date.now()}`,
            status: 'sent',
        });
        await shared_1.db.collection('customer_conversations').doc(conversationId).update({
            updatedAt: admin.firestore.FieldValue.serverTimestamp(),
        });
        return { ok: true };
    }
    // ── Load credentials from Firestore (saved via applyInboxChannelConfig) ──────
    const firestoreCreds = await loadInboxCredentials();
    const getCred = (ch, key, envFallback) => { var _a, _b, _c, _d, _e; return (_e = (_d = (_b = (_a = firestoreCreds[ch]) === null || _a === void 0 ? void 0 : _a[key]) !== null && _b !== void 0 ? _b : (_c = functions.config()[ch]) === null || _c === void 0 ? void 0 : _c[key]) !== null && _d !== void 0 ? _d : process.env[envFallback]) !== null && _e !== void 0 ? _e : ''; };
    if (channel === 'whatsapp') {
        const waToken = getCred('whatsapp', 'waToken', 'WA_TOKEN') || getCred('meta', 'wa_token', 'WA_TOKEN');
        const waPhoneId = getCred('whatsapp', 'waPhoneId', 'WA_PHONE_ID') || getCred('meta', 'wa_phone_id', 'WA_PHONE_ID');
        const r = await fetch(`https://graph.facebook.com/v19.0/${waPhoneId}/messages`, {
            method: 'POST',
            headers: { 'Authorization': `Bearer ${waToken}`, 'Content-Type': 'application/json' },
            body: JSON.stringify({
                messaging_product: 'whatsapp',
                to: handle,
                type: 'text',
                text: { body: message }
            })
        });
        sent = r.ok;
        if (!sent)
            errorReason = `WhatsApp Graph API HTTP ${r.status}`;
    }
    else if (channel === 'telegram') {
        const botToken = getCred('telegram', 'botToken', 'TELEGRAM_BOT_TOKEN') || getCred('telegram', 'bot_token', 'TELEGRAM_BOT_TOKEN');
        const chatId = conv.channelConversationId || handle;
        const r = await fetch(`https://api.telegram.org/bot${botToken}/sendMessage`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ chat_id: chatId, text: message })
        });
        sent = r.ok;
        if (!sent)
            errorReason = `Telegram Bot API HTTP ${r.status}`;
    }
    else if (channel === 'email') {
        const integrations = await (0, shared_1.getIntegrationsConfig)().catch(() => ({}));
        const officialEmail = await (0, shared_1.getOfficialContactEmail)();
        const resendKey = getCred('email', 'resendKey', 'RESEND_API_KEY')
            || ((_c = integrations === null || integrations === void 0 ? void 0 : integrations.email) === null || _c === void 0 ? void 0 : _c.apiKey)
            || process.env.RESEND_API_KEY
            || '';
        const sgKey = getCred('email', 'sendgridKey', 'SENDGRID_API_KEY')
            || getCred('sendgrid', 'api_key', 'SENDGRID_API_KEY')
            || '';
        const replyFrom = (getCred('email', 'replyFrom', 'EMAIL_REPLY_FROM') || officialEmail).trim();
        const rawSubject = conv.emailSubject || 'Tu consulta con Importadora Euro';
        const replySubject = /^re:/i.test(rawSubject) ? rawSubject : `Re: ${rawSubject}`;
        const recipientEmail = (conv.customerEmail || handle).trim();
        if (resendKey) {
            // Use Resend API (with verified sender domain and reply_to: replyFrom)
            let fromAddress = replyFrom;
            if (fromAddress.endsWith('@importadoraeuro.com') && !fromAddress.includes('@notificaciones.')) {
                fromAddress = fromAddress.replace('@importadoraeuro.com', '@notificaciones.importadoraeuro.com');
            }
            const r = await fetch('https://api.resend.com/emails', {
                method: 'POST',
                headers: {
                    'Authorization': `Bearer ${resendKey}`,
                    'Content-Type': 'application/json',
                },
                body: JSON.stringify({
                    from: `Atención a Clientes Importadora Euro <${fromAddress}>`,
                    to: [recipientEmail],
                    reply_to: replyFrom,
                    subject: replySubject,
                    text: message,
                }),
            });
            sent = r.ok;
            if (!sent)
                errorReason = `Resend API HTTP ${r.status}`;
        }
        else if (sgKey) {
            const r = await fetch('https://api.sendgrid.com/v3/mail/send', {
                method: 'POST',
                headers: { 'Authorization': `Bearer ${sgKey}`, 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    personalizations: [{ to: [{ email: recipientEmail }] }],
                    from: { email: replyFrom, name: 'Atención a Clientes Importadora Euro' },
                    reply_to: { email: replyFrom, name: 'Atención a Clientes Importadora Euro' },
                    subject: replySubject,
                    content: [{ type: 'text/plain', value: message }]
                })
            });
            sent = r.ok;
            if (!sent)
                errorReason = `SendGrid API HTTP ${r.status}`;
        }
        else {
            errorReason = `No Resend or SendGrid API Key configured for ${replyFrom}`;
        }
    }
    else if (channel === 'instagram' || channel === 'facebook') {
        const pageToken = channel === 'instagram'
            ? (getCred('instagram', 'igToken', 'IG_TOKEN') || getCred('meta', 'ig_token', 'IG_TOKEN'))
            : (getCred('facebook', 'fbPageToken', 'FB_PAGE_TOKEN') || getCred('meta', 'fb_page_token', 'FB_PAGE_TOKEN'));
        const recipientId = conv.channelConversationId || handle;
        const r = await fetch(`https://graph.facebook.com/v19.0/me/messages`, {
            method: 'POST',
            headers: { 'Authorization': `Bearer ${pageToken}`, 'Content-Type': 'application/json' },
            body: JSON.stringify({
                recipient: { id: recipientId },
                message: { text: message }
            })
        });
        sent = r.ok;
        if (!sent)
            errorReason = `Meta Graph API HTTP ${r.status}`;
    }
    else if (channel === 'tiktok') {
        const accessToken = getCred('tiktok', 'accessToken', 'TIKTOK_ACCESS_TOKEN');
        const businessId = getCred('tiktok', 'businessId', 'TIKTOK_BUSINESS_ID');
        const recipientOpenId = conv.channelConversationId || handle;
        const r = await fetch('https://business-api.tiktok.com/open_api/v1.3/business/message/send/', {
            method: 'POST',
            headers: {
                'Access-Token': accessToken,
                'Content-Type': 'application/json',
            },
            body: JSON.stringify({
                business_id: businessId,
                recipient_id: recipientOpenId,
                message_type: 'TEXT',
                text: { body: message },
            }),
        });
        sent = r.ok;
        if (!sent)
            errorReason = `TikTok API HTTP ${r.status}`;
    }
    else if (channel === 'mercadolibre') {
        let meliPlatformMsgId = `out_${Date.now()}`;
        let alreadyAnsweredOnMeli = false;
        try {
            const accessToken = await (0, meli_shared_1.getValidMeliToken)();
            const integrationsSnap = await shared_1.db.collection('config').doc('integrations').get();
            const sellerUserId = (_e = (_d = integrationsSnap.data()) === null || _d === void 0 ? void 0 : _d.meli) === null || _e === void 0 ? void 0 : _e.userId;
            const isQuestion = conv.meliTopic === 'questions' || conversationId.startsWith('meli_q_');
            if (isQuestion) {
                let questionId = conv.lastQuestionId;
                if (!questionId) {
                    const lastInSnap = await shared_1.db.collection(`customer_conversations/${conversationId}/messages`)
                        .where('direction', '==', 'inbound')
                        .limit(5)
                        .get();
                    if (!lastInSnap.empty) {
                        questionId = lastInSnap.docs[lastInSnap.docs.length - 1].data().platformMessageId;
                    }
                }
                if (!questionId)
                    throw new Error('No se encontró el ID de la pregunta de MercadoLibre');
                meliPlatformMsgId = `ans_${questionId}`;
                const r = await fetch('https://api.mercadolibre.com/answers', {
                    method: 'POST',
                    headers: {
                        'Authorization': `Bearer ${accessToken}`,
                        'Content-Type': 'application/json',
                    },
                    body: JSON.stringify({
                        question_id: Number(questionId),
                        text: message,
                    }),
                });
                sent = r.ok;
                if (!sent) {
                    const errBody = await r.text();
                    // Check if the question was already answered directly on MercadoLibre Web
                    const qCheckRes = await fetch(`https://api.mercadolibre.com/questions/${questionId}?api_version=4`, {
                        headers: { 'Authorization': `Bearer ${accessToken}` },
                    }).catch(() => null);
                    if (qCheckRes === null || qCheckRes === void 0 ? void 0 : qCheckRes.ok) {
                        const freshQ = await qCheckRes.json();
                        if ((freshQ === null || freshQ === void 0 ? void 0 : freshQ.status) === 'ANSWERED' || ((_f = freshQ === null || freshQ === void 0 ? void 0 : freshQ.answer) === null || _f === void 0 ? void 0 : _f.text)) {
                            alreadyAnsweredOnMeli = true;
                            const webAnswerText = ((_g = freshQ.answer) === null || _g === void 0 ? void 0 : _g.text) || '(Respondida en MercadoLibre)';
                            const ansTs = ((_h = freshQ.answer) === null || _h === void 0 ? void 0 : _h.date_created)
                                ? admin.firestore.Timestamp.fromDate(new Date(freshQ.answer.date_created))
                                : admin.firestore.Timestamp.now();
                            await shared_1.db.collection(`customer_conversations/${conversationId}/messages`).doc(`ans_${questionId}`).set({
                                id: `ans_${questionId}`,
                                direction: 'outbound',
                                type: 'text',
                                text: webAnswerText,
                                content: webAnswerText,
                                senderName: 'Respondido en MercadoLibre Web',
                                sentByName: 'MercadoLibre Web',
                                answeredVia: 'meli_website',
                                meliAnswered: true,
                                platformMessageId: `ans_${questionId}`,
                                status: 'sent',
                                timestamp: ansTs,
                            }, { merge: true });
                            await shared_1.db.collection('customer_conversations').doc(conversationId).set({
                                status: 'resolved',
                                unreadCount: 0,
                                meliAnswered: true,
                                meliQuestionStatus: 'ANSWERED',
                                answeredVia: 'meli_website',
                                answeredByName: 'MercadoLibre Web',
                                answeredAt: ansTs,
                                lastMessage: {
                                    text: webAnswerText,
                                    direction: 'outbound',
                                    timestamp: ansTs,
                                    agentName: 'MercadoLibre Web',
                                    answeredVia: 'meli_website',
                                },
                                updatedAt: admin.firestore.FieldValue.serverTimestamp(),
                            }, { merge: true });
                            return {
                                ok: false,
                                alreadyAnsweredOnMeli: true,
                                errorReason: 'Esta pregunta ya fue respondida directamente en el sitio web de MercadoLibre. Se ha sincronizado la respuesta.',
                            };
                        }
                    }
                    errorReason = `MeLi Answers API (${r.status}): ${errBody}`;
                }
            }
            else {
                const packId = conv.meliPackId || conv.channelConversationId || conversationId.replace(/^meli_msg_/, '');
                const buyerId = conv.meliBuyerId || handle;
                if (!packId || !sellerUserId || !buyerId) {
                    throw new Error('Faltan IDs de pack, vendedor o comprador para responder en MercadoLibre');
                }
                const r = await fetch(`https://api.mercadolibre.com/messages/packs/${packId}/sellers/${sellerUserId}?tag=post_sale`, {
                    method: 'POST',
                    headers: {
                        'Authorization': `Bearer ${accessToken}`,
                        'Content-Type': 'application/json',
                    },
                    body: JSON.stringify({
                        from: { user_id: Number(sellerUserId) },
                        to: { user_id: Number(buyerId) },
                        text: message,
                    }),
                });
                sent = r.ok;
                if (sent) {
                    try {
                        const resJson = await r.json();
                        if (resJson === null || resJson === void 0 ? void 0 : resJson.id)
                            meliPlatformMsgId = String(resJson.id);
                    }
                    catch ( /* ignore */_j) { /* ignore */ }
                }
                else {
                    const errBody = await r.text();
                    errorReason = `MeLi Post-Sale API (${r.status}): ${errBody}`;
                }
            }
        }
        catch (meliErr) {
            sent = false;
            errorReason = (meliErr === null || meliErr === void 0 ? void 0 : meliErr.message) || 'Error al enviar respuesta a MercadoLibre';
        }
        // Write MeLi outbound message with deterministic ID so webhook sync won't duplicate it
        const nowTs = admin.firestore.Timestamp.now();
        await shared_1.db.collection(`customer_conversations/${conversationId}/messages`).doc(meliPlatformMsgId).set({
            id: meliPlatformMsgId,
            direction: 'outbound',
            type: 'text',
            text: message,
            content: message,
            sentBy: agentUid,
            sentByName: agentName,
            senderName: agentName,
            answeredVia: 'unibox',
            meliAnswered: sent,
            platformMessageId: meliPlatformMsgId,
            status: sent ? 'sent' : 'failed',
            errorReason: sent ? null : (errorReason !== null && errorReason !== void 0 ? errorReason : 'Platform API error'),
            timestamp: nowTs,
        }, { merge: true });
        const preview = message.length > 80 ? message.slice(0, 80) + '…' : message;
        await shared_1.db.collection('customer_conversations').doc(conversationId).set({
            status: sent ? 'resolved' : (conv.status || 'open'),
            unreadCount: 0,
            meliAnswered: sent,
            answeredVia: sent ? 'unibox' : (conv.answeredVia || null),
            answeredByName: sent ? agentName : (conv.answeredByName || null),
            answeredAt: sent ? nowTs : (conv.answeredAt || null),
            lastMessage: {
                text: preview,
                direction: 'outbound',
                timestamp: nowTs,
                agentName,
                answeredVia: 'unibox',
            },
            updatedAt: admin.firestore.FieldValue.serverTimestamp(),
        }, { merge: true });
        return { ok: sent, alreadyAnsweredOnMeli, errorReason };
    }
    // ── Log outbound message (non-MeLi channels) ───────────────────────────────
    await addMessage(conversationId, {
        direction: 'outbound',
        type: 'text',
        content: message,
        sentBy: agentUid,
        sentByName: agentName,
        platformMessageId: `out_${Date.now()}`,
        status: sent ? 'sent' : 'failed',
        errorReason: sent ? undefined : (errorReason !== null && errorReason !== void 0 ? errorReason : 'Platform API error'),
    });
    // Move conversation to pending
    await shared_1.db.collection('customer_conversations').doc(conversationId).update({
        status: 'pending',
        updatedAt: admin.firestore.FieldValue.serverTimestamp(),
    });
    return { ok: sent, errorReason };
});
// ─── appendOrderToBigQuery — internal helper ──────────────────────────────────
//
// Called from the dailyStats cron after its Firestore writes.
// Streams today's newly created orders into BigQuery.
// This keeps BQ current without requiring manual backfills.
// ─────────────────────────────────────────────────────────────────────────────
async function appendOrdersToBQForDate(dateStr, ordersData) {
    var _a, _b, _c, _d, _e, _f, _g, _h, _j, _k, _l, _m, _o, _p, _q, _r, _s, _t, _u, _v, _w, _x, _y, _z, _0, _1, _2, _3;
    try {
        await (0, bq_analytics_1.ensureBQSchema)();
        // DELETION FIRST TO ENSURE IDEMPOTENCY (ROLLING WINDOW SYNC)
        try {
            const PROJECT = JSON.parse(process.env.FIREBASE_CONFIG || '{}').projectId || process.env.GCLOUD_PROJECT || 'importadora-euro';
            await shared_1.bigquery.query({
                query: `DELETE FROM \`${PROJECT}.${bq_analytics_1.BQ_DATASET}.orders\` WHERE order_date = CAST(@fromDate AS DATE)`,
                params: { fromDate: dateStr }, location: bq_analytics_1.BQ_LOCATION,
            });
            await shared_1.bigquery.query({
                query: `DELETE FROM \`${PROJECT}.${bq_analytics_1.BQ_DATASET}.order_items\` WHERE order_date = CAST(@fromDate AS DATE)`,
                params: { fromDate: dateStr }, location: bq_analytics_1.BQ_LOCATION,
            });
        }
        catch (delErr) {
            // If the deletion fails because of the BigQuery Streaming Buffer restriction 
            // ("UPDATE or DELETE statement over table ... would modify rows in the streaming buffer")
            // we MUST return early and skip insertion to avoid duplicating data. 
            // The buffer clears after ~90 minutes, and the next cron run will succeed.
            console.warn(`[BQ Append] Deletion skipped for ${dateStr} (Likely streaming buffer or schema mismatch):`, delErr.message);
            return;
        }
        if (ordersData.length === 0) {
            console.log(`[BQ Append] ${dateStr}: orders=0, items=0 (Cleared previous data)`);
            return;
        }
        const orderRows = [];
        const itemRows = [];
        for (const { orderId, order, channel } of ordersData) {
            const createdAt = (_a = order['createdAt']) === null || _a === void 0 ? void 0 : _a.toDate();
            const items = (_b = order['items']) !== null && _b !== void 0 ? _b : [];
            orderRows.push({
                order_id: orderId,
                order_date: dateStr,
                created_at: (_c = createdAt === null || createdAt === void 0 ? void 0 : createdAt.toISOString()) !== null && _c !== void 0 ? _c : null,
                source_channel: channel,
                status: (_d = order['status']) !== null && _d !== void 0 ? _d : null,
                total: Number((_e = order['total']) !== null && _e !== void 0 ? _e : 0),
                state: (_g = (_f = order['shippingAddress']) === null || _f === void 0 ? void 0 : _f.state) !== null && _g !== void 0 ? _g : null,
                city: (_j = (_h = order['shippingAddress']) === null || _h === void 0 ? void 0 : _h.city) !== null && _j !== void 0 ? _j : null,
                customer_id: (_l = (_k = order['customer']) === null || _k === void 0 ? void 0 : _k.id) !== null && _l !== void 0 ? _l : null,
                customer_name: (_o = (_m = order['customer']) === null || _m === void 0 ? void 0 : _m.name) !== null && _o !== void 0 ? _o : null,
                item_count: items.length,
                fulfillment_type: (_p = order['fulfillmentType']) !== null && _p !== void 0 ? _p : null,
                payment_method: (_q = order['paymentMethod']) !== null && _q !== void 0 ? _q : null,
                external_order_id: (_r = order['externalOrderId']) !== null && _r !== void 0 ? _r : null,
            });
            for (const item of items) {
                const unitPrice = Number((_t = (_s = item.price) !== null && _s !== void 0 ? _s : item.unitPrice) !== null && _t !== void 0 ? _t : 0);
                const qty = Number((_u = item.quantity) !== null && _u !== void 0 ? _u : 1);
                itemRows.push({
                    order_id: orderId,
                    order_date: dateStr,
                    source_channel: channel,
                    status: (_v = order['status']) !== null && _v !== void 0 ? _v : null,
                    sku: (_w = item.sku) !== null && _w !== void 0 ? _w : null,
                    product_name: (_y = (_x = item.productName) !== null && _x !== void 0 ? _x : item.name) !== null && _y !== void 0 ? _y : null,
                    quantity: qty,
                    unit_price: unitPrice,
                    subtotal: Number((_z = item.subtotal) !== null && _z !== void 0 ? _z : (unitPrice * qty)),
                    brand: (_0 = item.brand) !== null && _0 !== void 0 ? _0 : null,
                    product_id: (_1 = item.productId) !== null && _1 !== void 0 ? _1 : null,
                    asin: (_2 = item.asin) !== null && _2 !== void 0 ? _2 : null,
                    ml_item_id: (_3 = item.mlItemId) !== null && _3 !== void 0 ? _3 : null,
                });
            }
        }
        if (orderRows.length === 0)
            return;
        const BATCH = 500;
        const ordTable = shared_1.bigquery.dataset(bq_analytics_1.BQ_DATASET).table('orders');
        const itmTable = shared_1.bigquery.dataset(bq_analytics_1.BQ_DATASET).table('order_items');
        for (let i = 0; i < orderRows.length; i += BATCH) {
            await ordTable.insert(orderRows.slice(i, i + BATCH), { skipInvalidRows: true });
        }
        for (let i = 0; i < itemRows.length; i += BATCH) {
            await itmTable.insert(itemRows.slice(i, i + BATCH), { skipInvalidRows: true });
        }
        console.log(`[BQ Append] ${dateStr}: orders=${orderRows.length}, items=${itemRows.length}`);
    }
    catch (bqErr) {
        // Non-critical: BQ is analytics layer — don't let it fail the Firestore cron
        console.error('[BQ Append] Failed (non-critical):', bqErr);
    }
}
exports.appendOrdersToBQForDate = appendOrdersToBQForDate;
// ═══════════════════════════════════════════════════════════════════════════════
// ─── SEARCH ANALYTICS — BigQuery Infrastructure ───────────────────────────────
// ═══════════════════════════════════════════════════════════════════════════════
//
// Table: euro_analytics.search_events
// Partitioned by event_date (DATE), clustered by event_type then normalized_term.
//
// Real-time ingestion: onSearchEventCreated (Firestore trigger) → BQ insert
// Backfill:           backfillSearchEventsToBigQuery (callable, one-time)
// Reporting:          querySearchAnalytics (callable, 6 query types)
// ─────────────────────────────────────────────────────────────────────────────
//# sourceMappingURL=inbox.js.map