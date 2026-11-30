import { Component, Input, Output, EventEmitter, inject, OnInit, OnChanges, SimpleChanges, ChangeDetectorRef } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Storage, ref, uploadBytes, getDownloadURL } from '@angular/fire/storage';
import { Auth, updateProfile } from '@angular/fire/auth';
import { Firestore, doc, setDoc } from '@angular/fire/firestore';
import { AuthService } from '../../../core/services/auth.service';
import { ToastService } from '../../../core/services/toast.service';
import { UserProfile } from '../../../core/models/user.model';
import { AppIconComponent } from '../app-icon/app-icon.component';

@Component({
  selector: 'app-user-profile-modal',
  standalone: true,
  imports: [CommonModule, FormsModule, AppIconComponent],
  templateUrl: './user-profile-modal.component.html',
  styleUrl: './user-profile-modal.component.css'
})
export class UserProfileModalComponent implements OnInit, OnChanges {
  @Input() isOpen = false;
  @Output() close = new EventEmitter<void>();

  private authService = inject(AuthService);
  private toast = inject(ToastService);
  private storage = inject(Storage);
  private auth = inject(Auth);
  private firestore = inject(Firestore);
  private cdr = inject(ChangeDetectorRef);

  userProfile: UserProfile | null = null;
  email = '';
  role = '';
  displayName = '';
  phone = '';
  jobTitle = '';
  photoURL = '';
  allowedPortals: string[] = [];

  selectedFile: File | null = null;
  previewUrl: string | null = null;
  isSaving = false;

  ngOnInit() {
    this.loadUserData();
  }

  ngOnChanges(changes: SimpleChanges) {
    if (changes['isOpen'] && changes['isOpen'].currentValue) {
      this.loadUserData();
    }
  }

  private loadUserData() {
    const user = this.auth.currentUser;
    const profile = this.authService.currentProfile();
    this.userProfile = profile;

    if (user) {
      this.email = user.email || '';
      this.photoURL = profile?.photoURL || user.photoURL || '';
      this.displayName = profile?.displayName || user.displayName || this.email.split('@')[0];
      this.role = profile?.role || 'EDITOR';
      this.phone = (profile as any)?.phone || user.phoneNumber || '';
      this.jobTitle = (profile as any)?.jobTitle || '';
      this.allowedPortals = profile?.allowedPortals || [];
    }
    this.previewUrl = null;
    this.selectedFile = null;
    this.cdr.markForCheck();
  }

  onFileSelected(event: any) {
    const file = event.target.files?.[0];
    if (!file) return;

    if (!file.type.startsWith('image/')) {
      this.toast.error('Por favor selecciona una imagen válida (.jpg, .png, .webp).');
      return;
    }

    if (file.size > 5 * 1024 * 1024) {
      this.toast.error('La imagen no debe pesar más de 5MB.');
      return;
    }

    this.selectedFile = file;
    const reader = new FileReader();
    reader.onload = () => {
      this.previewUrl = reader.result as string;
      this.cdr.detectChanges();
    };
    reader.readAsDataURL(file);
  }

  async saveProfile() {
    const user = this.auth.currentUser;
    if (!user) {
      this.toast.error('No hay una sesión activa.');
      return;
    }

    this.isSaving = true;
    try {
      let finalPhotoUrl = this.photoURL;

      // 1. Upload photo if selected
      if (this.selectedFile) {
        const fileExt = this.selectedFile.name.split('.').pop() || 'png';
        const storagePath = `avatars/${user.uid}/${Date.now()}.${fileExt}`;
        const storageRef = ref(this.storage, storagePath);
        
        await uploadBytes(storageRef, this.selectedFile);
        finalPhotoUrl = await getDownloadURL(storageRef);
      }

      // 2. Update Firebase Auth Profile
      await updateProfile(user, {
        displayName: this.displayName.trim(),
        photoURL: finalPhotoUrl
      });

      // 3. Update Firestore Document
      const userRef = doc(this.firestore, 'users', user.uid);
      await setDoc(userRef, {
        displayName: this.displayName.trim(),
        photoURL: finalPhotoUrl,
        phone: this.phone.trim(),
        jobTitle: this.jobTitle.trim(),
        updatedAt: new Date()
      }, { merge: true });

      // Refresh local profile
      await this.authService.refreshUserProfile();

      this.toast.success('¡Perfil actualizado con éxito!');
      this.closeModal();
    } catch (err: any) {
      console.error('Error updating user profile:', err);
      this.toast.error(`Error actualizando perfil: ${err.message || 'Intente nuevamente'}`);
    } finally {
      this.isSaving = false;
      this.cdr.detectChanges();
    }
  }

  closeModal() {
    this.close.emit();
  }

  getUserInitials(): string {
    const name = this.displayName || this.email || 'U';
    const parts = name.trim().split(' ');
    if (parts.length >= 2) {
      return (parts[0][0] + parts[1][0]).toUpperCase();
    }
    return name.substring(0, 2).toUpperCase();
  }
}
