import { Injectable, inject } from '@angular/core';
import { Firestore, collection, addDoc, query, orderBy, limit, getDocs } from '@angular/fire/firestore';
import { FirestoreTrackerService } from '../../pages/dev-tools/services/firestore-tracker.service';
import { Auth } from '@angular/fire/auth';
import { AdminLog } from '../models/admin-log.model';
import { HttpClient } from '@angular/common/http';
import { firstValueFrom, of } from 'rxjs';
import { catchError } from 'rxjs/operators';

@Injectable({
  providedIn: 'root'
})
export class AdminLogService {
  private firestore: Firestore = inject(Firestore);
  private auth = inject(Auth);
  private http = inject(HttpClient);
  private tracker = inject(FirestoreTrackerService);
  private collectionName = 'admin_logs';
  private cachedIp: string | null = null;

  async log(action: AdminLog['action'], module: AdminLog['module'], details: string, targetId?: string) {
    const user = this.auth.currentUser;
    const email = user?.email || 'unauthenticated';
    const uid = user?.uid || 'anonymous';
    const displayName = user?.displayName || null;
    const ipAddress = await this.getClientIp();

    const rawLogEntry: Record<string, any> = {
      action,
      module,
      details,
      timestamp: new Date(),
      userEmail: email,
      userId: uid,
      displayName: displayName || null,
      ipAddress: ipAddress || null,
      targetId: targetId || null
    };

    const logEntry = Object.fromEntries(
      Object.entries(rawLogEntry).filter(([_, v]) => v !== undefined && v !== null)
    );

    try {
      await addDoc(collection(this.firestore, this.collectionName), logEntry);
      this.tracker.trackWrite(1);
    } catch (error) {
      console.error('❌ Failed to write admin log:', error);
    }
  }

  /**
   * Log user route navigation (Telemetry)
   */
  async logNavigation(
    portal: AdminLog['portal'],
    path: string,
    previousPath?: string,
    timeSpentSeconds?: number
  ) {
    const user = this.auth.currentUser;
    const email = user?.email || 'unauthenticated';
    const uid = user?.uid || 'anonymous';
    const displayName = user?.displayName || null;
    const ipAddress = await this.getClientIp();

    const details = `Abrió ruta [${portal?.toUpperCase() || 'NAV'}]: ${path}${previousPath ? ' (desde ' + previousPath + ')' : ''}`;

    const rawLogEntry: Record<string, any> = {
      action: 'PAGE_VIEW',
      module: 'NAV',
      portal: portal || 'NAV',
      path,
      previousPath: previousPath || null,
      timeSpentSeconds: timeSpentSeconds ?? 0,
      details,
      timestamp: new Date(),
      userEmail: email,
      userId: uid,
      displayName: displayName || null,
      ipAddress: ipAddress || null
    };

    const logEntry = Object.fromEntries(
      Object.entries(rawLogEntry).filter(([_, v]) => v !== undefined && v !== null)
    );

    try {
      await addDoc(collection(this.firestore, this.collectionName), logEntry);
      this.tracker.trackWrite(1);
    } catch (error) {
      console.error('❌ Failed to write navigation telemetry log:', error);
    }
  }

  /**
   * Fetch recent logs with optional filtering
   */
  async getLogs(limitCount = 100, moduleFilter?: string): Promise<any[]> {
    try {
      const logsRef = collection(this.firestore, this.collectionName);
      const q = query(logsRef, orderBy('timestamp', 'desc'), limit(limitCount));

      const snapshot = await getDocs(q);
      let logs = snapshot.docs.map(doc => ({
        id: doc.id,
        ...doc.data(),
        timestamp: (doc.data() as any).timestamp?.toDate()
      }));

      if (moduleFilter && moduleFilter !== 'ALL') {
          logs = logs.filter((l: any) => l.module === moduleFilter);
      }

      return logs;
    } catch (e) {
      console.error('Error fetching logs:', e);
      return [];
    }
  }

  private async getClientIp(): Promise<string> {
    if (this.cachedIp) return this.cachedIp;
    try {
      const response = await firstValueFrom(
        this.http.get<{ ip: string }>('https://api.ipify.org?format=json').pipe(
          catchError(() => of({ ip: '127.0.0.1' }))
        )
      );
      this.cachedIp = response.ip || '127.0.0.1';
      return this.cachedIp;
    } catch (e) {
      return '127.0.0.1';
    }
  }
}
