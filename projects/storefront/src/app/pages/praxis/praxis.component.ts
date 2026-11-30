import { Component, inject } from '@angular/core';
import { CommonModule, NgOptimizedImage } from '@angular/common';
import { RouterModule } from '@angular/router';
import { TranslateModule } from '@ngx-translate/core';
import { NavbarComponent } from '../../components/navbar/navbar.component';
import { FooterComponent } from '../../components/footer/footer.component';
import { SettingsService } from '../../core/services/settings.service';

@Component({
    selector: 'app-praxis',
    standalone: true,
    imports: [
        CommonModule,
        RouterModule,
        NavbarComponent,
        FooterComponent,
        TranslateModule,
        NgOptimizedImage
    ],
    templateUrl: './praxis.component.html',
    styleUrls: ['./praxis.component.css']
})
export class PraxisComponent {
    private settingsSvc = inject(SettingsService);

    get whatsappUrl(): string {
        return this.settingsSvc.buildWhatsAppUrl();
    }

    get contactEmail(): string {
        return this.settingsSvc.settings()?.general?.email || 'hola@importadoraeuro.com';
    }

    openUrl(url: string, target: string = '_self'): void {
        window.open(url, target);
    }

    scrollToSection(sectionId: string): void {
        const el = document.getElementById(sectionId);
        if (el) {
            el.scrollIntoView({ behavior: 'smooth', block: 'start' });
        } else {
            this.openUrl('/tienda?brand=Praxis', '_self');
        }
    }
}
