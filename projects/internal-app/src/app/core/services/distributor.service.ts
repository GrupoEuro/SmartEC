import { Injectable, inject } from '@angular/core';
import { Firestore, collection, getDocs, doc, updateDoc } from '@angular/fire/firestore';
import { Observable, from } from 'rxjs';
import { map } from 'rxjs/operators';
import { DistributorSubmission } from '../models/distributor.model';

@Injectable({
    providedIn: 'root'
})
export class DistributorService {
    private firestore = inject(Firestore);

    getDistributors(): Observable<DistributorSubmission[]> {
        const distributorsCol = collection(this.firestore, 'distributors');

        return from(getDocs(distributorsCol)).pipe(
            map(snapshot => {
                const distributors: DistributorSubmission[] = [];
                snapshot.forEach(docSnap => {
                    const data = docSnap.data();
                    distributors.push({
                        id: docSnap.id,
                        name: data['name'] || '',
                        business: data['business'] || '',
                        email: data['email'] || '',
                        phone: data['phone'] || '',
                        state: data['state'] || '',
                        volume: data['volume'] || '',
                        comments: data['comments'] || '',
                        createdAt: data['createdAt']?.toDate() || new Date(),
                        status: data['status'] || 'new',
                        notes: data['notes'] || '',
                        contactedBy: data['contactedBy'] || '',
                        contactedAt: data['contactedAt']?.toDate(),
                        acknowledged: !!data['acknowledged'] || data['status'] === 'contacted' || data['status'] === 'converted',
                        acknowledgedBy: data['acknowledgedBy'] || data['contactedBy'] || '',
                        acknowledgedAt: data['acknowledgedAt']?.toDate() || data['contactedAt']?.toDate()
                    });
                });
                // Sort by date descending in JavaScript instead of Firestore query
                distributors.sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
                console.log('Loaded distributors:', distributors);
                return distributors;
            })
        );
    }

    async acknowledgeLead(id: string, userEmail: string) {
        const docRef = doc(this.firestore, 'distributors', id);
        const updateData: any = {
            acknowledged: true,
            acknowledgedBy: userEmail,
            acknowledgedAt: new Date(),
            status: 'contacted',
            contactedBy: userEmail,
            contactedAt: new Date()
        };
        await updateDoc(docRef, updateData);
    }

    async updateStatus(id: string, status: string, notes?: string, contactedBy?: string) {
        const docRef = doc(this.firestore, 'distributors', id);
        const updateData: any = {
            status,
            contactedAt: new Date()
        };

        if (status === 'contacted' || status === 'converted') {
            updateData.acknowledged = true;
            if (contactedBy) updateData.acknowledgedBy = contactedBy;
            updateData.acknowledgedAt = new Date();
        }

        if (notes) updateData.notes = notes;
        if (contactedBy) updateData.contactedBy = contactedBy;

        await updateDoc(docRef, updateData);
    }
}
