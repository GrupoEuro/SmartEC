/**
 * meli-inbox-sync.ts
 * MercadoLibre ↔ Universal Inbox conversation sync:
 * syncMeliToInbox (Firestore trigger), backfillMeliToInbox (HTTP on-demand & single-conversation live check).
 */
import * as functions from 'firebase-functions';
import * as admin from 'firebase-admin';
import { db } from './shared';
import { getValidMeliToken } from './meli-shared';

async function getMeliSellerUserId(): Promise<string> {
    try {
        const snap = await db.collection('config').doc('integrations').get();
        const uid = snap.data()?.meli?.userId;
        return uid ? String(uid) : '';
    } catch {
        return '';
    }
}

export async function syncMeliCommRecord(
    commData: any,
    sellerUserId: string,
    unreadPackIds?: Set<string>
): Promise<number> {
    const topic = commData?.topic; // 'messages' or 'questions'
    const rawData = commData?.data;
    if (!rawData || (topic !== 'messages' && topic !== 'questions')) return 0;

    let syncedMessages = 0;

    if (topic === 'questions') {
        const itemId = rawData.item_id || commData.itemId;
        const senderId = rawData.from?.id || commData.senderId;
        const questionText = (rawData.text || '').trim();
        if (!itemId || !senderId || !questionText) return 0;

        const conversationId = `meli_q_${itemId}_${senderId}`;
        const channelConversationId = `${itemId}_${senderId}`;
        const customerHandle = String(senderId);
        const questionId = String(rawData.id || `q_${Date.now()}`);
        const qStatus = String(rawData.status || '').toUpperCase();

        const qDate = rawData.date_created ? new Date(rawData.date_created) : new Date();
        const qTimestamp = admin.firestore.Timestamp.fromDate(isNaN(qDate.getTime()) ? new Date() : qDate);

        const answerText = typeof rawData.answer?.text === 'string' ? rawData.answer.text.trim() : '';
        const hasAnswer = Boolean(answerText) || qStatus === 'ANSWERED';
        const isClosedUnanswered = ['CLOSED_UNANSWERED', 'DELETED', 'BANNED', 'DISABLED', 'UNDER_REVIEW'].includes(qStatus);

        let ansTimestamp = qTimestamp;
        if (hasAnswer) {
            const rawAnsDate = rawData.answer?.date_created
                ? new Date(rawData.answer.date_created)
                : new Date(qDate.getTime() + 1000);
            const validAnsMs = isNaN(rawAnsDate.getTime())
                ? (qDate.getTime() + 1000)
                : Math.max(rawAnsDate.getTime(), qDate.getTime() + 1000);
            ansTimestamp = admin.firestore.Timestamp.fromDate(new Date(validAnsMs));
        }

        const convRef = db.collection('customer_conversations').doc(conversationId);
        const ansId = `ans_${questionId}`;
        const ansMsgRef = convRef.collection('messages').doc(ansId);

        const [convSnap, existingAnsSnap] = await Promise.all([
            convRef.get(),
            hasAnswer ? ansMsgRef.get() : Promise.resolve(null),
        ]);

        const existingConv = convSnap.exists ? convSnap.data() : null;
        const existingAns = existingAnsSnap?.exists ? existingAnsSnap.data() : null;

        // Determine if this question was answered from Unibox or directly on MercadoLibre Website
        const answeredFromUnibox = Boolean(
            existingAns?.answeredVia === 'unibox' ||
            (existingAns?.sentBy && existingAns?.sentBy !== 'meli_website')
        );
        const answeredVia: 'unibox' | 'meli_website' | null = hasAnswer
            ? (answeredFromUnibox ? 'unibox' : 'meli_website')
            : null;
        const answeredByName = hasAnswer
            ? (answeredFromUnibox
                ? (existingAns?.sentByName || existingAns?.senderName || 'Agente Unibox')
                : 'MercadoLibre Web')
            : null;

        const customerName = existingConv?.customerName && existingConv.customerName !== 'Cliente ML'
            ? existingConv.customerName
            : (rawData.from?.name || 'Cliente ML');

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
            const finalAnswerText = answerText || existingAns?.content || existingAns?.text || '(Respondida en MercadoLibre)';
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
        const existingQMs = existingConv?.lastQuestionTimestamp?.toMillis?.() ?? 0;
        const isNewestOrSameQuestion =
            !existingConv?.lastQuestionId ||
            existingConv.lastQuestionId === questionId ||
            qTimestamp.toMillis() >= existingQMs;

        const convPayload: Record<string, any> = {
            id: conversationId,
            channel: 'mercadolibre',
            channelConversationId,
            customerName,
            customerHandle,
            meliTopic: 'questions',
            meliItemId: String(itemId),
            priority: existingConv?.priority || 'normal',
            tags: admin.firestore.FieldValue.arrayUnion('Pre-Venta'),
            updatedAt: hasAnswer ? ansTimestamp : qTimestamp,
        };

        if (!existingConv?.createdAt) {
            convPayload.createdAt = qTimestamp;
        }

        if (isNewestOrSameQuestion) {
            convPayload.lastQuestionId = questionId;
            convPayload.lastQuestionTimestamp = qTimestamp;
            convPayload.meliQuestionStatus = qStatus || (hasAnswer ? 'ANSWERED' : 'UNANSWERED');

            if (hasAnswer) {
                const finalAnswerText = answerText || existingAns?.content || existingAns?.text || '(Respondida en MercadoLibre)';
                convPayload.status = 'resolved';
                convPayload.unreadCount = 0;
                convPayload.meliAnswered = true;
                convPayload.answeredVia = answeredVia;
                convPayload.answeredByName = answeredByName;
                convPayload.answeredAt = ansTimestamp;
                convPayload.resolvedAt = existingConv?.resolvedAt || ansTimestamp;
                convPayload.lastMessage = {
                    text: finalAnswerText,
                    direction: 'outbound',
                    timestamp: ansTimestamp,
                    agentName: answeredByName,
                    answeredVia,
                };
            } else if (isClosedUnanswered) {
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
            } else {
                convPayload.status = 'open';
                convPayload.unreadCount = (existingConv?.unreadCount ?? 0) > 0 ? existingConv!.unreadCount : 1;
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
    const msgList: any[] = Array.isArray(rawData.messages) ? [...rawData.messages] : [rawData];
    const packConversationStatus: string = String(rawData?.conversation_status?.status || '').toLowerCase();

    // Sort chronologically (oldest → newest) so the last message processed is the most recent
    msgList.sort((a, b) => {
        const dA = new Date(a?.message_date?.created || a?.date_created || 0).getTime() || 0;
        const dB = new Date(b?.message_date?.created || b?.date_created || 0).getTime() || 0;
        return dA - dB;
    });

    // Group by packId in case msgList has messages (usually all for the same pack)
    let targetPackId = '';
    let buyerId = '';
    let buyerNameFromMsg = '';
    let firstMsgTimestamp: admin.firestore.Timestamp | null = null;
    let lastMsgPayload: {
        text: string;
        direction: 'inbound' | 'outbound';
        timestamp: admin.firestore.Timestamp;
        agentName?: string | null;
        answeredVia?: 'unibox' | 'meli_website' | null;
        isReadBySeller?: boolean;
    } | null = null;
    let hasAnySellerReply = false;
    let lastSellerReplyInfo: {
        timestamp: admin.firestore.Timestamp;
        answeredVia: 'unibox' | 'meli_website';
        answeredByName: string;
    } | null = null;

    for (const msg of msgList) {
        if (!msg) continue;
        const textVal = (typeof msg.text === 'string' ? msg.text : msg.text?.plain || '').trim();
        if (!textVal) continue;

        const resources: any[] = Array.isArray(msg.message_resources) ? msg.message_resources : [];
        const packResource = resources.find((r: any) => r.name === 'packs' || r.name === 'orders')?.id;
        const sellerResource = resources.find((r: any) => r.name === 'sellers')?.id;

        const packId = msg.message_attachments?.pack_id
            || msg.message_attachments?.order_id
            || packResource
            || msg.pack_id
            || msg.order_id
            || msg.resource_id
            || commData.orderId;

        const fromId = String(msg.from?.user_id || msg.from?.id || msg.sender_id || '');
        const toObj = Array.isArray(msg.to) ? msg.to[0] : msg.to;
        const toId = String(toObj?.user_id || toObj?.id || '');

        if (!packId || (!fromId && !toId)) continue;
        targetPackId = String(packId);

        const effectiveSellerId = sellerUserId || (sellerResource ? String(sellerResource) : '');
        const isSellerSender = Boolean(effectiveSellerId && fromId === effectiveSellerId);

        const direction: 'inbound' | 'outbound' = isSellerSender ? 'outbound' : 'inbound';
        const msgBuyerId = isSellerSender ? (toId || fromId) : fromId;
        if (msgBuyerId && msgBuyerId !== effectiveSellerId) buyerId = msgBuyerId;

        const msgBuyerName = isSellerSender ? (toObj?.name || '') : (msg.from?.name || '');
        if (msgBuyerName && msgBuyerName !== 'Cliente ML') buyerNameFromMsg = msgBuyerName;

        const conversationId = `meli_msg_${targetPackId}`;
        const platformMessageId = String(msg.id || `msg_${Date.now()}`);

        const rawDateStr = msg.message_date?.created || msg.date_created;
        const parsedDate = rawDateStr ? new Date(rawDateStr) : new Date();
        const msgTimestamp = admin.firestore.Timestamp.fromDate(isNaN(parsedDate.getTime()) ? new Date() : parsedDate);
        if (!firstMsgTimestamp) firstMsgTimestamp = msgTimestamp;

        const convRef = db.collection('customer_conversations').doc(conversationId);
        const msgRef = convRef.collection('messages').doc(platformMessageId);
        const existingMsgSnap = direction === 'outbound' ? await msgRef.get() : null;
        const existingMsg = existingMsgSnap?.exists ? existingMsgSnap.data() : null;

        const answeredFromUnibox = Boolean(
            existingMsg?.answeredVia === 'unibox' ||
            (existingMsg?.sentBy && existingMsg?.sentBy !== 'meli_website')
        );
        const msgAnsweredVia: 'unibox' | 'meli_website' | null = direction === 'outbound'
            ? (answeredFromUnibox ? 'unibox' : 'meli_website')
            : null;
        const msgSenderName = direction === 'outbound'
            ? (answeredFromUnibox
                ? (existingMsg?.sentByName || existingMsg?.senderName || 'Agente Unibox')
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

        const isReadBySeller = Boolean(
            msg.message_date?.read ||
            msg.status === 'read' ||
            (unreadPackIds && !unreadPackIds.has(targetPackId))
        );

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

    if (!targetPackId || !lastMsgPayload) return syncedMessages;

    const conversationId = `meli_msg_${targetPackId}`;
    const convRef = db.collection('customer_conversations').doc(conversationId);
    const convSnap = await convRef.get();
    const existingConv = convSnap.exists ? convSnap.data() : null;

    // Also check if existing subcollection has a newer outbound message (in case a single-message webhook arrived)
    if (lastMsgPayload.direction === 'inbound' && !Array.isArray(rawData.messages)) {
        const subSnap = await convRef.collection('messages').get();
        for (const mDoc of subSnap.docs) {
            const m = mDoc.data();
            if (m.direction === 'outbound') {
                hasAnySellerReply = true;
                const mTs: admin.firestore.Timestamp = m.timestamp || lastMsgPayload.timestamp;
                const mMs = mTs?.toMillis?.() ?? 0;
                const lastMs = lastMsgPayload.timestamp.toMillis();
                const via: 'unibox' | 'meli_website' = m.answeredVia === 'unibox' ? 'unibox' : 'meli_website';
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

    const resolvedCustomerName = existingConv?.customerName && existingConv.customerName !== 'Cliente ML'
        ? existingConv.customerName
        : (buyerNameFromMsg || 'Cliente ML');

    const isPackUnreadOnMeli = unreadPackIds ? unreadPackIds.has(targetPackId) : false;
    const isThreadAnsweredOrClosed =
        lastMsgPayload.direction === 'outbound' ||
        hasAnySellerReply ||
        packConversationStatus === 'blocked' ||
        (Boolean(unreadPackIds) && !isPackUnreadOnMeli && Boolean(lastMsgPayload.isReadBySeller));

    const effectiveAnsweredVia: 'unibox' | 'meli_website' | null = isThreadAnsweredOrClosed
        ? (lastMsgPayload.answeredVia || lastSellerReplyInfo?.answeredVia || existingConv?.answeredVia || 'meli_website')
        : null;
    const effectiveAnsweredByName: string | null = isThreadAnsweredOrClosed
        ? (lastMsgPayload.agentName || lastSellerReplyInfo?.answeredByName || existingConv?.answeredByName || 'MercadoLibre Web')
        : null;

    const convUpdate: Record<string, any> = {
        id: conversationId,
        channel: 'mercadolibre',
        channelConversationId: targetPackId,
        customerName: resolvedCustomerName,
        customerHandle: buyerId || existingConv?.customerHandle || targetPackId,
        meliTopic: 'messages',
        meliPackId: targetPackId,
        meliBuyerId: buyerId || existingConv?.meliBuyerId || '',
        meliConversationStatus: packConversationStatus || existingConv?.meliConversationStatus || 'active',
        priority: existingConv?.priority || 'normal',
        tags: admin.firestore.FieldValue.arrayUnion('Post-Venta'),
        status: isThreadAnsweredOrClosed ? 'resolved' : 'open',
        unreadCount: isThreadAnsweredOrClosed ? 0 : ((existingConv?.unreadCount ?? 0) > 0 ? existingConv!.unreadCount : 1),
        meliAnswered: isThreadAnsweredOrClosed,
        answeredVia: effectiveAnsweredVia,
        answeredByName: effectiveAnsweredByName,
        answeredAt: isThreadAnsweredOrClosed
            ? (lastSellerReplyInfo?.timestamp || lastMsgPayload.timestamp)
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

    if (!existingConv?.createdAt && firstMsgTimestamp) {
        convUpdate.createdAt = firstMsgTimestamp;
    }
    if (isThreadAnsweredOrClosed && !existingConv?.resolvedAt) {
        convUpdate.resolvedAt = lastSellerReplyInfo?.timestamp || lastMsgPayload.timestamp;
    }

    await convRef.set(convUpdate, { merge: true });
    return syncedMessages;
}

export const syncMeliToInbox = functions
    .runWith({ timeoutSeconds: 60 })
    .firestore
    .document('meli_communications/{docId}')
    .onWrite(async (change) => {
        if (!change.after.exists) return; // Ignore deletes

        const commData = change.after.data()!;
        const sellerUserId = await getMeliSellerUserId();
        const synced = await syncMeliCommRecord(commData, sellerUserId);
        if (synced > 0) {
            console.log(`[syncMeliToInbox] Synced ${commData.topic} (${synced} msgs) into Universal Inbox`);
        }
    });

// ── MercadoLibre Backfill, Bulk Live Answer Sync & Single-Conversation Check ─
export const backfillMeliToInbox = functions
    .runWith({ timeoutSeconds: 540, memory: '1GB' })
    .https.onRequest(async (req, res) => {
        res.set('Access-Control-Allow-Origin', '*');
        res.set('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
        res.set('Access-Control-Allow-Headers', 'Content-Type, Authorization');
        if (req.method === 'OPTIONS') {
            res.status(204).send('');
            return;
        }

        try {
            const sellerUserId = await getMeliSellerUserId();
            const accessToken = await getValidMeliToken().catch(() => '');
            const singleConvId = String(req.body?.conversationId || req.query?.conversationId || '').trim();
            const isQuickSync = Boolean(req.body?.quickSync || req.query?.quickSync);

            // ── FAST PATH: Verify a single MercadoLibre conversation live ────
            if (singleConvId && accessToken) {
                const convSnap = await db.collection('customer_conversations').doc(singleConvId).get();
                if (!convSnap.exists) {
                    res.status(200).json({ ok: false, error: 'Conversation not found' });
                    return;
                }
                const convData = convSnap.data()!;
                let synced = 0;

                if (convData.meliTopic === 'questions' || singleConvId.startsWith('meli_q_')) {
                    const qId = convData.lastQuestionId;
                    if (qId) {
                        const qRes = await fetch(`https://api.mercadolibre.com/questions/${qId}?api_version=4`, {
                            headers: { Authorization: `Bearer ${accessToken}` },
                        });
                        if (qRes.ok) {
                            const freshQ = await qRes.json() as any;
                            if (freshQ && freshQ.id) {
                                synced += await syncMeliCommRecord(
                                    { topic: 'questions', itemId: freshQ.item_id, senderId: freshQ.from?.id, data: freshQ },
                                    sellerUserId
                                );
                            }
                        }
                    }
                } else {
                    const packId = convData.meliPackId || convData.channelConversationId || singleConvId.replace(/^meli_msg_/, '');
                    if (packId && sellerUserId) {
                        const packUrl = `https://api.mercadolibre.com/messages/packs/${packId}/sellers/${sellerUserId}?tag=post_sale&mark_as_read=false`;
                        const pRes = await fetch(packUrl, {
                            headers: { Authorization: `Bearer ${accessToken}` },
                        });
                        if (pRes.ok) {
                            const packData = await pRes.json() as any;
                            if (Array.isArray(packData?.messages) && packData.messages.length > 0) {
                                synced += await syncMeliCommRecord(
                                    { topic: 'messages', orderId: packId, data: packData },
                                    sellerUserId
                                );
                            }
                        }
                    }
                }

                const updatedSnap = await db.collection('customer_conversations').doc(singleConvId).get();
                res.status(200).json({
                    ok: true,
                    syncedMessages: synced,
                    conversation: updatedSnap.exists ? { id: updatedSnap.id, ...updatedSnap.data() } : null,
                });
                return;
            }

            // ── FULL SYNC PATH ───────────────────────────────────────────────
            let count = 0;
            let refreshedFromApi = 0;

            // 1. Fetch unread post-sale packs from MercadoLibre
            const unreadPackIds = new Set<string>();
            if (accessToken) {
                try {
                    const unreadRes = await fetch('https://api.mercadolibre.com/messages/unread?role=seller&tag=post_sale', {
                        headers: { Authorization: `Bearer ${accessToken}` },
                    });
                    if (unreadRes.ok) {
                        const unreadJson = await unreadRes.json() as any;
                        for (const item of unreadJson?.results || []) {
                            const resPath = String(item?.resource || '');
                            const m = resPath.match(/\/packs\/(\d+)/);
                            if (m?.[1]) unreadPackIds.add(m[1]);
                        }
                    }
                } catch (e) {
                    console.warn('[backfillMeliToInbox] Failed to fetch unread packs:', e);
                }
            }

            // 2. Bulk-fetch all seller questions from MercadoLibre Search API (up to 450 questions in 9 requests)
            const freshQuestionsMap = new Map<string, any>();
            if (accessToken) {
                try {
                    const firstRes = await fetch(
                        'https://api.mercadolibre.com/my/received_questions/search?api_version=4&sort_fields=date_created&sort_types=DESC&limit=50&offset=0',
                        { headers: { Authorization: `Bearer ${accessToken}` } }
                    );
                    if (firstRes.ok) {
                        const firstJson = await firstRes.json() as any;
                        const maxTotal = isQuickSync ? 50 : 450;
                        const total: number = Math.min(Number(firstJson?.total || 0), maxTotal);
                        for (const q of firstJson?.questions || []) {
                            if (q?.id) freshQuestionsMap.set(String(q.id), q);
                        }
                        const offsets: number[] = [];
                        for (let off = 50; off < total; off += 50) offsets.push(off);

                        await Promise.all(offsets.map(async (off) => {
                            try {
                                const r = await fetch(
                                    `https://api.mercadolibre.com/my/received_questions/search?api_version=4&sort_fields=date_created&sort_types=DESC&limit=50&offset=${off}`,
                                    { headers: { Authorization: `Bearer ${accessToken}` } }
                                );
                                if (r.ok) {
                                    const j = await r.json() as any;
                                    for (const q of j?.questions || []) {
                                        if (q?.id) freshQuestionsMap.set(String(q.id), q);
                                    }
                                }
                            } catch { /* ignore page error */ }
                        }));
                        refreshedFromApi += freshQuestionsMap.size;
                    }
                } catch (e) {
                    console.warn('[backfillMeliToInbox] Bulk questions search failed:', e);
                }
            }

            // 3. Read meli_communications and sort chronologically so newer questions/messages win
            const syncedQuestionIds = new Set<string>();
            const packIdsToFetch = new Set<string>(unreadPackIds);
            const fallbackMessageDocs: any[] = [];

            if (!isQuickSync) {
                const snapshot = await db.collection('meli_communications').get();
                const commDocs = [...snapshot.docs].sort((a, b) => {
                    const dA = a.data();
                    const dB = b.data();
                    const tA = new Date(dA.data?.date_created || dA.data?.message_date?.created || dA.createdAt?.toDate?.() || 0).getTime() || 0;
                    const tB = new Date(dB.data?.date_created || dB.data?.message_date?.created || dB.createdAt?.toDate?.() || 0).getTime() || 0;
                    return tA - tB;
                });

                for (const docSnap of commDocs) {
                    const commData = docSnap.data();
                    const topic = commData.topic;
                    let rawData = commData.data;
                    if (!rawData) continue;

                    if (topic === 'questions') {
                        const qId = String(rawData.id || '');
                        if (qId && freshQuestionsMap.has(qId)) {
                            rawData = freshQuestionsMap.get(qId);
                            commData.data = rawData;
                            syncedQuestionIds.add(qId);
                        } else if (qId && accessToken && !rawData.answer?.text) {
                            try {
                                const qRes = await fetch(`https://api.mercadolibre.com/questions/${qId}?api_version=4`, {
                                    headers: { Authorization: `Bearer ${accessToken}` },
                                });
                                if (qRes.ok) {
                                    const freshQ = await qRes.json() as any;
                                    if (freshQ && freshQ.id) {
                                        rawData = freshQ;
                                        commData.data = freshQ;
                                        refreshedFromApi++;
                                    }
                                }
                            } catch { /* ignore */ }
                        }
                        if (qId) syncedQuestionIds.add(qId);
                        count += await syncMeliCommRecord(commData, sellerUserId, unreadPackIds);
                    } else if (topic === 'messages') {
                        const resources: any[] = Array.isArray(rawData.message_resources) ? rawData.message_resources : [];
                        const packFromRes = resources.find((r: any) => r.name === 'packs' || r.name === 'orders')?.id;
                        const packId = rawData.message_attachments?.pack_id
                            || rawData.message_attachments?.order_id
                            || packFromRes
                            || rawData.pack_id
                            || rawData.resource_id
                            || commData.orderId;

                        if (packId && accessToken && sellerUserId) {
                            packIdsToFetch.add(String(packId));
                        } else {
                            fallbackMessageDocs.push(commData);
                        }
                    }
                }
            }

            // 4. Sync any questions from freshQuestionsMap that were not in meli_communications
            const unsyncedFreshQuestions = [...freshQuestionsMap.values()]
                .filter(q => q?.id && !syncedQuestionIds.has(String(q.id)))
                .sort((a, b) => (new Date(a.date_created || 0).getTime() || 0) - (new Date(b.date_created || 0).getTime() || 0));

            const Q_BATCH = 10;
            for (let i = 0; i < unsyncedFreshQuestions.length; i += Q_BATCH) {
                const chunk = unsyncedFreshQuestions.slice(i, i + Q_BATCH);
                const counts = await Promise.all(chunk.map(freshQ =>
                    syncMeliCommRecord(
                        { topic: 'questions', itemId: freshQ.item_id, senderId: freshQ.from?.id, data: freshQ },
                        sellerUserId,
                        unreadPackIds
                    )
                ));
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
                            const packData = await pRes.json() as any;
                            if (Array.isArray(packData?.messages) && packData.messages.length > 0) {
                                count += await syncMeliCommRecord(
                                    { topic: 'messages', orderId: packId, data: packData },
                                    sellerUserId,
                                    unreadPackIds
                                );
                                refreshedFromApi++;
                                return;
                            }
                        }
                    } catch { /* fallback below */ }
                }));
            }

            // Sync any fallback message docs where pack API was unavailable
            for (const commData of fallbackMessageDocs) {
                count += await syncMeliCommRecord(commData, sellerUserId, unreadPackIds);
            }

            // 6. Final reconciliation pass on any MeLi conversations in customer_conversations still marked 'open'
            const openMeliSnap = await db.collection('customer_conversations')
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
                        qId = inDoc?.data()?.platformMessageId || inDoc?.id;
                    }
                    if (qId) {
                        let freshQ = freshQuestionsMap.get(String(qId));
                        if (!freshQ && accessToken) {
                            try {
                                const r = await fetch(`https://api.mercadolibre.com/questions/${qId}?api_version=4`, {
                                    headers: { Authorization: `Bearer ${accessToken}` },
                                });
                                if (r.ok) freshQ = await r.json();
                            } catch { /* ignore */ }
                        }
                        if (freshQ && freshQ.id) {
                            await syncMeliCommRecord(
                                { topic: 'questions', itemId: freshQ.item_id, senderId: freshQ.from?.id, data: freshQ },
                                sellerUserId,
                                unreadPackIds
                            );
                            reconciledOpen++;
                        }
                    }
                } else {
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
        } catch (error: any) {
            console.error('[backfillMeliToInbox] Error:', error);
            res.status(500).json({ ok: false, error: error.message });
        }
    });
