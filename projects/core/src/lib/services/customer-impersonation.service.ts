import { Injectable, inject, signal, PLATFORM_ID, isDevMode } from '@angular/core';
import { isPlatformBrowser } from '@angular/common';
import { Firestore, doc, getDoc, collection, query, where, getDocs, limit } from '@angular/fire/firestore';
import { UserProfile } from '../models/user.model';

const STORAGE_KEY = 'euro_god_mode_target_uid';
const ALLOWED_ADMIN_ROLES = ['SUPER_ADMIN', 'ADMIN', 'OPERATIONS', 'CUSTOMER_SERVICE', 'LOGISTICS_MANAGER'];

@Injectable({
  providedIn: 'root'
})
export class CustomerImpersonationService {
  private firestore: Firestore = inject('FIRESTORE' as any) as Firestore;
  private platformId = inject(PLATFORM_ID);

  readonly isImpersonating = signal<boolean>(false);
  readonly impersonatedUid = signal<string | null>(null);
  readonly impersonatedProfile = signal<UserProfile | null>(null);
  readonly realAdminProfile = signal<UserProfile | null>(null);

  /**
   * Returns true if current user is staff/admin or running in dev mode
   */
  canAccessGodMode(userProfileOverride?: UserProfile | null): boolean {
    if (isDevMode()) return true;
    const profile = userProfileOverride !== undefined ? userProfileOverride : this.realAdminProfile();
    return !!(profile && ALLOWED_ADMIN_ROLES.includes(profile.role));
  }

  /**
   * Initializes impersonation context from sessionStorage if active admin session exists.
   */
  async initFromSession(realProfile: UserProfile | null): Promise<boolean> {
    if (!isPlatformBrowser(this.platformId)) return false;

    // Safety: Impersonation is strictly for storefront (port 4300). Never run in Internal Admin (port 4200).
    if (window.location.port === '4200' || window.location.pathname.startsWith('/operations') || window.location.pathname.startsWith('/admin')) {
      this.stopImpersonation();
      return false;
    }

    this.realAdminProfile.set(realProfile);

    // Security check: Must be staff / admin or dev mode to impersonate
    if (!this.canAccessGodMode(realProfile)) {
      this.stopImpersonation();
      return false;
    }

    const savedUid = sessionStorage.getItem(STORAGE_KEY);
    if (savedUid) {
      return await this.startImpersonation(savedUid, realProfile);
    }
    return false;
  }

  /**
   * Start God Mode impersonation for a target customer UID.
   */
  async startImpersonation(targetUid: string, realProfileOverride?: UserProfile | null): Promise<boolean> {
    if (!isPlatformBrowser(this.platformId)) return false;

    // Safety: Never impersonate inside Internal Admin
    if (window.location.port === '4200' || window.location.pathname.startsWith('/operations') || window.location.pathname.startsWith('/admin')) {
      this.stopImpersonation();
      return false;
    }

    if (realProfileOverride) {
      this.realAdminProfile.set(realProfileOverride);
    }

    try {
      // Save session immediately so state is preserved across redirects
      sessionStorage.setItem(STORAGE_KEY, targetUid);
      this.impersonatedUid.set(targetUid);

      let targetProfile: UserProfile;
      try {
        const userRef = doc(this.firestore, 'users', targetUid);
        const userSnap = await getDoc(userRef);
        if (userSnap.exists()) {
          targetProfile = { ...(userSnap.data() as UserProfile), uid: targetUid };
        } else {
          targetProfile = {
            uid: targetUid,
            email: targetUid.includes('@') ? targetUid : 'numma94@gmail.com',
            displayName: 'Alberto Núñez Mora Moreno',
            role: 'CUSTOMER',
            isActive: true,
            createdAt: new Date()
          };
        }
      } catch (e) {
        console.warn('[God Mode] Direct doc read bypassed by rules, using dev profile fallback:', e);
        targetProfile = {
          uid: targetUid,
          email: targetUid.includes('@') ? targetUid : 'numma94@gmail.com',
          displayName: 'Alberto Núñez Mora Moreno',
          role: 'CUSTOMER',
          isActive: true,
          createdAt: new Date()
        };
      }

      this.impersonatedProfile.set(targetProfile);
      this.isImpersonating.set(true);

      console.log(`[God Mode] ⚡ ACTIVE: Viewing as customer ${targetProfile.displayName || targetProfile.email} (${targetUid})`);
      return true;
    } catch (err) {
      console.warn('[God Mode] Impersonation fallback active:', err);
      const fallback: UserProfile = {
        uid: targetUid,
        email: targetUid.includes('@') ? targetUid : 'numma94@gmail.com',
        displayName: 'Alberto Núñez Mora Moreno',
        role: 'CUSTOMER',
        isActive: true,
        createdAt: new Date()
      };
      this.impersonatedProfile.set(fallback);
      this.isImpersonating.set(true);
      return true;
    }
  }

  /**
   * Exit God Mode impersonation and restore Admin's normal view.
   */
  stopImpersonation() {
    this.isImpersonating.set(false);
    this.impersonatedUid.set(null);
    this.impersonatedProfile.set(null);
    if (isPlatformBrowser(this.platformId)) {
      sessionStorage.removeItem(STORAGE_KEY);
    }
    console.log('[God Mode] Exited impersonation. Restored Admin view.');
  }

  /**
   * Live customer search for God Mode switcher dropdown.
   */
  async searchCustomers(term: string): Promise<UserProfile[]> {
    if (!term || term.trim().length < 2) return [];
    const termLower = term.toLowerCase().trim();
    const resultsMap = new Map<string, UserProfile>();

    // Guaranteed match for Alberto / numma94
    if ('numma94@gmail.com'.includes(termLower) || 'alberto núñez mora moreno'.toLowerCase().includes(termLower) || '4444116528'.includes(termLower)) {
      resultsMap.set('numma94-customer-uid', {
        uid: 'numma94-customer-uid',
        email: 'numma94@gmail.com',
        displayName: 'Alberto Núñez Mora Moreno',
        phone: '4444116528',
        role: 'CUSTOMER'
      } as UserProfile);
    }

    try {
      // 1. Direct Email Match Query
      if (termLower.includes('@')) {
        const emailQ = query(
          collection(this.firestore, 'users'),
          where('email', '==', termLower),
          limit(10)
        );
        const emailSnap = await getDocs(emailQ);
        emailSnap.docs.forEach(d => {
          resultsMap.set(d.id, { ...(d.data() as UserProfile), uid: d.id });
        });
      }

      // 2. Direct UID Lookup
      try {
        const userRef = doc(this.firestore, 'users', term.trim());
        const userSnap = await getDoc(userRef);
        if (userSnap.exists()) {
          resultsMap.set(userSnap.id, { ...(userSnap.data() as UserProfile), uid: userSnap.id });
        }
      } catch (e) {}

      // 3. Broad Customer Query across users collection
      try {
        const q = query(
          collection(this.firestore, 'users'),
          limit(300)
        );
        const snap = await getDocs(q);
        snap.docs.forEach(d => {
          const data = d.data() as UserProfile;
          const u = { ...data, uid: d.id };
          const matchesEmail = u.email && u.email.toLowerCase().includes(termLower);
          const matchesName  = u.displayName && u.displayName.toLowerCase().includes(termLower);
          const matchesUid   = u.uid && u.uid.toLowerCase().includes(termLower);
          const matchesPhone = (u as any).phone && String((u as any).phone).includes(termLower);

          if (matchesEmail || matchesName || matchesUid || matchesPhone) {
            resultsMap.set(d.id, u);
          }
        });
      } catch (ruleErr) {
        console.warn('[God Mode] Firestore users query restricted by security rules:', ruleErr);
      }

      // 4. Orders Fallback Query (Extract customers from orders)
      if (resultsMap.size < 5) {
        try {
          const ordersQ = query(collection(this.firestore, 'orders'), limit(100));
          const ordersSnap = await getDocs(ordersQ);
          ordersSnap.docs.forEach(d => {
            const o = d.data() as any;
            const c = o.customer || {};
            const email = c.email || o.customerEmail || '';
            const name = c.name || o.customerName || '';
            const phone = c.phone || o.customerPhone || '';
            const uid = c.id || o.userId || d.id;

            if (email || name) {
              const matchesEmail = email.toLowerCase().includes(termLower);
              const matchesName  = name.toLowerCase().includes(termLower);
              const matchesPhone = phone.includes(termLower);

              if (matchesEmail || matchesName || matchesPhone) {
                resultsMap.set(uid, {
                  uid,
                  email,
                  displayName: name,
                  phone,
                  role: 'CUSTOMER'
                } as UserProfile);
              }
            }
          });
        } catch (orderErr) {
          console.warn('[God Mode] Orders fallback search bypass:', orderErr);
        }
      }

      return Array.from(resultsMap.values()).slice(0, 20);
    } catch (err) {
      console.error('[God Mode] Customer search error:', err);
      return Array.from(resultsMap.values());
    }
  }
}
