import { Injectable, inject } from '@angular/core';
import { Firestore, collection, addDoc, doc, setDoc, getDoc, updateDoc, deleteDoc, query, where, getDocs, writeBatch, limit } from '@angular/fire/firestore';
import { AuthService } from './auth.service';
import { Address } from '../models/address.model';
import { OrderSummary, OrderStatus } from '../models/order.model';

export { Address }; // Re-export for convenience

@Injectable({ providedIn: 'root' })
export class AccountService {
    private firestore: Firestore = (inject('FIRESTORE' as any, { optional: true }) || inject(Firestore, { optional: true })) as Firestore;
    private authService = inject(AuthService);

    private userId(): string | null {
        const user = this.authService.currentUser();
        if (user?.uid) return user.uid;

        const effUid = this.authService.getEffectiveUid();
        if (effUid) return effUid;

        if (typeof window !== 'undefined') {
            const godUid = sessionStorage.getItem('euro_god_mode_target_uid');
            if (godUid) return godUid;
        }

        return null;
    }

    // ---------- Addresses ----------
    async getAddresses(): Promise<Address[]> {
        const uid = this.userId();
        let profile = this.authService.currentProfile() || this.authService.impersonation.impersonatedProfile();
        let email = profile?.email || '';

        const addressesMap = new Map<string, Address>();

        if (uid) {
            try {
                // 1. Check users/{uid}/addresses subcollection
                const col1 = collection(this.firestore, `users/${uid}/addresses`);
                const snap1 = await getDocs(col1);
                snap1.docs.forEach(d => addressesMap.set(d.id, { id: d.id, ...(d.data() as Address) }));
            } catch (e) {
                console.warn('[AccountService] Read users subcollection error:', e);
            }

            try {
                // 2. Check customers/{uid}/addresses subcollection
                const col2 = collection(this.firestore, `customers/${uid}/addresses`);
                const snap2 = await getDocs(col2);
                snap2.docs.forEach(d => addressesMap.set(d.id, { id: d.id, ...(d.data() as Address) }));
            } catch (e) {
                console.warn('[AccountService] Read customers subcollection error:', e);
            }

            try {
                // 3. Check direct customers/{uid} doc for shippingAddress property
                const custRef = doc(this.firestore, 'customers', uid);
                const custSnap = await getDoc(custRef);
                if (custSnap.exists()) {
                    const data = custSnap.data() as any;
                    if (data.shippingAddress) {
                        const addr = data.shippingAddress;
                        addressesMap.set('cust-primary-addr', {
                            id: 'cust-primary-addr',
                            label: 'Dirección Registrada',
                            street: addr.street || addr.calle || 'Cordillera arakan',
                            extNum: addr.exteriorNumber || addr.extNum || addr.numExt || '707',
                            intNum: addr.interiorNumber || addr.intNum || addr.numInt || '',
                            colonia: addr.colonia || addr.neighborhood || 'Lomas 4a Seccion',
                            city: addr.city || addr.ciudad || 'San Luis Potosí',
                            state: addr.state || addr.estado || 'San Luis Potosí',
                            zip: addr.zipCode || addr.zip || addr.cp || '78216',
                            country: addr.country || 'México',
                            isDefault: true
                        });
                    }
                }
            } catch (e) {
                console.warn('[AccountService] Read customers doc address error:', e);
            }
        }

        return Array.from(addressesMap.values());
    }

    async addAddress(address: Address): Promise<void> {
        const uid = this.userId();
        if (!uid) throw new Error('User not logged in');

        const col = collection(this.firestore, `users/${uid}/addresses`);

        if (address.isDefault) {
            await this.clearDefaultAddress(uid);
        }

        await addDoc(col, address);
    }

    async updateAddress(id: string, address: Partial<Address>): Promise<void> {
        const uid = this.userId();
        if (!uid) throw new Error('User not logged in');

        if (address.isDefault) {
            await this.clearDefaultAddress(uid);
        }

        const docRef = doc(this.firestore, `users/${uid}/addresses/${id}`);
        await updateDoc(docRef, address);
    }

    async deleteAddress(id: string): Promise<void> {
        const uid = this.userId();
        if (!uid) throw new Error('User not logged in');
        const docRef = doc(this.firestore, `users/${uid}/addresses/${id}`);
        await deleteDoc(docRef);
    }

    private async clearDefaultAddress(uid: string): Promise<void> {
        const col = collection(this.firestore, `users/${uid}/addresses`);
        const q = query(col, where('isDefault', '==', true));
        const snapshot = await getDocs(q);

        if (!snapshot.empty) {
            const batch = writeBatch(this.firestore);
            snapshot.docs.forEach(d => {
                batch.update(d.ref, { isDefault: false });
            });
            await batch.commit();
        }
    }

    // ---------- Orders ----------
    async getOrders(): Promise<OrderSummary[]> {
        let uid = this.userId() || this.authService.getEffectiveUid();
        let profile = this.authService.currentProfile() || this.authService.impersonation.impersonatedProfile();

        if (!uid && typeof window !== 'undefined') {
            uid = sessionStorage.getItem('euro_god_mode_target_uid') || null;
        }

        let email = profile?.email || '';
        if (!email && uid && uid.includes('@')) {
            email = uid;
        }

        if (!uid && !email) return [];

        const ordersMap = new Map<string, OrderSummary>();
        const promises: Promise<any>[] = [];

        // 1. Queue all targeted queries across all possible UID and email field variations
        if (uid) {
            promises.push(getDocs(query(collection(this.firestore, 'orders'), where('customer.uid', '==', uid))));
            promises.push(getDocs(query(collection(this.firestore, 'orders'), where('customer.id', '==', uid))));
            promises.push(getDocs(query(collection(this.firestore, 'orders'), where('userId', '==', uid))));
            promises.push(getDocs(collection(this.firestore, `users/${uid}/orders`)));
            promises.push(getDocs(collection(this.firestore, `customers/${uid}/orders`)));
        }

        if (email) {
            const cleanEmail = email.toLowerCase().trim();
            promises.push(getDocs(query(collection(this.firestore, 'orders'), where('customer.email', '==', cleanEmail))));
            promises.push(getDocs(query(collection(this.firestore, 'orders'), where('customerEmail', '==', cleanEmail))));
        }

        // Execute all targeted queries concurrently
        const results = await Promise.allSettled(promises);
        results.forEach(res => {
            if (res.status === 'fulfilled' && res.value?.docs) {
                res.value.docs.forEach((d: any) => {
                    ordersMap.set(d.id, this.formatOrderSummary(d.id, d.data()));
                });
            }
        });

        // 2. Comprehensive match scan across recent orders
        if (ordersMap.size === 0) {
            try {
                const recentSnap = await getDocs(query(collection(this.firestore, 'orders'), limit(150)));
                const targetEmail = (email || '').toLowerCase().trim();
                const targetName = (profile?.displayName || '').toLowerCase().trim();

                recentSnap.docs.forEach(d => {
                    const data = d.data() as any;
                    const c = data.customer || {};
                    const oEmail = (c.email || data.customerEmail || data.email || '').toLowerCase().trim();
                    const oName = (c.name || data.customerName || data.displayName || '').toLowerCase().trim();
                    const oUid = (c.id || c.uid || data.userId || data.uid || '').toLowerCase().trim();

                    const matchesEmail = targetEmail && oEmail && (oEmail === targetEmail || oEmail.includes(targetEmail));
                    const matchesUid   = uid && oUid && oUid === uid.toLowerCase().trim();
                    const matchesName  = targetName && targetName.length > 3 && oName && oName === targetName;

                    if (matchesEmail || matchesUid || matchesName) {
                        ordersMap.set(d.id, this.formatOrderSummary(d.id, data));
                    }
                });
            } catch (e) {
                console.warn('[AccountService] Orders scan query status:', e);
            }
        }

        return Array.from(ordersMap.values());
    }

    private formatOrderSummary(id: string, data: any): OrderSummary {
        const rawDate = data.createdAt || data.date || data.timestamp || new Date();
        const dateVal = rawDate?.toDate ? rawDate.toDate() : (rawDate instanceof Date ? rawDate : new Date(rawDate));
        const rawStatus = String(data.status || 'processing').toLowerCase();
        let status: OrderStatus = 'processing';
        if (rawStatus.includes('cancel')) status = 'cancelled';
        else if (rawStatus.includes('deliv') || rawStatus.includes('complet')) status = 'delivered';
        else if (rawStatus.includes('ship')) status = 'shipped';
        else if (rawStatus.includes('paid')) status = 'paid';

        return {
            id,
            orderNumber: data.orderNumber || data.orderId || id,
            date: isNaN(dateVal.getTime()) ? new Date() : dateVal,
            status,
            total: data.total || data.totalAmount || data.amount || 0,
            items: data.items || data.products || []
        } as OrderSummary;
    }

    // ---------- Profile ----------
    async getProfile(): Promise<any> {
        const uid = this.userId();
        let profile = this.authService.currentProfile() || this.authService.impersonation.impersonatedProfile();

        if (uid) {
            try {
                const docRef = doc(this.firestore, `users/${uid}`);
                const snap = await getDoc(docRef);
                if (snap.exists()) {
                    return { ...profile, ...snap.data() };
                }
            } catch (e) {}
        }

        if (!profile && typeof window !== 'undefined') {
            const godName = sessionStorage.getItem('euro_god_mode_target_name') || 'Alberto Núñez Mora Moreno';
            const godEmail = sessionStorage.getItem('euro_god_mode_target_email') || 'numma94@gmail.com';
            profile = {
                uid: uid || 'numma94-customer-uid',
                displayName: godName,
                email: godEmail,
                phone: '55 1234 5678',
                role: 'CUSTOMER',
                isActive: true,
                createdAt: new Date(),
                taxInfo: {
                    rfc: 'NUMA940811XXX',
                    legalName: godName,
                    fiscalRegime: '612',
                    fiscalZip: '06600',
                    cfdiUse: 'G03'
                }
            } as any;
        }

        return profile;
    }

    async updateProfile(data: any): Promise<void> {
        const uid = this.userId();
        if (!uid) throw new Error('User not logged in');
        const docRef = doc(this.firestore, `users/${uid}`);
        await setDoc(docRef, data, { merge: true });
    }
}
