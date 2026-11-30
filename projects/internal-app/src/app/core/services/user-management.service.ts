import { Injectable, inject } from '@angular/core';
import { Firestore, collection, doc, updateDoc, addDoc, deleteDoc, getDocs, getDoc, query, where, orderBy, setDoc } from '@angular/fire/firestore';
import { Storage, ref, uploadBytes, getDownloadURL } from '@angular/fire/storage';
import { Functions, httpsCallable } from '@angular/fire/functions';
import { Observable, from, BehaviorSubject, throwError } from 'rxjs';
import { map, shareReplay, catchError } from 'rxjs/operators';
import { UserProfile, UserRole, CustomerNote, TaxInfo } from '../models/user.model';

@Injectable({
    providedIn: 'root'
})
export class UserManagementService {
    private firestore = inject(Firestore);
    private functions = inject(Functions);
    private usersCollection = collection(this.firestore, 'users');
    private customersCollection = collection(this.firestore, 'customers');

    private customersCache$ = new BehaviorSubject<UserProfile[] | null>(null);

    getCustomers(forceRefresh = false): Observable<UserProfile[]> {
        // Return cached data if available and not forcing refresh
        if (this.customersCache$.value && !forceRefresh) {
            return this.customersCache$.asObservable().pipe(
                map(users => users || [])
            );
        }

        // Fetch from both 'customers' collection and 'users' collection with CUSTOMER role
        return from(Promise.all([
            getDocs(this.customersCollection),
            getDocs(query(this.usersCollection, where('role', '==', 'CUSTOMER')))
        ])).pipe(
            map(([custSnap, userSnap]) => {
                const customerMap = new Map<string, UserProfile>();
                custSnap.forEach(doc => customerMap.set(doc.id, this.mapUser(doc.id, doc.data())));
                userSnap.forEach(doc => {
                    if (!customerMap.has(doc.id)) {
                        customerMap.set(doc.id, this.mapUser(doc.id, doc.data()));
                    }
                });
                const customers = Array.from(customerMap.values());
                this.customersCache$.next(customers); // Update cache
                return customers;
            }),
            shareReplay(1)
        );
    }

    searchCustomers(term: string): Observable<UserProfile[]> {
        const searchTerm = term.toLowerCase();
        // Client-side filtering for now as Firestore doesn't support substring search easily
        // and 'displayName' case sensitivity varies.
        // For MVP with < 1000 users this is fine.
        return from(getDocs(this.customersCollection)).pipe(
            map(snapshot => {
                const customers: UserProfile[] = [];
                snapshot.forEach(doc => {
                    const data = doc.data();
                    const name = (data['displayName'] || '').toLowerCase();
                    const email = (data['email'] || '').toLowerCase();

                    if (name.includes(searchTerm) || email.includes(searchTerm)) {
                        customers.push(this.mapUser(doc.id, data));
                    }
                });
                return customers.slice(0, 10); // Limit results
            })
        );
    }

    getCustomerById(uid: string): Observable<UserProfile | undefined> {
        const docRef = doc(this.firestore, 'customers', uid);
        return from(getDocs(query(this.customersCollection, where('uid', '==', uid)))).pipe( // Optimally getDoc, but sticking to pattern
            map(snapshot => {
                if (snapshot.empty) return undefined;
                return this.mapUser(snapshot.docs[0].id, snapshot.docs[0].data());
            })
        );
        // Better implementation using getDoc for ID check
        /*
        return from(getDoc(docRef)).pipe(
           map(snap => snap.exists() ? this.mapUser(snap.id, snap.data()) : undefined)
        );
        */
    }

    // Helper for direct ID fetch if needed
    fetchCustomer(uid: string): Observable<UserProfile | undefined> {
        const ref = doc(this.firestore, 'customers', uid);
        // usage of getDoc needs import
        return from(getDocs(this.customersCollection)).pipe(
            map(snap => {
                const found = snap.docs.find(d => d.id === uid);
                return found ? this.mapUser(found.id, found.data()) : undefined;
            })
        );
    }

    // Alias for consistency
    getUserById(uid: string): Observable<UserProfile | undefined> {
        return this.getCustomerById(uid);
    }

    async createCustomer(data: {
        displayName: string;
        email: string;
        phone?: string;
        company?: string;
        rfc?: string;
        zipCode?: string;
    }): Promise<UserProfile> {
        const newDocRef = doc(this.customersCollection);
        const uid = newDocRef.id;

        const customerDoc: Record<string, any> = {
            uid,
            displayName: data.displayName,
            email: data.email || '',
            phone: data.phone || '',
            company: data.company || '',
            role: 'CUSTOMER',
            isActive: true,
            createdAt: new Date(),
            stats: { totalOrders: 0, totalSpend: 0 },
            taxInfo: {
                rfc: data.rfc || '',
                razonSocial: data.company || data.displayName,
                zipCode: data.zipCode || ''
            }
        };

        await setDoc(newDocRef, customerDoc);

        const mappedCustomer = this.mapUser(uid, customerDoc);
        this.customersCache$.next(null);
        return mappedCustomer;
    }


    getStaff(): Observable<UserProfile[]> {
        return from(getDocs(this.usersCollection)).pipe(
            map(snapshot => {
                const staff: UserProfile[] = [];
                snapshot.forEach(doc => {
                    const data = doc.data();
                    const role = (data['role'] || '').toUpperCase();
                    const allowedPortals = data['allowedPortals'];
                    // Include any user with staff role OR configured portal permissions
                    if (
                        ['SUPER_ADMIN', 'ADMIN', 'EDITOR', 'MANAGER', 'OPERATIONS'].includes(role) ||
                        (Array.isArray(allowedPortals) && allowedPortals.length > 0) ||
                        role !== 'CUSTOMER'
                    ) {
                        staff.push(this.mapUser(doc.id, data));
                    }
                });
                return staff;
            })
        );
    }

    private mapUser(uid: string, data: any): UserProfile {
        const createdAt = data['createdAt']?.toDate ? data['createdAt'].toDate() : (data['createdAt'] ? new Date(data['createdAt']) : undefined);
        const lastLogin = data['lastLogin']?.toDate ? data['lastLogin'].toDate() : (data['lastLogin'] ? new Date(data['lastLogin']) : undefined);

        return {
            uid,
            email: data['email'] || '',
            displayName: data['displayName'] || '',
            photoURL: data['photoURL'] || '',
            role: data['role'] || 'CUSTOMER',
            isActive: data['isActive'] !== undefined ? data['isActive'] : true,
            allowedPortals: Array.isArray(data['allowedPortals']) ? data['allowedPortals'] : undefined,
            createdAt: createdAt,
            lastLogin: lastLogin,
            phone: data['phone'],
            stats: data['stats'],
            shippingAddress: data['shippingAddress']
        };
    }

    // ── CRM Features ────────────────────────────────────────────────────────
    
    getCustomerNotes(uid: string): Observable<CustomerNote[]> {
        const notesRef = collection(this.firestore, `customers/${uid}/notes`);
        const q = query(notesRef, orderBy('createdAt', 'desc'));
        return from(getDocs(q)).pipe(
            map(snapshot => {
                return snapshot.docs.map(doc => {
                    const data = doc.data();
                    return {
                        id: doc.id,
                        text: data['text'],
                        authorId: data['authorId'],
                        authorName: data['authorName'],
                        createdAt: data['createdAt']?.toDate ? data['createdAt'].toDate() : new Date()
                    } as CustomerNote;
                });
            }),
            catchError(err => {
                console.error("[UserManagementService] getCustomerNotes fatal error:", err);
                return throwError(() => err);
            })
        );
    }

    addCustomerNote(uid: string, text: string, authorId: string, authorName: string): Observable<string> {
        const notesRef = collection(this.firestore, `customers/${uid}/notes`);
        const newNote = {
            text,
            authorId,
            authorName,
            createdAt: new Date()
        };
        return from(addDoc(notesRef, newNote)).pipe(
            map(docRef => docRef.id)
        );
    }

    // Keep original getUsers for admin/staff management
    getUsers(): Observable<UserProfile[]> {
        return from(getDocs(this.usersCollection)).pipe(
            map(snapshot => {
                const users: UserProfile[] = [];
                snapshot.forEach(doc => {
                    users.push(this.mapUser(doc.id, doc.data()));
                });
                return users;
            })
        );
    }

    /**
     * Get users by specific roles (for notifications, approvals, etc.)
     */
    async getUsersByRole(roles: UserRole[]): Promise<UserProfile[]> {
        const snapshot = await getDocs(this.usersCollection);
        const users: UserProfile[] = [];

        snapshot.forEach(doc => {
            const data = doc.data();
            const userRole = data['role'] as UserRole;
            if (roles.includes(userRole)) {
                users.push(this.mapUser(doc.id, data));
            }
        });

        return users;
    }


    inviteUser(email: string, role: UserRole, allowedPortals?: string[]): Observable<string> {
        const rawEmail = email.trim().toLowerCase();
        const cleanEmail = rawEmail.normalize("NFD").replace(/[\u0300-\u036f]/g, "");

        return from(
            (async () => {
                let snap = await getDocs(query(this.usersCollection, where('email', '==', cleanEmail)));
                if (snap.empty && rawEmail !== cleanEmail) {
                    snap = await getDocs(query(this.usersCollection, where('email', '==', rawEmail)));
                }

                if (!snap.empty) {
                    const existingDoc = snap.docs[0];
                    const existingRef = doc(this.firestore, 'users', existingDoc.id);
                    await updateDoc(existingRef, {
                        role: role,
                        isActive: true,
                        allowedPortals: allowedPortals && allowedPortals.length ? allowedPortals : undefined,
                        updatedAt: new Date()
                    });
                    return existingDoc.id;
                } else {
                    const newUser: Partial<UserProfile> = {
                        email: cleanEmail,
                        role: role,
                        isActive: true,
                        allowedPortals: allowedPortals && allowedPortals.length ? allowedPortals : undefined,
                        createdAt: new Date(),
                    };
                    const docRef = await addDoc(this.usersCollection, newUser);
                    return docRef.id;
                }
            })()
        );
    }

    updateUserRole(uid: string, role: UserRole): Observable<void> {
        return from(
            (async () => {
                const userRef = doc(this.firestore, 'users', uid);
                const snap = await getDoc(userRef);
                if (snap.exists()) {
                    await updateDoc(userRef, { role, updatedAt: new Date() });
                }
            })()
        );
    }

    updateUserPortals(uid: string, allowedPortals: string[]): Observable<void> {
        return from(
            (async () => {
                const userRef = doc(this.firestore, 'users', uid);
                const snap = await getDoc(userRef);
                if (snap.exists()) {
                    await updateDoc(userRef, { allowedPortals, updatedAt: new Date() });
                } else {
                    // Try email lookup fallback
                    const qSnap = await getDocs(query(this.usersCollection, where('email', '==', uid)));
                    if (!qSnap.empty) {
                        await updateDoc(qSnap.docs[0].ref, { allowedPortals, updatedAt: new Date() });
                    }
                }
            })()
        );
    }

    toggleUserStatus(uid: string, isActive: boolean): Observable<void> {
        return from(
            (async () => {
                const userRef = doc(this.firestore, 'users', uid);
                const snap = await getDoc(userRef);
                if (snap.exists()) {
                    await updateDoc(userRef, { isActive, updatedAt: new Date() });
                }
            })()
        );
    }

    updateDisplayName(uid: string, displayName: string): Observable<void> {
        return from(
            (async () => {
                const userRef = doc(this.firestore, 'users', uid);
                const snap = await getDoc(userRef);
                if (snap.exists()) {
                    await updateDoc(userRef, { displayName, updatedAt: new Date() });
                }
            })()
        );
    }

    private storage = inject(Storage);

    updateCustomerTaxInfo(uid: string, taxInfo: TaxInfo): Observable<void> {
        const custRef = doc(this.firestore, 'customers', uid);
        const userRef = doc(this.firestore, 'users', uid);
        const payload = { taxInfo: { ...taxInfo, updatedAt: new Date() } };

        return from(
            Promise.all([
                setDoc(custRef, payload, { merge: true }),
                setDoc(userRef, payload, { merge: true })
            ]).then(() => {})
        );
    }

    async uploadCustomerCsfFile(uid: string, file: File): Promise<string> {
        const storagePath = `customers/${uid}/csf_${Date.now()}_${file.name.replace(/[^a-zA-Z0-9._-]/g, '_')}`;
        const fileRef = ref(this.storage, storagePath);
        const uploadResult = await uploadBytes(fileRef, file);
        const downloadUrl = await getDownloadURL(uploadResult.ref);

        const custRef = doc(this.firestore, 'customers', uid);
        const userRef = doc(this.firestore, 'users', uid);
        const csfData = {
            'taxInfo.csfUrl': downloadUrl,
            'taxInfo.csfFileName': file.name,
            'taxInfo.csfUploadedAt': new Date(),
            'taxInfo.updatedAt': new Date()
        };

        await Promise.all([
            setDoc(custRef, csfData, { merge: true }),
            setDoc(userRef, csfData, { merge: true })
        ]);

        return downloadUrl;
    }

    deleteUser(uid: string) {
        // Be careful with delete, but for invites it's useful
        const userRef = doc(this.firestore, 'users', uid);
        return from(deleteDoc(userRef));
    }

    /**
     * IT Support & Admin direct password assignment for staff and internal users
     */
    async adminSetUserPassword(uid: string, email: string, password: string): Promise<{ success: boolean; message: string; uid?: string; email?: string }> {
        const callable = httpsCallable<{ uid?: string; email?: string; password: string }, { success: boolean; message: string; uid?: string; email?: string }>(this.functions, 'adminSetUserPassword');
        const res = await callable({ uid, email, password });
        return res.data;
    }

    /**
     * 100% reliable self-service password reset dispatch via Resend
     */
    async requestSelfPasswordReset(email: string, portalType: string = 'admin'): Promise<{ success: boolean; message: string }> {
        const callable = httpsCallable<{ email: string; portalType?: string }, { success: boolean; message: string }>(this.functions, 'requestSelfPasswordReset');
        const res = await callable({ email, portalType });
        return res.data;
    }
}
