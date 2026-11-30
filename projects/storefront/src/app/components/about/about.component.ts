import { Component, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Router } from '@angular/router';
import { DomSanitizer, SafeResourceUrl } from '@angular/platform-browser';
import { TranslateModule } from '@ngx-translate/core';
import { SettingsService } from '../../core/services/settings.service';

@Component({
  selector: 'app-about',
  standalone: true,
  imports: [CommonModule, TranslateModule],
  templateUrl: './about.component.html',
  styleUrl: './about.component.css'
})
export class AboutComponent {
  private settingsSvc = inject(SettingsService);
  private sanitizer = inject(DomSanitizer);
  private router = inject(Router);

  isVideoModalOpen = false;

  get videoUrl(): string {
    return (this.settingsSvc.settings()?.features?.institutionalVideoUrl || 'assets/videos/video-institucional-euro.mp4').trim();
  }

  get hasVideo(): boolean {
    return this.videoUrl.length > 0;
  }

  get isDirectVideoFile(): boolean {
    return /\.(mp4|webm|ogg)(\?.*)?$/i.test(this.videoUrl);
  }

  get safeEmbedUrl(): SafeResourceUrl | null {
    const raw = this.videoUrl;
    if (!raw) return null;
    let embed = raw;
    const ytMatch = raw.match(/(?:youtube\.com\/watch\?v=|youtu\.be\/)([a-zA-Z0-9_-]{11})/);
    if (ytMatch) {
      embed = `https://www.youtube.com/embed/${ytMatch[1]}?autoplay=1&rel=0`;
    }
    return this.sanitizer.bypassSecurityTrustResourceUrl(embed);
  }

  openVideoModal() {
    if (this.hasVideo) {
      this.isVideoModalOpen = true;
    } else {
      this.router.navigate(['/praxis']);
    }
  }

  closeVideoModal() {
    this.isVideoModalOpen = false;
  }
}
