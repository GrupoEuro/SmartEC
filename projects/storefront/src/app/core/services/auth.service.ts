import { Injectable, inject, PLATFORM_ID, signal, DestroyRef, Injector, isDevMode } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { isPlatformBrowser } from '@angular/common';
import { Auth, GoogleAuthProvider, signInWithRedirect, signInWithPopup, sendPasswordResetEmail, getRedirectResult, signOut, user, User, signInWithEmailAndPassword, createUserWithEmailAndPassword, updateProfile } from '@angular/fire/auth';
import { Functions, httpsCallable } from '@angular/fire/functions';
import { Firestore, doc, setDoc, updateDoc, deleteDoc, collection, query, where, getDocs, getDoc } from '@angular/fire/firestore';
import { Router } from '@angular/router';
import { Observable, of, switchMap, firstValueFrom, BehaviorSubject } from 'rxjs';
// import { AdminLogService } from './admin-log.service';
import { ToastService } from './toast.service';
import { UserProfile } from '../models/user.model';
import { DevConfigService } from './dev-config.service';
import { StateRegistryService } from './state-registry.service';
import { AttributionService } from './attribution.service';

import { CustomerImpersonationService } from './customer-impersonation.service';
import { effect } from '@angular/core';

@Injectable({
  providedIn: 'root'
})
export class AuthService {
  private injector = inject(Injector);
  private _auth: Auth | null = null;
  private _firestore: Firestore | null = null;
  private router: Router = inject(Router);
  // private logService = inject(AdminLogService); // Removed for Storefront
  private platformId = inject(PLATFORM_ID);
  private toast: ToastService = inject(ToastService);
  private devConfig = inject(DevConfigService);
  private stateRegistry = inject(StateRegistryService);
  private destroyRef = inject(DestroyRef);
  private attributionSvc = inject(AttributionService);
  public impersonation = inject(CustomerImpersonationService);

  private get auth(): Auth {
    if (!this._auth) this._auth = this.injector.get('AUTH' as any) as Auth;
    return this._auth!;
  }

  private get firestore(): Firestore {
    if (!this._firestore) this._firestore = this.injector.get('FIRESTORE' as any) as Firestore;
    return this._firestore!;
  }

  // Raw Firebase User
  // Use a BehaviorSubject wrapper to lazy load the auth user stream
  private userSubj = new BehaviorSubject<User | null>(null);
  user$: Observable<User | null> = this.userSubj.asObservable();

  // Full User Profile from Firestore
  userProfile$: Observable<UserProfile | null>;

  // Inspector & Context Signals
  readonly currentUser = signal<User | null>(null);
  readonly realAdminProfile = signal<UserProfile | null>(null);
  readonly currentProfile = signal<UserProfile | null>(null);

  getEffectiveUid(): string | null {
    return this.impersonation.isImpersonating()
      ? this.impersonation.impersonatedUid()
      : (this.currentUser()?.uid || null);
  }

  get isImpersonating(): boolean {
    return this.impersonation.isImpersonating();
  }

  constructor() {
    effect(() => {
      if (this.impersonation.isImpersonating()) {
        const imp = this.impersonation.impersonatedProfile();
        if (imp) {
          this.currentProfile.set(imp);
          const syntheticUser = {
            uid: imp.uid,
            email: imp.email,
            displayName: imp.displayName,
            photoURL: imp.photoURL || null,
            emailVerified: true,
            isAnonymous: false,
            providerData: [],
            getIdToken: async () => 'god-mode-token',
            getIdTokenResult: async () => ({ claims: { role: 'CUSTOMER' } } as any),
            reload: async () => {},
            delete: async () => {},
            toJSON: () => ({})
          } as unknown as User;

          this.currentUser.set(syntheticUser);
          this.userSubj.next(syntheticUser);
        }
      } else {
        const real = this.realAdminProfile();
        this.currentProfile.set(real);
      }
    }, { allowSignalWrites: true });

    if (isPlatformBrowser(this.platformId)) {
      // Eagerly init Auth so redirect result can be captured on page load
      this.initAuth();

      // Sync logic: Use getDoc instead of docData to avoid type mismatch
      // MUST be assigned before subscription below
      this.userProfile$ = this.user$.pipe(
        switchMap(firebaseUser => {
          if (this.impersonation.isImpersonating()) {
            return of(this.impersonation.impersonatedProfile());
          }
          this.currentUser.set(firebaseUser); // Update Inspector
          if (!firebaseUser) {
            this.realAdminProfile.set(null);
            this.currentProfile.set(null); // Update Inspector
            return of(null);
          }
          const userDocRef = doc(this.firestore, 'users', firebaseUser.uid);

          // Use getDoc (promise) instead of docData (observable) to avoid SDK conflicts
          return new Observable<UserProfile | null>(observer => {
            getDoc(userDocRef)
              .then(snapshot => {
                if (snapshot.exists()) {
                  const profile = snapshot.data() as UserProfile;
                  this.realAdminProfile.set(profile);
                  this.impersonation.initFromSession(profile);
                  if (!this.impersonation.isImpersonating()) {
                    this.currentProfile.set(profile); // Update Inspector
                  }
                  observer.next(profile);
                } else {
                  if (isDevMode()) console.log('[Auth] No profile document found for uid:', firebaseUser.uid);
                  this.realAdminProfile.set(null);
                  this.currentProfile.set(null); // Update Inspector
                  observer.next(null);
                }
                observer.complete();
              })
              .catch(err => {
                if (isDevMode()) console.error('[Auth] Firestore profile fetch error:', err);
                this.realAdminProfile.set(null);
                this.currentProfile.set(null);
                observer.next(null);
                observer.complete();
              });
          });
        })
      );

      // Subscribe to keep signals updated
      this.userProfile$.pipe(takeUntilDestroyed(this.destroyRef)).subscribe();

      // Handle redirect result after Google sign-in (fires on page load after redirect back)
      getRedirectResult(this.auth).then(async result => {
        if (result?.user) {
          await this.handleLoginSuccess(result.user);
        }
      }).catch(err => {
        if (err?.code !== 'auth/no-auth-event') {
          this.handleAuthError(err, 'Google Login');
        }
      });

    } else {
      this.userProfile$ = of(null);
    }

    // Register with Inspector
    this.stateRegistry.register({
      name: 'AuthService',
      get: () => ({
        user: this.currentUser(),
        profile: this.currentProfile(),
        isAuthenticated: !!this.currentUser(),
        role: this.currentProfile()?.role || 'guest'
      })
    });

    // DEFER subscription handled by interaction listener above
  }

  private initAuth() {
    user(this.auth).subscribe(u => this.userSubj.next(u));
  }

  async loginWithGoogle() {
    if (!isPlatformBrowser(this.platformId)) return;
    try {
      const provider = new GoogleAuthProvider();
      await signInWithRedirect(this.auth, provider);
    } catch (error: any) {
      this.handleAuthError(error, 'Google Login');
    }
  }

  async loginWithGooglePopup(): Promise<User | null> {
    if (!isPlatformBrowser(this.platformId)) return null;
    try {
      const provider = new GoogleAuthProvider();
      const credential = await signInWithPopup(this.auth, provider);
      await this.handleLoginSuccess(credential.user);
      return credential.user;
    } catch (error: any) {
      if (error?.code === 'auth/popup-blocked' || error?.code === 'auth/cancelled-popup-request') {
        console.warn('[Auth] Popup blocked or cancelled, falling back to redirect...');
        await this.loginWithGoogle();
        return null;
      }
      this.handleAuthError(error, 'Google Login');
      throw error;
    }
  }

  async loginWithEmail(email: string, pass: string): Promise<User | null> {
    if (!isPlatformBrowser(this.platformId)) return null;
    try {
      const credential = await signInWithEmailAndPassword(this.auth, email, pass);
      const user = credential.user;

      // STRICT CHECK: Email login only for CUSTOMER role
      const profile = await this.syncUserProfile(user);
      if (profile && profile.role !== 'CUSTOMER') {
        this.toast.error('El personal administrativo debe iniciar sesión con Google.');
        await signOut(this.auth);
        return null;
      }

      await this.handleLoginSuccess(user);

      // Session stitching: map anonymous sessionId → authenticated uid
      this.attributionSvc
          .flushSessionIdentity(user.uid, user.email ?? email)
          .catch(e => console.warn('[Auth] flushSessionIdentity failed:', e));

      return user;

    } catch (error: any) {
      this.handleAuthError(error, 'Login');
      throw error;
    }
  }

  async registerWithEmail(email: string, pass: string, displayName: string, redirectAfter: boolean = true): Promise<User | null> {
    if (!isPlatformBrowser(this.platformId)) return null;
    try {
      const credential = await createUserWithEmailAndPassword(this.auth, email, pass);
      const user = credential.user;

      // Update Auth Profile
      await updateProfile(user, { displayName });

      // Create Firestore Profile (Customer by default)
      const newProfile: UserProfile = {
        uid: user.uid,
        email: user.email || email,
        displayName: displayName,
        photoURL: '',
        role: 'CUSTOMER',
        isActive: true,
        createdAt: new Date(),
        lastLogin: new Date(),
        stats: { totalOrders: 0, totalSpend: 0, averageOrderValue: 0 }
      };

      const userRef = doc(this.firestore, 'users', user.uid);
      await setDoc(userRef, newProfile);

      // Also create in 'customers' collection if we are separating them
      const custRef = doc(this.firestore, 'customers', user.uid);
      await setDoc(custRef, newProfile);

      this.toast.success(`¡Bienvenido, ${displayName}! Tu cuenta ha sido creada.`);
      // await this.logService.log('REGISTER', 'AUTH', `New user registered: ${email}`);

      // Session stitching: map anonymous sessionId → new uid immediately on registration
      this.attributionSvc
          .flushSessionIdentity(user.uid, user.email ?? email)
          .catch(e => console.warn('[Auth] flushSessionIdentity on register failed:', e));

      if (redirectAfter) {
        this.router.navigate(['/account']);
      }
      return user;

    } catch (error: any) {
      this.handleAuthError(error, 'Registration');
      throw error;
    }
  }

  async sendPasswordReset(email: string): Promise<void> {
    if (!isPlatformBrowser(this.platformId)) return;
    const cleanEmail = email.trim().toLowerCase();
    try {
      const functions = this.injector.get(Functions);
      if (functions) {
        const callable = httpsCallable<{ email: string; portalType?: string }, { success: boolean; message: string }>(functions, 'requestSelfPasswordReset');
        const res = await callable({ email: cleanEmail, portalType: 'storefront' });
        if (res.data?.success) {
          this.toast.success(res.data.message || 'Se ha enviado un correo con instrucciones para restablecer tu contraseña.');
          return;
        }
      }
    } catch (fnErr) {
      console.warn('[Auth] requestSelfPasswordReset failed, attempting direct Firebase fallback:', fnErr);
    }

    try {
      await sendPasswordResetEmail(this.auth, cleanEmail);
      this.toast.success('Se ha enviado un correo con instrucciones para restablecer tu contraseña.');
    } catch (error: any) {
      console.error('[Auth] Password reset error:', error);
      let msg = error.message || 'Error desconocido';
      if (error.code === 'auth/user-not-found') {
        msg = 'No encontramos una cuenta registrada con este correo.';
      }
      this.toast.error('Error al enviar recuperación de contraseña: ' + msg);
      throw error;
    }
  }

  private async handleLoginSuccess(firebaseUser: User) {
    let profile = await this.syncUserProfile(firebaseUser);

    // ORPHAN RECOVERY: If Auth exists but Firestore profile is missing, create it.
    if (!profile) {
      if (isDevMode()) console.warn('[Auth] Orphaned account detected. Creating fallback profile.', firebaseUser.email);
      const newProfile: UserProfile = {
        uid: firebaseUser.uid,
        email: firebaseUser.email || '',
        displayName: firebaseUser.displayName || firebaseUser.email?.split('@')[0] || 'User',
        photoURL: firebaseUser.photoURL || '',
        role: 'CUSTOMER', // Default to Customer for safety
        isActive: true,
        createdAt: new Date(),
        lastLogin: new Date(),
        stats: { totalOrders: 0, totalSpend: 0, averageOrderValue: 0 }
      };

      try {
        await setDoc(doc(this.firestore, 'users', firebaseUser.uid), newProfile);
        // Also ensure it's in customers if we are mirroring
        await setDoc(doc(this.firestore, 'customers', firebaseUser.uid), newProfile);

        profile = newProfile;
        // this.logService.log('REGISTER', 'AUTH', `Recovered orphan account: ${newProfile.email}`);
      } catch (err) {
        console.error('AuthService: Failed to recover orphan account', err);
        this.toast.error('Error en tu cuenta. Contacta a soporte técnico.');
        await signOut(this.auth);
        return;
      }
    }

    if (!profile.isActive) {
      this.toast.error('Tu cuenta ha sido desactivada. Contacta a soporte.');
      await signOut(this.auth);
      return;
    }

    // await this.logService.log('LOGIN', 'AUTH', `User logged in: ${profile.email} (${profile.role})`);

    const name = profile.displayName || profile.email.split('@')[0];
    this.toast.success(`¡Bienvenido de nuevo, ${name}!`);

    // Redirect based on role
    if (profile.role === 'CUSTOMER') {
      this.router.navigate(['/account']);
    } else {
      this.router.navigate(['/portal']);
    }
  }

  private handleAuthError(error: any, context: string) {
    console.error(`${context} error:`, error);
    let msg = error.message;
    if (error.code === 'auth/user-not-found' || error.code === 'auth/wrong-password' || error.code === 'auth/invalid-credential') {
      msg = 'Correo electrónico o contraseña incorrectos.';
    } else if (error.code === 'auth/email-already-in-use') {
      msg = 'Este correo ya está registrado.';
    }
    this.toast.error(`Error al iniciar sesión: ${msg}`);
  }

  // Links an invited email to this UID or updates existing user
  private async syncUserProfile(firebaseUser: User): Promise<UserProfile | null> {
    const userRef = doc(this.firestore, 'users', firebaseUser.uid);
    const userSnap = await getDoc(userRef);

    if (userSnap.exists()) {
      const profile = userSnap.data() as UserProfile;
      // Update last login
      await updateDoc(userRef, { lastLogin: new Date() });
      return profile;
    }

    // If no doc at UID, look for an "Invite" by email
    const emailToQuery = firebaseUser.email?.toLowerCase();
    const q = query(collection(this.firestore, 'users'), where('email', '==', emailToQuery));
    const qSnap = await getDocs(q);

    if (!qSnap.empty) {
      // Found invitation! Migrate to UID-based doc
      const inviteDoc = qSnap.docs[0];
      const inviteData = inviteDoc.data() as UserProfile;

      const newProfile: UserProfile = {
        ...inviteData,
        uid: firebaseUser.uid,
        displayName: firebaseUser.displayName || inviteData.displayName || '',
        photoURL: firebaseUser.photoURL || '',
        lastLogin: new Date()
      };

      // 1. Create new doc at UID location
      await setDoc(userRef, newProfile);
      // 2. Delete the temporary invite doc
      await deleteDoc(inviteDoc.ref);

      return newProfile;
    }

    // No profile and no invite
    return null;
  }

  async logout() {
    if (!isPlatformBrowser(this.platformId)) return;

    try {
      // Log before signing out
      // await this.logService.log('LOGOUT', 'AUTH', 'User logged out');

      await signOut(this.auth);
      this.toast.success('Sesión cerrada correctamente.');
      this.router.navigate(['/login']);
    } catch (error: any) {
      console.error('Logout error:', error);
      this.toast.error('Error al cerrar sesión: ' + error.message);
    }
  }

  async getCurrentUser(): Promise<UserProfile | null> {
    if (!isPlatformBrowser(this.platformId)) return null;

    // GOD MODE: Role impersonation — DEV ONLY. Disabled in production.
    const impersonatedRole = isDevMode() ? this.devConfig.getImpersonatedRole() : null;

    return new Promise((resolve) => {
      this.userProfile$.subscribe({
        next: (profile) => {
          if (profile && impersonatedRole) {
            // Return a modified clone of the profile (dev only)
            resolve({ ...profile, role: impersonatedRole as any });
          } else {
            resolve(profile);
          }
        },
        error: () => resolve(null)
      });
    });
  }

  // Helper method to check login status
  isLoggedIn(): boolean {
    return !!this.currentUser();
  }

  isAdmin(user: User): boolean {
    return !!user; // Kept for backward compat, but RoleGuard will handle real checks
  }
}
