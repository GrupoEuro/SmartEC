/**
 * inbox.ts
 * Universal Inbox webhooks and management: Meta/WhatsApp/Instagram/Facebook,
 * Telegram, Email, applyInboxChannelConfig, sendInboxReply.
 */
import * as functions from 'firebase-functions';
import * as admin from 'firebase-admin';
import {
    db, bigquery, getIntegrationsConfig, getOfficialContactEmail,
    invalidateOfficialEmailCache, invalidateWebsiteCache, invalidateIntegrationsCache,
} from './shared';
import { getValidMeliToken } from './meli-shared';
import { ensureBQSchema, BQ_DATASET, BQ_LOCATION } from './bq-analytics';

type InboxChannel = 'whatsapp' | 'instagram' | 'facebook' | 'telegram' | 'tiktok' | 'email' | 'website' | 'mercadolibre';

/** Load stored channel credentials from Firestore config/inbox_credentials */
async function loadInboxCredentials(): Promise<Record<string, any>> {
    try {
        const snap = await db.collection('config').doc('inbox_credentials').get();
        return snap.exists ? ((snap.data() ?? {}) as Record<string, any>) : {};
    } catch {
        return {};
    }
}

/**
 * Upsert a conversation keyed by (channel + channelConversationId).
 * Returns the Firestore document ID.
 */
async function upsertConversation(data: {
    channel: InboxChannel;
    channelConversationId: string;
    customerName: string;
    customerHandle: string;
    customerAvatar?: string;
    customerEmail?: string;
    customerPhone?: string;
    emailSubject?: string;
}): Promise<string> {
    const snap = await db.collection('customer_conversations')
        .where('channel', '==', data.channel)
        .where('channelConversationId', '==', data.channelConversationId)
        .limit(1)
        .get();

    if (!snap.empty) {
        const ref = snap.docs[0].ref;
        const existing = snap.docs[0].data();
        const updatePayload: Record<string, any> = {
            customerHandle: data.customerHandle,
            status: 'open',
            updatedAt: admin.firestore.FieldValue.serverTimestamp(),
        };
        // Only overwrite name if incoming name is non-generic or existing name is empty
        if (data.customerName && (!existing.customerName || existing.customerName.startsWith('FB ') || existing.customerName.startsWith('IG '))) {
            updatePayload.customerName = data.customerName;
        }
        if (data.customerEmail) updatePayload.customerEmail = data.customerEmail;
        if (data.customerPhone) updatePayload.customerPhone = data.customerPhone;
        if (data.emailSubject) updatePayload.emailSubject = data.emailSubject;
        await ref.update(updatePayload);
        return ref.id;
    }

    const ref = await db.collection('customer_conversations').add({
        ...data,
        status: 'open',
        priority: 'normal',
        tags: [],
        unreadCount: 0,
        lastMessage: { text: '', direction: 'inbound', timestamp: admin.firestore.Timestamp.now() },
        createdAt: admin.firestore.FieldValue.serverTimestamp(),
        updatedAt: admin.firestore.FieldValue.serverTimestamp(),
    });
    return ref.id;
}

/** Add a message to a conversation's subcollection and update the parent's lastMessage preview. */
async function addMessage(conversationId: string, msg: {
    direction: 'inbound' | 'outbound';
    type: 'text' | 'image' | 'video' | 'audio' | 'document' | 'template' | 'comment';
    content: string;
    mediaUrl?: string;
    platformMessageId: string;
    status: 'received' | 'sent' | 'delivered' | 'read' | 'failed';
    sentBy?: string;
    sentByName?: string;
    errorReason?: string;
}): Promise<void> {
    const now = admin.firestore.FieldValue.serverTimestamp();
    const msgRef = db.collection(`customer_conversations/${conversationId}/messages`).doc();
    await msgRef.set({
        ...msg,
        text: msg.content,
        senderName: msg.sentByName ?? undefined,
        timestamp: now,
    });

    const preview = msg.content.length > 80 ? msg.content.slice(0, 80) + '…' : msg.content;
    await db.collection('customer_conversations').doc(conversationId).update({
        lastMessage: {
            text: preview || (msg.type !== 'text' ? `[${msg.type}]` : ''),
            direction: msg.direction,
            timestamp: admin.firestore.Timestamp.now(),
            agentName: msg.sentByName ?? null,
        },
        unreadCount: msg.direction === 'inbound'
            ? admin.firestore.FieldValue.increment(1)
            : 0,
        updatedAt: now,
    });
}

/** Resolve a Meta media URL to a public download link. */
async function resolveMetaMedia(mediaId: string, accessToken: string): Promise<string | undefined> {
    if (!accessToken) return undefined;
    try {
        const r = await fetch(`https://graph.facebook.com/v19.0/${mediaId}`, {
            headers: { Authorization: `Bearer ${accessToken}` }
        });
        const data = await r.json() as any;
        return data?.url;
    } catch { return undefined; }
}

/** Resolve Facebook / Instagram user profile name via Graph API. */
async function resolveMetaProfileName(senderId: string, token: string, fallbackPrefix: string): Promise<string> {
    if (!token) return `${fallbackPrefix} ${senderId}`;
    try {
        const r = await fetch(
            `https://graph.facebook.com/v19.0/${senderId}?fields=name,first_name,last_name,username&access_token=${encodeURIComponent(token)}`
        );
        if (r.ok) {
            const p = await r.json() as any;
            const fullName = p.name || `${p.first_name ?? ''} ${p.last_name ?? ''}`.trim() || p.username;
            if (fullName) return fullName;
        }
    } catch { /* ignore */ }
    return `${fallbackPrefix} ${senderId}`;
}

// ── Meta Webhook (WhatsApp + Instagram + Facebook Messenger) ─────────────────
// Single endpoint for all Meta platforms. Meta distinguishes them via `object` field.
// Webhook URL: https://us-central1-tiendapraxis.cloudfunctions.net/metaInboxWebhook

export const metaInboxWebhook = functions.https.onRequest(async (req, res) => {
    const creds = await loadInboxCredentials();

    // ── Verification handshake (GET) ──────────────────────────────────────────
    if (req.method === 'GET') {
        const incomingToken = String(req.query['hub.verify_token'] ?? '');
        const validTokens = [
            creds.whatsapp?.verifyToken,
            creds.instagram?.verifyToken,
            creds.facebook?.verifyToken,
            functions.config().meta?.verify_token,
            process.env.META_VERIFY_TOKEN,
        ].filter(Boolean);

        if (incomingToken && validTokens.includes(incomingToken)) {
            res.status(200).send(req.query['hub.challenge']);
        } else {
            res.sendStatus(403);
        }
        return;
    }

    // ── ACK immediately — Meta requires response < 5 s ───────────────────────
    res.sendStatus(200);

    const body = req.body;
    if (!body?.object) return;

    const waToken = creds.whatsapp?.waToken ?? functions.config().meta?.wa_token ?? process.env.WA_TOKEN ?? '';
    const igToken = creds.instagram?.igToken ?? functions.config().meta?.ig_token ?? process.env.IG_TOKEN ?? '';
    const fbPageToken = creds.facebook?.fbPageToken ?? functions.config().meta?.fb_page_token ?? process.env.FB_PAGE_TOKEN ?? '';

    try {
        if (body.object === 'whatsapp_business_account') {
            for (const entry of body.entry ?? []) {
                for (const change of entry.changes ?? []) {
                    const value = change.value;
                    for (const msg of value?.messages ?? []) {
                        const phone = msg.from as string;
                        const contactName = (value.contacts?.[0]?.profile?.name as string) ?? phone;

                        const convId = await upsertConversation({
                            channel: 'whatsapp',
                            channelConversationId: phone,
                            customerHandle: phone,
                            customerPhone: phone,
                            customerName: contactName,
                        });

                        let mediaUrl: string | undefined;
                        if (msg.image?.id) mediaUrl = await resolveMetaMedia(msg.image.id, waToken);
                        if (msg.document?.id) mediaUrl = await resolveMetaMedia(msg.document.id, waToken);
                        if (msg.audio?.id) mediaUrl = await resolveMetaMedia(msg.audio.id, waToken);
                        if (msg.video?.id) mediaUrl = await resolveMetaMedia(msg.video.id, waToken);

                        await addMessage(convId, {
                            direction: 'inbound',
                            type: msg.image ? 'image' : msg.document ? 'document' : msg.audio ? 'audio' : msg.video ? 'video' : 'text',
                            content: msg.text?.body ?? msg.caption ?? '',
                            mediaUrl,
                            platformMessageId: msg.id,
                            status: 'received',
                        });
                    }
                }
            }
        } else if (body.object === 'instagram') {
            for (const entry of body.entry ?? []) {
                for (const msgEvent of entry.messaging ?? []) {
                    // Ignore delivery/read receipts and echo messages sent by our own account
                    if (!msgEvent.message || msgEvent.message.is_echo) continue;

                    const senderId = String(msgEvent.sender?.id ?? '');
                    if (!senderId) continue;
                    const senderName = msgEvent.sender?.name || await resolveMetaProfileName(senderId, igToken, 'IG');

                    const convId = await upsertConversation({
                        channel: 'instagram',
                        channelConversationId: senderId,
                        customerHandle: senderId,
                        customerName: senderName,
                    });

                    await addMessage(convId, {
                        direction: 'inbound',
                        type: msgEvent.message?.attachments?.[0]?.type === 'image' ? 'image' : 'text',
                        content: msgEvent.message?.text ?? '',
                        mediaUrl: msgEvent.message?.attachments?.[0]?.payload?.url,
                        platformMessageId: msgEvent.message?.mid ?? `ig_${Date.now()}`,
                        status: 'received',
                    });
                }
            }
        } else if (body.object === 'page') {
            for (const entry of body.entry ?? []) {
                for (const msgEvent of entry.messaging ?? []) {
                    // Ignore delivery/read receipts and echo messages sent by our own page
                    if (!msgEvent.message || msgEvent.message.is_echo) continue;

                    const senderId = String(msgEvent.sender?.id ?? '');
                    if (!senderId) continue;
                    const senderName = await resolveMetaProfileName(senderId, fbPageToken, 'FB');

                    const convId = await upsertConversation({
                        channel: 'facebook',
                        channelConversationId: senderId,
                        customerHandle: senderId,
                        customerName: senderName,
                    });

                    await addMessage(convId, {
                        direction: 'inbound',
                        type: msgEvent.message?.attachments?.[0]?.type === 'image' ? 'image' : 'text',
                        content: msgEvent.message?.text ?? '',
                        mediaUrl: msgEvent.message?.attachments?.[0]?.payload?.url,
                        platformMessageId: msgEvent.message?.mid ?? `fb_${Date.now()}`,
                        status: 'received',
                    });
                }
            }
        }
    } catch (err) {
        console.error('[metaInboxWebhook] Error processing payload:', err);
    }
});

// ── TikTok Business Messaging Webhook ────────────────────────────────────────
// Webhook URL: https://us-central1-tiendapraxis.cloudfunctions.net/tiktokInboxWebhook

export const tiktokInboxWebhook = functions.https.onRequest(async (req, res) => {
    if (req.method === 'GET') {
        const challenge = req.query['challenge'] || req.query['hub.challenge'] || 'ok';
        res.status(200).send(challenge);
        return;
    }

    res.sendStatus(200);

    try {
        const body = req.body ?? {};
        // TikTok webhook verification ping inside POST
        if (body.challenge) return;

        const contentObj = typeof body.content === 'string'
            ? JSON.parse(body.content)
            : (body.content || body.data || body);

        const senderId = String(
            contentObj.from_user?.open_id
            || contentObj.sender_id
            || contentObj.user_id
            || body.user_openid
            || ''
        );
        if (!senderId) return;

        const senderName = contentObj.from_user?.display_name
            || contentObj.from_user?.username
            || contentObj.sender_name
            || `TikTok ${senderId.slice(0, 8)}`;

        const handle = contentObj.from_user?.username
            ? `@${contentObj.from_user.username}`
            : senderId;

        const text = contentObj.text?.body
            || contentObj.text
            || contentObj.message?.text
            || '';

        const mediaUrl = contentObj.image?.url || contentObj.media_url || undefined;
        if (!text && !mediaUrl) return;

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
    } catch (err) {
        console.error('[tiktokInboxWebhook] Error:', err);
    }
});

// ── Telegram Webhook ─────────────────────────────────────────────────────────
// Telegram Bot API — set webhook via:
// curl "https://api.telegram.org/bot<TOKEN>/setWebhook?url=https://us-central1-tiendapraxis.cloudfunctions.net/telegramInboxWebhook"
// No approval needed — create bot instantly with @BotFather.

export const telegramInboxWebhook = functions.https.onRequest(async (req, res) => {
    res.sendStatus(200);

    const update = req.body;
    const msg = update.message || update.channel_post;
    if (!msg) return;

    const chatId = String(msg.chat.id);
    const firstName = msg.from?.first_name ?? '';
    const lastName = msg.from?.last_name ?? '';
    const senderName = `${firstName} ${lastName}`.trim() || `Telegram ${chatId}`;
    const username = msg.from?.username ? `@${msg.from.username}` : chatId;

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
            content: msg.text ?? msg.caption ?? '',
            platformMessageId: String(msg.message_id),
            status: 'received',
        });
    } catch (err) {
        console.error('[telegramInboxWebhook] Error:', err);
    }
});

// ── Email Inbound Webhook (hola@importadoraeuro.com) ─────────────────────────
// Supports both Resend Inbound Webhooks AND SendGrid Inbound Parse Webhooks.
// URL: https://us-central1-tiendapraxis.cloudfunctions.net/emailInboxWebhook

export const emailInboxWebhook = functions.https.onRequest(async (req, res) => {
    res.sendStatus(200);

    try {
        const payload = req.body?.data && req.body?.type === 'email.received'
            ? req.body.data
            : (req.body ?? {});

        const rawFrom = String(payload.from ?? '');
        const subject = String(payload.subject ?? '(Sin asunto)');
        const text = String(payload.text ?? payload.html ?? '');
        let envelope: any = {};
        if (typeof payload.envelope === 'string') {
            try { envelope = JSON.parse(payload.envelope); } catch { /* ignore */ }
        } else if (payload.envelope && typeof payload.envelope === 'object') {
            envelope = payload.envelope;
        }

        // Extract clean email address: "Juan García <juan@example.com>" → "juan@example.com"
        const angleEmailMatch = rawFrom.match(/<([^>]+)>/);
        const fromEmail = (angleEmailMatch ? angleEmailMatch[1] : String(envelope.from ?? rawFrom)).trim().toLowerCase();
        if (!fromEmail) return;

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
            platformMessageId: String(payload['message-id'] ?? payload.email_id ?? payload.id ?? `email_${Date.now()}`),
            status: 'received',
        });
    } catch (err) {
        console.error('[emailInboxWebhook] Error:', err);
    }
});

// ── Apply Inbox Channel Config ────────────────────────────────────────────────
// Callable: receives channel credentials from the admin UI and stores them
// securely in Firestore (admin-only collection) so the webhook functions can
// read them at runtime. This removes the need for CLI-based config:set.

export const applyInboxChannelConfig = functions.https.onCall(async (data, context) => {
    if (!context.auth) throw new functions.https.HttpsError('unauthenticated', 'Login required.');

    // Only SUPER_ADMIN / ADMIN can apply channel configs
    const profileSnap = await db.collection('users').doc(context.auth.uid).get();
    const role = profileSnap.data()?.role ?? '';
    if (!['SUPER_ADMIN', 'ADMIN'].includes(role)) {
        throw new functions.https.HttpsError('permission-denied', 'Admin role required.');
    }

    const { channel, creds } = data ?? {};
    if (!channel || typeof creds !== 'object') {
        throw new functions.https.HttpsError('invalid-argument', 'channel and creds required.');
    }

    // Store credentials in a secure admin-only Firestore document
    // (protected by Firestore rules — only service account can read)
    await db.collection('config').doc('inbox_credentials').set(
        { [channel]: creds, updatedAt: admin.firestore.FieldValue.serverTimestamp() },
        { merge: true }
    );

    // If email channel account (replyFrom) was updated, sync it globally so every
    // module (Storefront, Website Config, Integrations, Transactional Emails) uses it
    if (channel === 'email' && creds.replyFrom && typeof creds.replyFrom === 'string' && creds.replyFrom.trim()) {
        const cleanEmail = creds.replyFrom.trim();
        await Promise.all([
            db.collection('config').doc('inbox_channels').set(
                { email: { handle: cleanEmail }, updatedAt: admin.firestore.FieldValue.serverTimestamp() },
                { merge: true }
            ),
            db.collection('config').doc('website').set(
                { general: { email: cleanEmail }, updatedAt: admin.firestore.FieldValue.serverTimestamp() },
                { merge: true }
            ),
            db.collection('config').doc('integrations').set(
                { email: { replyTo: cleanEmail } },
                { merge: true }
            ),
        ]);
        invalidateOfficialEmailCache();
        invalidateWebsiteCache();
        invalidateIntegrationsCache();
    }

    // For Telegram: auto-register the webhook immediately using the provided bot token
    if (channel === 'telegram' && creds.botToken) {
        const webhookUrl = `https://us-central1-tiendapraxis.cloudfunctions.net/telegramInboxWebhook`;
        try {
            const res = await fetch(
                `https://api.telegram.org/bot${creds.botToken}/setWebhook?url=${encodeURIComponent(webhookUrl)}`
            );
            const json = await res.json() as any;
            if (!json.ok) {
                console.warn('[applyInboxChannelConfig] Telegram setWebhook warning:', json.description);
            } else {
                console.log('[applyInboxChannelConfig] Telegram webhook registered successfully.');
            }
        } catch (err) {
            console.error('[applyInboxChannelConfig] Telegram setWebhook error:', err);
            // Don't throw — creds are saved even if webhook registration fails
        }
    }

    return { success: true, channel };
});

// ── Send Inbox Reply ─────────────────────────────────────────────────────────
// Callable from internal app. Routes the reply to the correct platform API.

export const sendInboxReply = functions.https.onCall(async (data, context) => {
    if (!context.auth) throw new functions.https.HttpsError('unauthenticated', 'Login required.');
    const { conversationId, message } = data ?? {};
    if (!conversationId || !message?.trim())
        throw new functions.https.HttpsError('invalid-argument', 'conversationId and message required.');

    const convSnap = await db.collection('customer_conversations').doc(conversationId).get();
    if (!convSnap.exists) throw new functions.https.HttpsError('not-found', 'Conversation not found.');

    const conv = convSnap.data()!;
    const channel = conv.channel as InboxChannel;
    const handle = (conv.customerHandle || conv.channelConversationId || '') as string;
    const agentName = context.auth.token.name ?? context.auth.token.email ?? 'Soporte';
    const agentUid = context.auth.uid;

    // ── Send via platform ──────────────────────────────────────────────────────
    let sent = false;
    let errorReason: string | undefined;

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
        await db.collection('customer_conversations').doc(conversationId).update({
            updatedAt: admin.firestore.FieldValue.serverTimestamp(),
        });
        return { ok: true };
    }

    // ── Load credentials from Firestore (saved via applyInboxChannelConfig) ──────
    const firestoreCreds = await loadInboxCredentials();

    const getCred = (ch: string, key: string, envFallback: string) =>
        firestoreCreds[ch]?.[key] ?? functions.config()[ch]?.[key] ?? process.env[envFallback] ?? '';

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
        if (!sent) errorReason = `WhatsApp Graph API HTTP ${r.status}`;
    } else if (channel === 'telegram') {
        const botToken = getCred('telegram', 'botToken', 'TELEGRAM_BOT_TOKEN') || getCred('telegram', 'bot_token', 'TELEGRAM_BOT_TOKEN');
        const chatId = conv.channelConversationId || handle;
        const r = await fetch(`https://api.telegram.org/bot${botToken}/sendMessage`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ chat_id: chatId, text: message })
        });
        sent = r.ok;
        if (!sent) errorReason = `Telegram Bot API HTTP ${r.status}`;
    } else if (channel === 'email') {
        const integrations = await getIntegrationsConfig().catch(() => ({} as any));
        const officialEmail = await getOfficialContactEmail();
        const resendKey = getCred('email', 'resendKey', 'RESEND_API_KEY')
            || integrations?.email?.apiKey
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
            if (!sent) errorReason = `Resend API HTTP ${r.status}`;
        } else if (sgKey) {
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
            if (!sent) errorReason = `SendGrid API HTTP ${r.status}`;
        } else {
            errorReason = `No Resend or SendGrid API Key configured for ${replyFrom}`;
        }
    } else if (channel === 'instagram' || channel === 'facebook') {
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
        if (!sent) errorReason = `Meta Graph API HTTP ${r.status}`;
    } else if (channel === 'tiktok') {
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
        if (!sent) errorReason = `TikTok API HTTP ${r.status}`;
    } else if (channel === 'mercadolibre') {
        let meliPlatformMsgId = `out_${Date.now()}`;
        let alreadyAnsweredOnMeli = false;
        try {
            const accessToken = await getValidMeliToken();
            const integrationsSnap = await db.collection('config').doc('integrations').get();
            const sellerUserId = integrationsSnap.data()?.meli?.userId;

            const isQuestion = conv.meliTopic === 'questions' || conversationId.startsWith('meli_q_');
            if (isQuestion) {
                let questionId = conv.lastQuestionId;
                if (!questionId) {
                    const lastInSnap = await db.collection(`customer_conversations/${conversationId}/messages`)
                        .where('direction', '==', 'inbound')
                        .limit(5)
                        .get();
                    if (!lastInSnap.empty) {
                        questionId = lastInSnap.docs[lastInSnap.docs.length - 1].data().platformMessageId;
                    }
                }
                if (!questionId) throw new Error('No se encontró el ID de la pregunta de MercadoLibre');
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
                    if (qCheckRes?.ok) {
                        const freshQ = await qCheckRes.json() as any;
                        if (freshQ?.status === 'ANSWERED' || freshQ?.answer?.text) {
                            alreadyAnsweredOnMeli = true;
                            const webAnswerText = freshQ.answer?.text || '(Respondida en MercadoLibre)';
                            const ansTs = freshQ.answer?.date_created
                                ? admin.firestore.Timestamp.fromDate(new Date(freshQ.answer.date_created))
                                : admin.firestore.Timestamp.now();
                            await db.collection(`customer_conversations/${conversationId}/messages`).doc(`ans_${questionId}`).set({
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
                            await db.collection('customer_conversations').doc(conversationId).set({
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
            } else {
                const packId = conv.meliPackId || conv.channelConversationId || conversationId.replace(/^meli_msg_/, '');
                const buyerId = conv.meliBuyerId || handle;
                if (!packId || !sellerUserId || !buyerId) {
                    throw new Error('Faltan IDs de pack, vendedor o comprador para responder en MercadoLibre');
                }
                const r = await fetch(
                    `https://api.mercadolibre.com/messages/packs/${packId}/sellers/${sellerUserId}?tag=post_sale`,
                    {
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
                    }
                );
                sent = r.ok;
                if (sent) {
                    try {
                        const resJson = await r.json() as any;
                        if (resJson?.id) meliPlatformMsgId = String(resJson.id);
                    } catch { /* ignore */ }
                } else {
                    const errBody = await r.text();
                    errorReason = `MeLi Post-Sale API (${r.status}): ${errBody}`;
                }
            }
        } catch (meliErr: any) {
            sent = false;
            errorReason = meliErr?.message || 'Error al enviar respuesta a MercadoLibre';
        }

        // Write MeLi outbound message with deterministic ID so webhook sync won't duplicate it
        const nowTs = admin.firestore.Timestamp.now();
        await db.collection(`customer_conversations/${conversationId}/messages`).doc(meliPlatformMsgId).set({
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
            errorReason: sent ? null : (errorReason ?? 'Platform API error'),
            timestamp: nowTs,
        }, { merge: true });

        const preview = message.length > 80 ? message.slice(0, 80) + '…' : message;
        await db.collection('customer_conversations').doc(conversationId).set({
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
        errorReason: sent ? undefined : (errorReason ?? 'Platform API error'),
    });

    // Move conversation to pending
    await db.collection('customer_conversations').doc(conversationId).update({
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


export async function appendOrdersToBQForDate(dateStr: string, ordersData: Array<{
    orderId: string;
    order: any;
    channel: string;
}>): Promise<void> {
    try {
        await ensureBQSchema();

        // DELETION FIRST TO ENSURE IDEMPOTENCY (ROLLING WINDOW SYNC)
        try {
            const PROJECT = JSON.parse(process.env.FIREBASE_CONFIG || '{}').projectId || process.env.GCLOUD_PROJECT || 'importadora-euro';
            await bigquery.query({
                query: `DELETE FROM \`${PROJECT}.${BQ_DATASET}.orders\` WHERE order_date = CAST(@fromDate AS DATE)`,
                params: { fromDate: dateStr }, location: BQ_LOCATION,
            });
            await bigquery.query({
                query: `DELETE FROM \`${PROJECT}.${BQ_DATASET}.order_items\` WHERE order_date = CAST(@fromDate AS DATE)`,
                params: { fromDate: dateStr }, location: BQ_LOCATION,
            });
        } catch (delErr: any) {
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

        const orderRows: any[] = [];
        const itemRows: any[] = [];

        for (const { orderId, order, channel } of ordersData) {
            const createdAt = (order['createdAt'] as admin.firestore.Timestamp)?.toDate();
            const items: any[] = order['items'] ?? [];

            orderRows.push({
                order_id: orderId,
                order_date: dateStr,
                created_at: createdAt?.toISOString() ?? null,
                source_channel: channel,
                status: order['status'] ?? null,
                total: Number(order['total'] ?? 0),
                state: order['shippingAddress']?.state ?? null,
                city: order['shippingAddress']?.city ?? null,
                customer_id: order['customer']?.id ?? null,
                customer_name: order['customer']?.name ?? null,
                item_count: items.length,
                fulfillment_type: order['fulfillmentType'] ?? null,
                payment_method: order['paymentMethod'] ?? null,
                external_order_id: order['externalOrderId'] ?? null,
            });

            for (const item of items) {
                const unitPrice = Number(item.price ?? item.unitPrice ?? 0);
                const qty = Number(item.quantity ?? 1);
                itemRows.push({
                    order_id: orderId,
                    order_date: dateStr,
                    source_channel: channel,
                    status: order['status'] ?? null,
                    sku: item.sku ?? null,
                    product_name: item.productName ?? item.name ?? null,
                    quantity: qty,
                    unit_price: unitPrice,
                    subtotal: Number(item.subtotal ?? (unitPrice * qty)),
                    brand: item.brand ?? null,
                    product_id: item.productId ?? null,
                    asin: item.asin ?? null,
                    ml_item_id: item.mlItemId ?? null,
                });
            }
        }

        if (orderRows.length === 0) return;

        const BATCH = 500;
        const ordTable = bigquery.dataset(BQ_DATASET).table('orders');
        const itmTable = bigquery.dataset(BQ_DATASET).table('order_items');

        for (let i = 0; i < orderRows.length; i += BATCH) {
            await ordTable.insert(orderRows.slice(i, i + BATCH), { skipInvalidRows: true });
        }
        for (let i = 0; i < itemRows.length; i += BATCH) {
            await itmTable.insert(itemRows.slice(i, i + BATCH), { skipInvalidRows: true });
        }

        console.log(`[BQ Append] ${dateStr}: orders=${orderRows.length}, items=${itemRows.length}`);
    } catch (bqErr) {
        // Non-critical: BQ is analytics layer — don't let it fail the Firestore cron
        console.error('[BQ Append] Failed (non-critical):', bqErr);
    }
}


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

