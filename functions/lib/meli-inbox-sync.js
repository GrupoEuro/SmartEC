"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.backfillMeliToInbox = exports.syncMeliToInbox = exports.syncMeliCommRecord = void 0;
/**
 * meli-inbox-sync.ts
 * MercadoLibre ↔ Universal Inbox conversation sync:
 * syncMeliToInbox (Firestore trigger), backfillMeliToInbox (HTTP on-demand & single-conversation live check).
 */
const functions = require("firebase-functions");
const admin = require("firebase-admin");
const shared_1 = require("./shared");
const meli_shared_1 = require("./meli-shared");
async function getMeliSellerUserId() {
    var _a, _b;
    try {
        const snap = await shared_1.db.collection('config').doc('integrations').get();
        const uid = (_b = (_a = snap.data()) === null || _a === void 0 ? void 0 : _a.meli) === null || _b === void 0 ? void 0 : _b.userId;
        return uid ? String(uid) : '';
    }
    catch (_c) {
        return '';
    }
}
async function syncMeliCommRecord(commData, sellerUserId, unreadPackIds) {
    var _a, _b, _c, _d, _e, _f, _g, _h, _j, _k, _l, _m, _o, _p, _q, _r, _s, _t, _u, _v, _w, _x;
    const topic = commData === null || commData === void 0 ? void 0 : commData.topic; // 'messages' or 'questions'
    const rawData = commData === null || commData === void 0 ? void 0 : commData.data;
    if (!rawData || (topic !== 'messages' && topic !== 'questions'))
        return 0;
    let syncedMessages = 0;
    if (topic === 'questions') {
        const itemId = rawData.item_id || commData.itemId;
        const senderId = ((_a = rawData.from) === null || _a === void 0 ? void 0 : _a.id) || commData.senderId;
        const questionText = (rawData.text || '').trim();
        if (!itemId || !senderId || !questionText)
            return 0;
        const conversationId = `meli_q_${itemId}_${senderId}`;
        const channelConversationId = `${itemId}_${senderId}`;
        const customerHandle = String(senderId);
        const questionId = String(rawData.id || `q_${Date.now()}`);
        const qStatus = String(rawData.status || '').toUpperCase();
        const qDate = rawData.date_created ? new Date(rawData.date_created) : new Date();
        const qTimestamp = admin.firestore.Timestamp.fromDate(isNaN(qDate.getTime()) ? new Date() : qDate);
        const answerText = typeof ((_b = rawData.answer) === null || _b === void 0 ? void 0 : _b.text) === 'string' ? rawData.answer.text.trim() : '';
        const hasAnswer = Boolean(answerText) || qStatus === 'ANSWERED';
        const isClosedUnanswered = ['CLOSED_UNANSWERED', 'DELETED', 'BANNED', 'DISABLED', 'UNDER_REVIEW'].includes(qStatus);
        let ansTimestamp = qTimestamp;
        if (hasAnswer) {
            const rawAnsDate = ((_c = rawData.answer) === null || _c === void 0 ? void 0 : _c.date_created)
                ? new Date(rawData.answer.date_created)
                : new Date(qDate.getTime() + 1000);
            const validAnsMs = isNaN(rawAnsDate.getTime())
                ? (qDate.getTime() + 1000)
                : Math.max(rawAnsDate.getTime(), qDate.getTime() + 1000);
            ansTimestamp = admin.firestore.Timestamp.fromDate(new Date(validAnsMs));
        }
        const convRef = shared_1.db.collection('customer_conversations').doc(conversationId);
        const ansId = `ans_${questionId}`;
        const ansMsgRef = convRef.collection('messages').doc(ansId);
        const [convSnap, existingAnsSnap] = await Promise.all([
            convRef.get(),
            hasAnswer ? ansMsgRef.get() : Promise.resolve(null),
        ]);
        const existingConv = convSnap.exists ? convSnap.data() : null;
        const existingAns = (existingAnsSnap === null || existingAnsSnap === void 0 ? void 0 : existingAnsSnap.exists) ? existingAnsSnap.data() : null;
        // Determine if this question was answered from Unibox or directly on MercadoLibre Website
        const answeredFromUnibox = Boolean((existingAns === null || existingAns === void 0 ? void 0 : existingAns.answeredVia) === 'unibox' ||
            ((existingAns === null || existingAns === void 0 ? void 0 : existingAns.sentBy) && (existingAns === null || existingAns === void 0 ? void 0 : existingAns.sentBy) !== 'meli_website'));
        const answeredVia = hasAnswer
            ? (answeredFromUnibox ? 'unibox' : 'meli_website')
            : null;
        const answeredByName = hasAnswer
            ? (answeredFromUnibox
                ? ((existingAns === null || existingAns === void 0 ? void 0 : existingAns.sentByName) || (existingAns === null || existingAns === void 0 ? void 0 : existingAns.senderName) || 'Agente Unibox')
                : 'MercadoLibre Web')
            : null;
        const customerName = (existingConv === null || existingConv === void 0 ? void 0 : existingConv.customerName) && existingConv.customerName !== 'Cliente ML'
            ? existingConv.customerName
            : (((_d = rawData.from) === null || _d === void 0 ? void 0 : _d.name) || 'Cliente ML');
        // 1. Always write the buyer's question (inbound) to the messages subcollection
        const qMsgRef = convRef.collection('messages').doc(questionId);
        await qMsgRef.set({
            id: questionId,
            direction: 'inbound',
            type: 'text',
            text: questionText,
            content: questionText,
            senderName: customerName,
            platformMessageId: questionId,
            meliQuestionId: questionId,
            meliItemId: String(itemId),
            meliQuestionStatus: qStatus || (hasAnswer ? 'ANSWERED' : 'UNANSWERED'),
            status: 'delivered',
            timestamp: qTimestamp,
        }, { merge: true });
        syncedMessages++;
        // 2. Write the seller's answer if present (outbound)
        if (hasAnswer) {
            const finalAnswerText = answerText || (existingAns === null || existingAns === void 0 ? void 0 : existingAns.content) || (existingAns === null || existingAns === void 0 ? void 0 : existingAns.text) || '(Respondida en MercadoLibre)';
            await ansMsgRef.set({
                id: ansId,
                direction: 'outbound',
                type: 'text',
                text: finalAnswerText,
                content: finalAnswerText,
                senderName: answeredFromUnibox ? answeredByName : 'Respondido en MercadoLibre Web',
                sentByName: answeredByName,
                answeredVia,
                meliAnswered: true,
                meliQuestionId: questionId,
                platformMessageId: ansId,
                status: 'sent',
                timestamp: ansTimestamp,
            }, { merge: true });
            syncedMessages++;
        }
        // 3. Only let this question control the parent conversation's top-level status/lastMessage
        //    if it is the same or newer than existingConv.lastQuestionTimestamp
        const existingQMs = (_g = (_f = (_e = existingConv === null || existingConv === void 0 ? void 0 : existingConv.lastQuestionTimestamp) === null || _e === void 0 ? void 0 : _e.toMillis) === null || _f === void 0 ? void 0 : _f.call(_e)) !== null && _g !== void 0 ? _g : 0;
        const isNewestOrSameQuestion = !(existingConv === null || existingConv === void 0 ? void 0 : existingConv.lastQuestionId) ||
            existingConv.lastQuestionId === questionId ||
            qTimestamp.toMillis() >= existingQMs;
        const convPayload = {
            id: conversationId,
            channel: 'mercadolibre',
            channelConversationId,
            customerName,
            customerHandle,
            meliTopic: 'questions',
            meliItemId: String(itemId),
            priority: (existingConv === null || existingConv === void 0 ? void 0 : existingConv.priority) || 'normal',
            tags: admin.firestore.FieldValue.arrayUnion('Pre-Venta'),
            updatedAt: hasAnswer ? ansTimestamp : qTimestamp,
        };
        if (!(existingConv === null || existingConv === void 0 ? void 0 : existingConv.createdAt)) {
            convPayload.createdAt = qTimestamp;
        }
        if (isNewestOrSameQuestion) {
            convPayload.lastQuestionId = questionId;
            convPayload.lastQuestionTimestamp = qTimestamp;
            convPayload.meliQuestionStatus = qStatus || (hasAnswer ? 'ANSWERED' : 'UNANSWERED');
            if (hasAnswer) {
                const finalAnswerText = answerText || (existingAns === null || existingAns === void 0 ? void 0 : existingAns.content) || (existingAns === null || existingAns === void 0 ? void 0 : existingAns.text) || '(Respondida en MercadoLibre)';
                convPayload.status = 'resolved';
                convPayload.unreadCount = 0;
                convPayload.meliAnswered = true;
                convPayload.answeredVia = answeredVia;
                convPayload.answeredByName = answeredByName;
                convPayload.answeredAt = ansTimestamp;
                convPayload.resolvedAt = (existingConv === null || existingConv === void 0 ? void 0 : existingConv.resolvedAt) || ansTimestamp;
                convPayload.lastMessage = {
                    text: finalAnswerText,
                    direction: 'outbound',
                    timestamp: ansTimestamp,
                    agentName: answeredByName,
                    answeredVia,
                };
            }
            else if (isClosedUnanswered) {
                convPayload.status = 'resolved';
                convPayload.unreadCount = 0;
                convPayload.meliAnswered = false;
                convPayload.answeredVia = 'meli_website';
                convPayload.answeredByName = 'Cerrada en MercadoLibre';
                convPayload.lastMessage = {
                    text: questionText,
                    direction: 'inbound',
                    timestamp: qTimestamp,
                };
            }
            else {
                convPayload.status = 'open';
                convPayload.unreadCount = ((_h = existingConv === null || existingConv === void 0 ? void 0 : existingConv.unreadCount) !== null && _h !== void 0 ? _h : 0) > 0 ? existingConv.unreadCount : 1;
                convPayload.meliAnswered = false;
                convPayload.answeredVia = null;
                convPayload.answeredByName = null;
                convPayload.lastMessage = {
                    text: questionText,
                    direction: 'inbound',
                    timestamp: qTimestamp,
                };
            }
        }
        await convRef.set(convPayload, { merge: true });
        return syncedMessages;
    }
    // ── topic === 'messages' (Post-Sale) ──────────────────────────────────────
    const msgList = Array.isArray(rawData.messages) ? [...rawData.messages] : [rawData];
    const packConversationStatus = String(((_j = rawData === null || rawData === void 0 ? void 0 : rawData.conversation_status) === null || _j === void 0 ? void 0 : _j.status) || '').toLowerCase();
    // Sort chronologically (oldest → newest) so the last message processed is the most recent
    msgList.sort((a, b) => {
        var _a, _b;
        const dA = new Date(((_a = a === null || a === void 0 ? void 0 : a.message_date) === null || _a === void 0 ? void 0 : _a.created) || (a === null || a === void 0 ? void 0 : a.date_created) || 0).getTime() || 0;
        const dB = new Date(((_b = b === null || b === void 0 ? void 0 : b.message_date) === null || _b === void 0 ? void 0 : _b.created) || (b === null || b === void 0 ? void 0 : b.date_created) || 0).getTime() || 0;
        return dA - dB;
    });
    // Group by packId in case msgList has messages (usually all for the same pack)
    let targetPackId = '';
    let buyerId = '';
    let buyerNameFromMsg = '';
    let firstMsgTimestamp = null;
    let lastMsgPayload = null;
    let hasAnySellerReply = false;
    let lastSellerReplyInfo = null;
    for (const msg of msgList) {
        if (!msg)
            continue;
        const textVal = (typeof msg.text === 'string' ? msg.text : ((_k = msg.text) === null || _k === void 0 ? void 0 : _k.plain) || '').trim();
        if (!textVal)
            continue;
        const resources = Array.isArray(msg.message_resources) ? msg.message_resources : [];
        const packResource = (_l = resources.find((r) => r.name === 'packs' || r.name === 'orders')) === null || _l === void 0 ? void 0 : _l.id;
        const sellerResource = (_m = resources.find((r) => r.name === 'sellers')) === null || _m === void 0 ? void 0 : _m.id;
        const packId = ((_o = msg.message_attachments) === null || _o === void 0 ? void 0 : _o.pack_id)
            || ((_p = msg.message_attachments) === null || _p === void 0 ? void 0 : _p.order_id)
            || packResource
            || msg.pack_id
            || msg.order_id
            || msg.resource_id
            || commData.orderId;
        const fromId = String(((_q = msg.from) === null || _q === void 0 ? void 0 : _q.user_id) || ((_r = msg.from) === null || _r === void 0 ? void 0 : _r.id) || msg.sender_id || '');
        const toObj = Array.isArray(msg.to) ? msg.to[0] : msg.to;
        const toId = String((toObj === null || toObj === void 0 ? void 0 : toObj.user_id) || (toObj === null || toObj === void 0 ? void 0 : toObj.id) || '');
        if (!packId || (!fromId && !toId))
            continue;
        targetPackId = String(packId);
        const effectiveSellerId = sellerUserId || (sellerResource ? String(sellerResource) : '');
        const isSellerSender = Boolean(effectiveSellerId && fromId === effectiveSellerId);
        const direction = isSellerSender ? 'outbound' : 'inbound';
        const msgBuyerId = isSellerSender ? (toId || fromId) : fromId;
        if (msgBuyerId && msgBuyerId !== effectiveSellerId)
            buyerId = msgBuyerId;
        const msgBuyerName = isSellerSender ? ((toObj === null || toObj === void 0 ? void 0 : toObj.name) || '') : (((_s = msg.from) === null || _s === void 0 ? void 0 : _s.name) || '');
        if (msgBuyerName && msgBuyerName !== 'Cliente ML')
            buyerNameFromMsg = msgBuyerName;
        const conversationId = `meli_msg_${targetPackId}`;
        const platformMessageId = String(msg.id || `msg_${Date.now()}`);
        const rawDateStr = ((_t = msg.message_date) === null || _t === void 0 ? void 0 : _t.created) || msg.date_created;
        const parsedDate = rawDateStr ? new Date(rawDateStr) : new Date();
        const msgTimestamp = admin.firestore.Timestamp.fromDate(isNaN(parsedDate.getTime()) ? new Date() : parsedDate);
        if (!firstMsgTimestamp)
            firstMsgTimestamp = msgTimestamp;
        const convRef = shared_1.db.collection('customer_conversations').doc(conversationId);
        const msgRef = convRef.collection('messages').doc(platformMessageId);
        const existingMsgSnap = direction === 'outbound' ? await msgRef.get() : null;
        const existingMsg = (existingMsgSnap === null || existingMsgSnap === void 0 ? void 0 : existingMsgSnap.exists) ? existingMsgSnap.data() : null;
        const answeredFromUnibox = Boolean((existingMsg === null || existingMsg === void 0 ? void 0 : existingMsg.answeredVia) === 'unibox' ||
            ((existingMsg === null || existingMsg === void 0 ? void 0 : existingMsg.sentBy) && (existingMsg === null || existingMsg === void 0 ? void 0 : existingMsg.sentBy) !== 'meli_website'));
        const msgAnsweredVia = direction === 'outbound'
            ? (answeredFromUnibox ? 'unibox' : 'meli_website')
            : null;
        const msgSenderName = direction === 'outbound'
            ? (answeredFromUnibox
                ? ((existingMsg === null || existingMsg === void 0 ? void 0 : existingMsg.sentByName) || (existingMsg === null || existingMsg === void 0 ? void 0 : existingMsg.senderName) || 'Agente Unibox')
                : 'Respondido en MercadoLibre Web')
            : (buyerNameFromMsg || 'Cliente ML');
        await msgRef.set({
            id: platformMessageId,
            direction,
            type: 'text',
            text: textVal,
            content: textVal,
            senderName: msgSenderName,
            sentByName: direction === 'outbound' ? msgSenderName : null,
            answeredVia: msgAnsweredVia,
            meliAnswered: direction === 'outbound' ? true : null,
            platformMessageId,
            status: direction === 'outbound' ? 'sent' : 'delivered',
            timestamp: msgTimestamp,
        }, { merge: true });
        if (direction === 'outbound') {
            hasAnySellerReply = true;
            lastSellerReplyInfo = {
                timestamp: msgTimestamp,
                answeredVia: msgAnsweredVia || 'meli_website',
                answeredByName: answeredFromUnibox ? msgSenderName : 'MercadoLibre Web',
            };
        }
        const isReadBySeller = Boolean(((_u = msg.message_date) === null || _u === void 0 ? void 0 : _u.read) ||
            msg.status === 'read' ||
            (unreadPackIds && !unreadPackIds.has(targetPackId)));
        lastMsgPayload = {
            text: textVal,
            direction,
            timestamp: msgTimestamp,
            agentName: direction === 'outbound'
                ? (answeredFromUnibox ? msgSenderName : 'MercadoLibre Web')
                : null,
            answeredVia: msgAnsweredVia,
            isReadBySeller,
        };
        syncedMessages++;
    }
    if (!targetPackId || !lastMsgPayload)
        return syncedMessages;
    const conversationId = `meli_msg_${targetPackId}`;
    const convRef = shared_1.db.collection('customer_conversations').doc(conversationId);
    const convSnap = await convRef.get();
    const existingConv = convSnap.exists ? convSnap.data() : null;
    // Also check if existing subcollection has a newer outbound message (in case a single-message webhook arrived)
    if (lastMsgPayload.direction === 'inbound' && !Array.isArray(rawData.messages)) {
        const subSnap = await convRef.collection('messages').get();
        for (const mDoc of subSnap.docs) {
            const m = mDoc.data();
            if (m.direction === 'outbound') {
                hasAnySellerReply = true;
                const mTs = m.timestamp || lastMsgPayload.timestamp;
                const mMs = (_w = (_v = mTs === null || mTs === void 0 ? void 0 : mTs.toMillis) === null || _v === void 0 ? void 0 : _v.call(mTs)) !== null && _w !== void 0 ? _w : 0;
                const lastMs = lastMsgPayload.timestamp.toMillis();
                const via = m.answeredVia === 'unibox' ? 'unibox' : 'meli_website';
                const byName = via === 'unibox' ? (m.sentByName || m.senderName || 'Agente Unibox') : 'MercadoLibre Web';
                lastSellerReplyInfo = { timestamp: mTs, answeredVia: via, answeredByName: byName };
                if (mMs >= lastMs) {
                    lastMsgPayload = {
                        text: m.content || m.text || '',
                        direction: 'outbound',
                        timestamp: mTs,
                        agentName: byName,
                        answeredVia: via,
                        isReadBySeller: true,
                    };
                }
            }
        }
    }
    const resolvedCustomerName = (existingConv === null || existingConv === void 0 ? void 0 : existingConv.customerName) && existingConv.customerName !== 'Cliente ML'
        ? existingConv.customerName
        : (buyerNameFromMsg || 'Cliente ML');
    const isPackUnreadOnMeli = unreadPackIds ? unreadPackIds.has(targetPackId) : false;
    const isThreadAnsweredOrClosed = lastMsgPayload.direction === 'outbound' ||
        hasAnySellerReply ||
        packConversationStatus === 'blocked' ||
        (Boolean(unreadPackIds) && !isPackUnreadOnMeli && Boolean(lastMsgPayload.isReadBySeller));
    const effectiveAnsweredVia = isThreadAnsweredOrClosed
        ? (lastMsgPayload.answeredVia || (lastSellerReplyInfo === null || lastSellerReplyInfo === void 0 ? void 0 : lastSellerReplyInfo.answeredVia) || (existingConv === null || existingConv === void 0 ? void 0 : existingConv.answeredVia) || 'meli_website')
        : null;
    const effectiveAnsweredByName = isThreadAnsweredOrClosed
        ? (lastMsgPayload.agentName || (lastSellerReplyInfo === null || lastSellerReplyInfo === void 0 ? void 0 : lastSellerReplyInfo.answeredByName) || (existingConv === null || existingConv === void 0 ? void 0 : existingConv.answeredByName) || 'MercadoLibre Web')
        : null;
    const convUpdate = {
        id: conversationId,
        channel: 'mercadolibre',
        channelConversationId: targetPackId,
        customerName: resolvedCustomerName,
        customerHandle: buyerId || (existingConv === null || existingConv === void 0 ? void 0 : existingConv.customerHandle) || targetPackId,
        meliTopic: 'messages',
        meliPackId: targetPackId,
        meliBuyerId: buyerId || (existingConv === null || existingConv === void 0 ? void 0 : existingConv.meliBuyerId) || '',
        meliConversationStatus: packConversationStatus || (existingConv === null || existingConv === void 0 ? void 0 : existingConv.meliConversationStatus) || 'active',
        priority: (existingConv === null || existingConv === void 0 ? void 0 : existingConv.priority) || 'normal',
        tags: admin.firestore.FieldValue.arrayUnion('Post-Venta'),
        status: isThreadAnsweredOrClosed ? 'resolved' : 'open',
        unreadCount: isThreadAnsweredOrClosed ? 0 : (((_x = existingConv === null || existingConv === void 0 ? void 0 : existingConv.unreadCount) !== null && _x !== void 0 ? _x : 0) > 0 ? existingConv.unreadCount : 1),
        meliAnswered: isThreadAnsweredOrClosed,
        answeredVia: effectiveAnsweredVia,
        answeredByName: effectiveAnsweredByName,
        answeredAt: isThreadAnsweredOrClosed
            ? ((lastSellerReplyInfo === null || lastSellerReplyInfo === void 0 ? void 0 : lastSellerReplyInfo.timestamp) || lastMsgPayload.timestamp)
            : null,
        lastMessage: {
            text: lastMsgPayload.text,
            direction: lastMsgPayload.direction,
            timestamp: lastMsgPayload.timestamp,
            agentName: lastMsgPayload.agentName || null,
            answeredVia: lastMsgPayload.answeredVia || null,
        },
        updatedAt: lastMsgPayload.timestamp,
    };
    if (!(existingConv === null || existingConv === void 0 ? void 0 : existingConv.createdAt) && firstMsgTimestamp) {
        convUpdate.createdAt = firstMsgTimestamp;
    }
    if (isThreadAnsweredOrClosed && !(existingConv === null || existingConv === void 0 ? void 0 : existingConv.resolvedAt)) {
        convUpdate.resolvedAt = (lastSellerReplyInfo === null || lastSellerReplyInfo === void 0 ? void 0 : lastSellerReplyInfo.timestamp) || lastMsgPayload.timestamp;
    }
    await convRef.set(convUpdate, { merge: true });
    return syncedMessages;
}
exports.syncMeliCommRecord = syncMeliCommRecord;
exports.syncMeliToInbox = functions
    .runWith({ timeoutSeconds: 60 })
    .firestore
    .document('meli_communications/{docId}')
    .onWrite(async (change) => {
    if (!change.after.exists)
        return; // Ignore deletes
    const commData = change.after.data();
    const sellerUserId = await getMeliSellerUserId();
    const synced = await syncMeliCommRecord(commData, sellerUserId);
    if (synced > 0) {
        console.log(`[syncMeliToInbox] Synced ${commData.topic} (${synced} msgs) into Universal Inbox`);
    }
});
// ── MercadoLibre Backfill, Bulk Live Answer Sync & Single-Conversation Check ─
exports.backfillMeliToInbox = functions
    .runWith({ timeoutSeconds: 540, memory: '1GB' })
    .https.onRequest(async (req, res) => {
    var _a, _b, _c, _d, _e, _f, _g, _h, _j, _k, _l;
    res.set('Access-Control-Allow-Origin', '*');
    res.set('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
    res.set('Access-Control-Allow-Headers', 'Content-Type, Authorization');
    if (req.method === 'OPTIONS') {
        res.status(204).send('');
        return;
    }
    try {
        const sellerUserId = await getMeliSellerUserId();
        const accessToken = await (0, meli_shared_1.getValidMeliToken)().catch(() => '');
        const singleConvId = String(((_a = req.body) === null || _a === void 0 ? void 0 : _a.conversationId) || ((_b = req.query) === null || _b === void 0 ? void 0 : _b.conversationId) || '').trim();
        const isQuickSync = Boolean(((_c = req.body) === null || _c === void 0 ? void 0 : _c.quickSync) || ((_d = req.query) === null || _d === void 0 ? void 0 : _d.quickSync));
        // ── FAST PATH: Verify a single MercadoLibre conversation live ────
        if (singleConvId && accessToken) {
            const convSnap = await shared_1.db.collection('customer_conversations').doc(singleConvId).get();
            if (!convSnap.exists) {
                res.status(200).json({ ok: false, error: 'Conversation not found' });
                return;
            }
            const convData = convSnap.data();
            let synced = 0;
            if (convData.meliTopic === 'questions' || singleConvId.startsWith('meli_q_')) {
                const qId = convData.lastQuestionId;
                if (qId) {
                    const qRes = await fetch(`https://api.mercadolibre.com/questions/${qId}?api_version=4`, {
                        headers: { Authorization: `Bearer ${accessToken}` },
                    });
                    if (qRes.ok) {
                        const freshQ = await qRes.json();
                        if (freshQ && freshQ.id) {
                            synced += await syncMeliCommRecord({ topic: 'questions', itemId: freshQ.item_id, senderId: (_e = freshQ.from) === null || _e === void 0 ? void 0 : _e.id, data: freshQ }, sellerUserId);
                        }
                    }
                }
            }
            else {
                const packId = convData.meliPackId || convData.channelConversationId || singleConvId.replace(/^meli_msg_/, '');
                if (packId && sellerUserId) {
                    const packUrl = `https://api.mercadolibre.com/messages/packs/${packId}/sellers/${sellerUserId}?tag=post_sale&mark_as_read=false`;
                    const pRes = await fetch(packUrl, {
                        headers: { Authorization: `Bearer ${accessToken}` },
                    });
                    if (pRes.ok) {
                        const packData = await pRes.json();
                        if (Array.isArray(packData === null || packData === void 0 ? void 0 : packData.messages) && packData.messages.length > 0) {
                            synced += await syncMeliCommRecord({ topic: 'messages', orderId: packId, data: packData }, sellerUserId);
                        }
                    }
                }
            }
            const updatedSnap = await shared_1.db.collection('customer_conversations').doc(singleConvId).get();
            res.status(200).json({
                ok: true,
                syncedMessages: synced,
                conversation: updatedSnap.exists ? Object.assign({ id: updatedSnap.id }, updatedSnap.data()) : null,
            });
            return;
        }
        // ── FULL SYNC PATH ───────────────────────────────────────────────
        let count = 0;
        let refreshedFromApi = 0;
        // 1. Fetch unread post-sale packs from MercadoLibre
        const unreadPackIds = new Set();
        if (accessToken) {
            try {
                const unreadRes = await fetch('https://api.mercadolibre.com/messages/unread?role=seller&tag=post_sale', {
                    headers: { Authorization: `Bearer ${accessToken}` },
                });
                if (unreadRes.ok) {
                    const unreadJson = await unreadRes.json();
                    for (const item of (unreadJson === null || unreadJson === void 0 ? void 0 : unreadJson.results) || []) {
                        const resPath = String((item === null || item === void 0 ? void 0 : item.resource) || '');
                        const m = resPath.match(/\/packs\/(\d+)/);
                        if (m === null || m === void 0 ? void 0 : m[1])
                            unreadPackIds.add(m[1]);
                    }
                }
            }
            catch (e) {
                console.warn('[backfillMeliToInbox] Failed to fetch unread packs:', e);
            }
        }
        // 2. Bulk-fetch all seller questions from MercadoLibre Search API (up to 450 questions in 9 requests)
        const freshQuestionsMap = new Map();
        if (accessToken) {
            try {
                const firstRes = await fetch('https://api.mercadolibre.com/my/received_questions/search?api_version=4&sort_fields=date_created&sort_types=DESC&limit=50&offset=0', { headers: { Authorization: `Bearer ${accessToken}` } });
                if (firstRes.ok) {
                    const firstJson = await firstRes.json();
                    const maxTotal = isQuickSync ? 50 : 450;
                    const total = Math.min(Number((firstJson === null || firstJson === void 0 ? void 0 : firstJson.total) || 0), maxTotal);
                    for (const q of (firstJson === null || firstJson === void 0 ? void 0 : firstJson.questions) || []) {
                        if (q === null || q === void 0 ? void 0 : q.id)
                            freshQuestionsMap.set(String(q.id), q);
                    }
                    const offsets = [];
                    for (let off = 50; off < total; off += 50)
                        offsets.push(off);
                    await Promise.all(offsets.map(async (off) => {
                        try {
                            const r = await fetch(`https://api.mercadolibre.com/my/received_questions/search?api_version=4&sort_fields=date_created&sort_types=DESC&limit=50&offset=${off}`, { headers: { Authorization: `Bearer ${accessToken}` } });
                            if (r.ok) {
                                const j = await r.json();
                                for (const q of (j === null || j === void 0 ? void 0 : j.questions) || []) {
                                    if (q === null || q === void 0 ? void 0 : q.id)
                                        freshQuestionsMap.set(String(q.id), q);
                                }
                            }
                        }
                        catch ( /* ignore page error */_a) { /* ignore page error */ }
                    }));
                    refreshedFromApi += freshQuestionsMap.size;
                }
            }
            catch (e) {
                console.warn('[backfillMeliToInbox] Bulk questions search failed:', e);
            }
        }
        // 3. Read meli_communications and sort chronologically so newer questions/messages win
        const syncedQuestionIds = new Set();
        const packIdsToFetch = new Set(unreadPackIds);
        const fallbackMessageDocs = [];
        if (!isQuickSync) {
            const snapshot = await shared_1.db.collection('meli_communications').get();
            const commDocs = [...snapshot.docs].sort((a, b) => {
                var _a, _b, _c, _d, _e, _f, _g, _h, _j, _k;
                const dA = a.data();
                const dB = b.data();
                const tA = new Date(((_a = dA.data) === null || _a === void 0 ? void 0 : _a.date_created) || ((_c = (_b = dA.data) === null || _b === void 0 ? void 0 : _b.message_date) === null || _c === void 0 ? void 0 : _c.created) || ((_e = (_d = dA.createdAt) === null || _d === void 0 ? void 0 : _d.toDate) === null || _e === void 0 ? void 0 : _e.call(_d)) || 0).getTime() || 0;
                const tB = new Date(((_f = dB.data) === null || _f === void 0 ? void 0 : _f.date_created) || ((_h = (_g = dB.data) === null || _g === void 0 ? void 0 : _g.message_date) === null || _h === void 0 ? void 0 : _h.created) || ((_k = (_j = dB.createdAt) === null || _j === void 0 ? void 0 : _j.toDate) === null || _k === void 0 ? void 0 : _k.call(_j)) || 0).getTime() || 0;
                return tA - tB;
            });
            for (const docSnap of commDocs) {
                const commData = docSnap.data();
                const topic = commData.topic;
                let rawData = commData.data;
                if (!rawData)
                    continue;
                if (topic === 'questions') {
                    const qId = String(rawData.id || '');
                    if (qId && freshQuestionsMap.has(qId)) {
                        rawData = freshQuestionsMap.get(qId);
                        commData.data = rawData;
                        syncedQuestionIds.add(qId);
                    }
                    else if (qId && accessToken && !((_f = rawData.answer) === null || _f === void 0 ? void 0 : _f.text)) {
                        try {
                            const qRes = await fetch(`https://api.mercadolibre.com/questions/${qId}?api_version=4`, {
                                headers: { Authorization: `Bearer ${accessToken}` },
                            });
                            if (qRes.ok) {
                                const freshQ = await qRes.json();
                                if (freshQ && freshQ.id) {
                                    rawData = freshQ;
                                    commData.data = freshQ;
                                    refreshedFromApi++;
                                }
                            }
                        }
                        catch ( /* ignore */_m) { /* ignore */ }
                    }
                    if (qId)
                        syncedQuestionIds.add(qId);
                    count += await syncMeliCommRecord(commData, sellerUserId, unreadPackIds);
                }
                else if (topic === 'messages') {
                    const resources = Array.isArray(rawData.message_resources) ? rawData.message_resources : [];
                    const packFromRes = (_g = resources.find((r) => r.name === 'packs' || r.name === 'orders')) === null || _g === void 0 ? void 0 : _g.id;
                    const packId = ((_h = rawData.message_attachments) === null || _h === void 0 ? void 0 : _h.pack_id)
                        || ((_j = rawData.message_attachments) === null || _j === void 0 ? void 0 : _j.order_id)
                        || packFromRes
                        || rawData.pack_id
                        || rawData.resource_id
                        || commData.orderId;
                    if (packId && accessToken && sellerUserId) {
                        packIdsToFetch.add(String(packId));
                    }
                    else {
                        fallbackMessageDocs.push(commData);
                    }
                }
            }
        }
        // 4. Sync any questions from freshQuestionsMap that were not in meli_communications
        const unsyncedFreshQuestions = [...freshQuestionsMap.values()]
            .filter(q => (q === null || q === void 0 ? void 0 : q.id) && !syncedQuestionIds.has(String(q.id)))
            .sort((a, b) => (new Date(a.date_created || 0).getTime() || 0) - (new Date(b.date_created || 0).getTime() || 0));
        const Q_BATCH = 10;
        for (let i = 0; i < unsyncedFreshQuestions.length; i += Q_BATCH) {
            const chunk = unsyncedFreshQuestions.slice(i, i + Q_BATCH);
            const counts = await Promise.all(chunk.map(freshQ => {
                var _a;
                return syncMeliCommRecord({ topic: 'questions', itemId: freshQ.item_id, senderId: (_a = freshQ.from) === null || _a === void 0 ? void 0 : _a.id, data: freshQ }, sellerUserId, unreadPackIds);
            }));
            count += counts.reduce((acc, c) => acc + c, 0);
        }
        // 5. Fetch & sync post-sale message packs in parallel batches of 10
        const packIdsList = [...packIdsToFetch];
        const PACK_BATCH = 10;
        for (let i = 0; i < packIdsList.length; i += PACK_BATCH) {
            const chunk = packIdsList.slice(i, i + PACK_BATCH);
            await Promise.all(chunk.map(async (packId) => {
                try {
                    const packUrl = `https://api.mercadolibre.com/messages/packs/${packId}/sellers/${sellerUserId}?tag=post_sale&mark_as_read=false`;
                    const pRes = await fetch(packUrl, {
                        headers: { Authorization: `Bearer ${accessToken}` },
                    });
                    if (pRes.ok) {
                        const packData = await pRes.json();
                        if (Array.isArray(packData === null || packData === void 0 ? void 0 : packData.messages) && packData.messages.length > 0) {
                            count += await syncMeliCommRecord({ topic: 'messages', orderId: packId, data: packData }, sellerUserId, unreadPackIds);
                            refreshedFromApi++;
                            return;
                        }
                    }
                }
                catch ( /* fallback below */_a) { /* fallback below */ }
            }));
        }
        // Sync any fallback message docs where pack API was unavailable
        for (const commData of fallbackMessageDocs) {
            count += await syncMeliCommRecord(commData, sellerUserId, unreadPackIds);
        }
        // 6. Final reconciliation pass on any MeLi conversations in customer_conversations still marked 'open'
        const openMeliSnap = await shared_1.db.collection('customer_conversations')
            .where('channel', '==', 'mercadolibre')
            .where('status', '==', 'open')
            .get();
        let reconciledOpen = 0;
        for (const convDoc of openMeliSnap.docs) {
            const c = convDoc.data();
            const isQuestion = c.meliTopic === 'questions' || convDoc.id.startsWith('meli_q_');
            if (isQuestion) {
                let qId = c.lastQuestionId;
                if (!qId) {
                    const mSnap = await convDoc.ref.collection('messages').limit(5).get();
                    const inDoc = mSnap.docs.find(d => d.data().direction === 'inbound');
                    qId = ((_k = inDoc === null || inDoc === void 0 ? void 0 : inDoc.data()) === null || _k === void 0 ? void 0 : _k.platformMessageId) || (inDoc === null || inDoc === void 0 ? void 0 : inDoc.id);
                }
                if (qId) {
                    let freshQ = freshQuestionsMap.get(String(qId));
                    if (!freshQ && accessToken) {
                        try {
                            const r = await fetch(`https://api.mercadolibre.com/questions/${qId}?api_version=4`, {
                                headers: { Authorization: `Bearer ${accessToken}` },
                            });
                            if (r.ok)
                                freshQ = await r.json();
                        }
                        catch ( /* ignore */_o) { /* ignore */ }
                    }
                    if (freshQ && freshQ.id) {
                        await syncMeliCommRecord({ topic: 'questions', itemId: freshQ.item_id, senderId: (_l = freshQ.from) === null || _l === void 0 ? void 0 : _l.id, data: freshQ }, sellerUserId, unreadPackIds);
                        reconciledOpen++;
                    }
                }
            }
            else {
                const packId = c.meliPackId || c.channelConversationId || convDoc.id.replace(/^meli_msg_/, '');
                if (packId && !unreadPackIds.has(String(packId))) {
                    // Not in MercadoLibre's unread list — mark as resolved on MercadoLibre Web
                    await convDoc.ref.set({
                        status: 'resolved',
                        unreadCount: 0,
                        meliAnswered: true,
                        answeredVia: c.answeredVia || 'meli_website',
                        answeredByName: c.answeredByName || 'MercadoLibre Web',
                    }, { merge: true });
                    reconciledOpen++;
                }
            }
        }
        res.status(200).json({
            ok: true,
            syncedMessages: count,
            refreshedFromApi,
            reconciledOpen,
            message: `Successfully synced ${count} messages (${refreshedFromApi} refreshed from MeLi API, ${reconciledOpen} open threads reconciled)!`,
        });
    }
    catch (error) {
        console.error('[backfillMeliToInbox] Error:', error);
        res.status(500).json({ ok: false, error: error.message });
    }
});
//# sourceMappingURL=meli-inbox-sync.js.map