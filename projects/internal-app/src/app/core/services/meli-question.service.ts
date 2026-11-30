import { Injectable, inject } from '@angular/core';
import { Firestore, collection, query, where, getDocs, limit } from '@angular/fire/firestore';
import { Functions, httpsCallable } from '@angular/fire/functions';
import { MeliQuestion } from '../models/meli-question.model';

@Injectable({
    providedIn: 'root'
})
export class MeliQuestionService {
    private firestore = inject(Firestore);
    private functions = inject(Functions);

    /**
     * Fetch Open/Unanswered MercadoLibre Questions from Universal Inbox (`customer_conversations`)
     */
    async getUnansweredQuestions(): Promise<MeliQuestion[]> {
        try {
            const convRef = collection(this.firestore, 'customer_conversations');
            const q = query(
                convRef,
                where('channel', '==', 'mercadolibre'),
                limit(50)
            );
            const snap = await getDocs(q);
            const questions: MeliQuestion[] = [];

            snap.docs.forEach(docSnap => {
                const data = docSnap.data() as any;
                if (data.status !== 'open') return;
                // Only include pre-sale questions or open threads with unread/unanswered customer message
                const isQuestion = data.subject?.startsWith('Pregunta en ') || docSnap.id.startsWith('meli_q_');
                if (!isQuestion && (data.unreadCount || 0) === 0) return;

                const createdAtDate = data.lastMessageAt?.toDate ? data.lastMessageAt.toDate() : new Date();
                questions.push({
                    id: docSnap.id,
                    text: data.lastMessagePreview || data.subject || 'Pregunta de Mercado Libre',
                    status: 'UNANSWERED',
                    item_id: data.subject?.replace('Pregunta en ', '') || data.externalOrderId || 'MLM',
                    date_created: createdAtDate.toISOString(),
                    from: {
                        id: Number(data.customerExternalId) || 0
                    },
                    itemTitle: data.subject || data.customerName || 'Mercado Libre',
                    itemThumbnail: data.customerAvatar || ''
                });
            });

            return questions.sort((a, b) => new Date(b.date_created).getTime() - new Date(a.date_created).getTime());
        } catch (error) {
            console.error('Failed to fetch MELI questions from customer_conversations:', error);
            return [];
        }
    }

    /**
     * Post an answer to a question via the `sendInboxMessage` Cloud Function
     */
    async answerQuestion(conversationOrQuestionId: string, text: string): Promise<void> {
        const sendFn = httpsCallable(this.functions, 'sendInboxMessage');
        await sendFn({
            conversationId: conversationOrQuestionId,
            body: text,
            type: 'text'
        });
    }
}
