import { Component, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterModule } from '@angular/router';
import { BannerService, Banner, BannerPlacement, BANNER_PLACEMENT_GUIDES } from '../../services/banner.service';
import { Observable, combineLatest, BehaviorSubject } from 'rxjs';
import { map } from 'rxjs/operators';
import { TranslateModule, TranslateService } from '@ngx-translate/core';
import { AdminPageHeaderComponent } from '../../shared/admin-page-header/admin-page-header.component';
import { ConfirmDialogService } from '../../../../core/services/confirm-dialog.service';
import { ToastService } from '../../../../core/services/toast.service';

@Component({
  selector: 'app-banner-list',
  standalone: true,
  imports: [CommonModule, RouterModule, TranslateModule, AdminPageHeaderComponent],
  templateUrl: './banner-list.component.html',
  styleUrl: './banner-list.component.css'
})
export class BannerListComponent {
  bannerService = inject(BannerService);
  private translate = inject(TranslateService);
  private confirmDialog = inject(ConfirmDialogService);
  private toast = inject(ToastService);

  placementGuides = BANNER_PLACEMENT_GUIDES;
  activeFilter$ = new BehaviorSubject<string>('all_placements');

  banners$: Observable<Banner[]> = combineLatest([
    this.bannerService.getBanners(),
    this.activeFilter$
  ]).pipe(
    map(([banners, filter]) => {
      let filtered = banners || [];
      if (filter === 'catalog') {
        filtered = filtered.filter(b => b.placement === 'catalog_hero' || b.placement === 'all' || !b.placement);
      } else if (filter === 'home_hero') {
        filtered = filtered.filter(b => b.placement === 'home_hero');
      } else if (filter === 'home_split') {
        filtered = filtered.filter(b => b.placement === 'home_split_b2b' || b.placement === 'home_split_promo');
      }
      return [...filtered].sort((a, b) => (a.order ?? 0) - (b.order ?? 0));
    })
  );

  setFilter(filter: string) {
    this.activeFilter$.next(filter);
  }

  getPlacementMeta(placement?: BannerPlacement) {
    const p = placement || 'catalog_hero';
    return this.placementGuides[p] || this.placementGuides.catalog_hero;
  }

  async deleteBanner(banner: Banner) {
    const confirmed = await this.confirmDialog.confirmDelete(
      banner.title || 'este banner',
      'Banner'
    );

    if (!confirmed) return;

    try {
      await this.bannerService.deleteBanner(banner);
      this.toast.success('Banner eliminado correctamente');
    } catch (error) {
      console.error('Error al eliminar banner:', error);
      this.toast.error('No se pudo eliminar el banner. Intenta de nuevo.');
    }
  }
}
