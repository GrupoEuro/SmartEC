import { Component } from '@angular/core';
import { CommonModule } from '@angular/common';
import { TranslateModule } from '@ngx-translate/core';

@Component({
  selector: 'app-cta',
  standalone: true,
  imports: [CommonModule, TranslateModule],
  templateUrl: './cta.component.html',
  styleUrl: './cta.component.css'
})
export class CtaComponent {

  downloadCatalog() {
    const a = document.createElement('a');
    a.href = 'assets/downloads/catalogo-praxis-2026.pdf';
    a.download = 'Ebook_Praxis_Catalogo_2026.pdf';
    a.target = '_blank';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  }

  callNow() {
    window.location.href = 'tel:+524442004677';
  }

  openWhatsapp() {
    window.open('https://wa.me/524441946502', '_blank');

  }
}
