import { Component } from '@angular/core';
import { CommonModule } from '@angular/common';
import { TranslateModule } from '@ngx-translate/core';

@Component({
  selector: 'app-resources',
  standalone: true,
  imports: [CommonModule, TranslateModule],
  templateUrl: './resources.component.html',
  styleUrl: './resources.component.css'
})
export class ResourcesComponent {

  downloadResource(type: 'catalog' | 'applications' | 'price-list' | 'promo') {
    const fileMap: Record<string, { url: string; filename: string }> = {
      'catalog': {
        url: 'assets/downloads/catalogo-praxis-2026.pdf',
        filename: 'Ebook_Praxis_Catalogo_2026.pdf'
      },
      'applications': {
        url: 'assets/downloads/fichero-aplicaciones-praxis-2026.pdf',
        filename: 'Fichero_Aplicaciones_Praxis_Digital.pdf'
      },
      'price-list': {
        url: 'assets/downloads/lista-precios-praxis-2026.pdf',
        filename: 'Lista_Precios_Praxis_2026.pdf'
      },
      'promo': {
        url: 'assets/downloads/material-promocional-praxis.zip',
        filename: 'Material_Promocional_Praxis.zip'
      }
    };

    const target = fileMap[type];
    if (target) {
      const a = document.createElement('a');
      a.href = target.url;
      a.download = target.filename;
      a.target = '_blank';
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
    }
  }
}
