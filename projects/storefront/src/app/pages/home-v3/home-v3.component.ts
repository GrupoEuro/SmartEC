import { Component, OnInit, OnDestroy, inject, signal } from '@angular/core';
import { CommonModule, CurrencyPipe } from '@angular/common';
import { Router, RouterModule } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { CartService } from '../../core/services/cart.service';
import { MetaService } from '../../core/services/meta.service';
import { SettingsService } from '../../core/services/settings.service';
import { Product } from '../../core/models/product.model';
import { BannerService, Banner } from '@lib/core';

export interface FeaturedDeal {
  id: string;
  name: string;
  brand: 'Praxis';
  sku: string;
  slug: string;
  size: string;
  application: string;
  originalPrice: number;
  promoPrice: number;
  discountPct: number;
  rating: number;
  reviewsCount: number;
  inStock: boolean;
  image: string;
  badge?: string;
  isFlash?: boolean;
}

export interface HeroSlide {
  id: number;
  badge: string;
  title: string;
  highlight: string;
  subtitle: string;
  ctaText: string;
  ctaLink: string;
  bgImage: string;
  bgGradient: string;
}

@Component({
  selector: 'app-home-v3',
  standalone: true,
  imports: [CommonModule, RouterModule, FormsModule, CurrencyPipe],
  templateUrl: './home-v3.component.html',
  styleUrl: './home-v3.component.css'
})
export class HomeV3Component implements OnInit, OnDestroy {
  private router = inject(Router);
  private cartService = inject(CartService);
  private meta = inject(MetaService);
  private settingsSvc = inject(SettingsService);
  private bannerService = inject(BannerService, { optional: true });

  // Hero Carousel & Dynamic Banners Signals
  currentSlide = signal<number>(0);
  private slideTimer: any;
  b2bBanner = signal<Banner | null>(null);
  promoBanner = signal<Banner | null>(null);

  heroSlides: HeroSlide[] = [
    {
      id: 0,
      badge: 'OFERTA VERANO 2026',
      title: 'Encuentra la Llanta Exacta para tu Moto con',
      highlight: 'Descuento Directo',
      subtitle: 'Distribuidor exclusivo de llantas Praxis en México. Hasta 6 MSI con MercadoPago y garantía directa de fábrica por 1 año.',
      ctaText: 'EXPLORAR OPORTUNIDADES →',
      ctaLink: '/tienda',
      bgImage: 'assets/images/banners/hero-carousel-praxis.webp',
      bgGradient: 'radial-gradient(circle at 70% 20%, rgba(0, 172, 216, 0.25) 0%, transparent 60%)'
    },
    {
      id: 1,
      badge: 'PRAXIS PREMIUM',
      title: 'Máxima Adherencia y Seguridad Urbana con',
      highlight: 'Praxis City & Sport',
      subtitle: 'Tecnología de compuesto de alto agarre para frenado superior en asfalto húmedo y mayor rendimiento por kilómetro.',
      ctaText: 'VER CATÁLOGO PRAXIS →',
      ctaLink: '/tienda',
      bgImage: 'assets/images/banners/hero-carousel-michelin.webp',
      bgGradient: 'radial-gradient(circle at 70% 20%, rgba(255, 215, 0, 0.2) 0%, transparent 60%)'
    },
    {
      id: 2,
      badge: 'MAYOREO & FLOTILLAS',
      title: 'Surtido Directo de Importador para',
      highlight: 'Talleres y Refaccionarias',
      subtitle: 'Descuentos escalonados por volumen, facturación inmediata CFDI 4.0 y atención personalizada a flotillas en todo México.',
      ctaText: 'COTIZAR COMERCIOS →',
      ctaLink: '/nosotros',
      bgImage: 'assets/images/banners/hero-carousel-b2b.webp',
      bgGradient: 'radial-gradient(circle at 70% 20%, rgba(56, 239, 125, 0.2) 0%, transparent 60%)'
    }
  ];

  // WhatsApp helper (driven by Admin -> Settings -> Features)
  get whatsappUrl(): string {
    return this.settingsSvc.buildWhatsAppUrl();
  }
  get whatsappFloatingLabel(): string {
    return this.settingsSvc.whatsappFloatingLabel;
  }

  // Material Descargable (4 PDFs oficiales en secuencia)
  downloadableMaterials = [
    {
      title: 'Catálogo de Llantas Praxis 2026',
      description: 'Ebook con especificaciones técnicas, dibujos de piso, medidas y compuestos.',
      iconId: 'catalog',
      fileUrl: 'assets/downloads/catalogo-praxis-2026.pdf',
      fileName: 'catalogo-praxis-2026.pdf',
      badge: 'Catálogo Oficial'
    },
    {
      title: 'Fichero de Aplicaciones por Moto',
      description: 'Guía de equivalencias y medidas para Italika, Honda, Yamaha, Bajaj y más.',
      iconId: 'specs',
      fileUrl: 'assets/downloads/fichero-aplicaciones-praxis-2026.pdf',
      fileName: 'fichero-aplicaciones-praxis-2026.pdf',
      badge: 'Fichero Digital'
    },
    {
      title: 'Lista de Precios 2026',
      description: 'Precios sugeridos de venta al público y márgenes comerciales vigentes.',
      iconId: 'prices',
      fileUrl: 'assets/downloads/lista-precios-praxis-2026.pdf',
      fileName: 'lista-precios-praxis-2026.pdf',
      badge: 'Lista Actualizada'
    },
    {
      title: 'Material Promocional Praxis',
      description: 'Afiches, banners gráficos, logotipos de alta resolución e identidad visual.',
      iconId: 'marketing',
      fileUrl: 'assets/downloads/material-promocional-praxis.pdf',
      fileName: 'material-promocional-praxis.pdf',
      badge: 'Recursos MKT'
    }
  ];

  // ZIP Delivery Calculator Signals
  userZip = signal<string>('');
  calculatedDelivery = signal<string>('');

  // Tire Finder Filter Form Signals
  selectedRim = signal<string>('');
  selectedWidth = signal<string>('');
  selectedAspect = signal<string>('');
  selectedPosition = signal<string>('');
  selectedUsage = signal<string>('');

  // Dropdown options
  rimOptions = ['10', '12', '13', '14', '15', '16', '17', '18', '19', '21'];
  widthOptions = ['70', '80', '90', '100', '110', '120', '130', '140', '150', '180'];
  aspectOptions = ['60', '70', '80', '90', '100'];

  // Popular Rim Sizes shortcuts
  popularRimSizes = [
    { rim: '17', title: 'Rin 17 Pulgadas', subtitle: 'Medida estándar para motos urbanas y sport (Italika 250Z, CB190, Pulsar)', tag: 'Urbano & Sport' },
    { rim: '18', title: 'Rin 18 Pulgadas', subtitle: 'Llantas de alto kilometraje para trabajo y reparto (FT150, Cargo 150, Boxer)', tag: 'Trabajo Rudo' },
    { rim: '14', title: 'Rin 14 Pulgadas', subtitle: 'Rodado confiable para motonetas y scooters (WS150, BWS 125)', tag: 'Scooter & City' },
    { rim: '12', title: 'Rin 12 Pulgadas', subtitle: 'Gran agilidad en tráfico citadino y frenado rápido (D125, DS150)', tag: 'Motoneta Ágil' }
  ];

  // Flash Deals (Ofertas Relámpago)
  flashDeals: FeaturedDeal[] = [
    {
      id: 'praxis-raptor-120-70-17',
      name: 'Llanta Praxis Raptor 120/70-17 Tubeless',
      brand: 'Praxis',
      sku: 'PRX-RAP-1207017',
      slug: 'llanta-praxis-raptor-120-70-17',
      size: '120/70-17',
      application: 'Deportiva / Pista',
      originalPrice: 1650,
      promoPrice: 1299,
      discountPct: 21,
      rating: 4.9,
      reviewsCount: 84,
      inStock: true,
      image: 'assets/images/products/praxis-raptor.webp',
      badge: 'MÁS VENDIDO',
      isFlash: true
    },
    {
      id: 'praxis-urban-90-90-18',
      name: 'Llanta Praxis Urban Pro 90/90-18 Reforzada',
      brand: 'Praxis',
      sku: 'PRX-URB-909018',
      slug: 'llanta-praxis-urban-pro-90-90-18',
      size: '90/90-18',
      application: 'Trabajo / Italika FT150',
      originalPrice: 1120,
      promoPrice: 889,
      discountPct: 20,
      rating: 4.8,
      reviewsCount: 142,
      inStock: true,
      image: 'assets/images/products/praxis-urban.webp',
      badge: 'OFERTA EXPRESS',
      isFlash: true
    },
    {
      id: 'praxis-city-110-80-14',
      name: 'Llanta Praxis City Scooter 110/80-14',
      brand: 'Praxis',
      sku: 'PRX-CTY-1108014',
      slug: 'llanta-praxis-city-scooter-110-80-14',
      size: '110/80-14',
      application: 'Scooter / WS150',
      originalPrice: 1490,
      promoPrice: 1199,
      discountPct: 19,
      rating: 4.9,
      reviewsCount: 67,
      inStock: true,
      image: 'assets/images/products/praxis-urban.webp',
      badge: 'ALTA DURABILIDAD',
      isFlash: true
    },
    {
      id: 'praxis-trail-110-90-16',
      name: 'Llanta Praxis Dual Trail 110/90-16 All-Terrain',
      brand: 'Praxis',
      sku: 'PRX-TRL-1109016',
      slug: 'llanta-praxis-dual-trail-110-90-16',
      size: '110/90-16',
      application: 'Doble Propósito / DM200',
      originalPrice: 1450,
      promoPrice: 1180,
      discountPct: 18,
      rating: 4.9,
      reviewsCount: 95,
      inStock: true,
      image: 'assets/images/products/praxis-trail.webp',
      badge: 'NUEVA GENERACIÓN',
      isFlash: true
    }
  ];

  // Best Sellers (Más Vendidos)
  bestSellers: FeaturedDeal[] = [
    {
      id: 'praxis-raptor-140-70-17',
      name: 'Llanta Praxis Raptor Rear 140/70-17 Sports',
      brand: 'Praxis',
      sku: 'PRX-RAP-1407017',
      slug: 'llanta-praxis-raptor-140-70-17',
      size: '140/70-17',
      application: 'Pista / Trasera High-Grip',
      originalPrice: 1980,
      promoPrice: 1590,
      discountPct: 19,
      rating: 4.9,
      reviewsCount: 110,
      inStock: true,
      image: 'assets/images/products/praxis-raptor.webp',
      badge: 'RECOMENDADO PILOTOS'
    },
    {
      id: 'praxis-work-300-18',
      name: 'Llanta Praxis Heavy Duty 3.00-18 6PR Cargo',
      brand: 'Praxis',
      sku: 'PRX-WRK-30018',
      slug: 'llanta-praxis-heavy-duty-300-18',
      size: '3.00-18',
      application: 'Carga & Reparto Intenso',
      originalPrice: 990,
      promoPrice: 799,
      discountPct: 19,
      rating: 4.7,
      reviewsCount: 204,
      inStock: true,
      image: 'assets/images/products/praxis-urban.webp',
      badge: 'ALTO KILOMETRAJE'
    },
    {
      id: 'praxis-supermotech-100-90-19',
      name: 'Llanta Praxis Supermotech 100/90-19 Front Dual',
      brand: 'Praxis',
      sku: 'PRX-SMT-1009019',
      slug: 'llanta-praxis-supermotech-100-90-19',
      size: '100/90-19',
      application: 'Enduro & On/Off-Road',
      originalPrice: 1540,
      promoPrice: 1250,
      discountPct: 18,
      rating: 4.8,
      reviewsCount: 78,
      inStock: true,
      image: 'assets/images/products/praxis-trail.webp',
      badge: 'MAX RESISTENCIA'
    },
    {
      id: 'praxis-pilot-street-130-70-17',
      name: 'Llanta Praxis Pro Sport 130/70-17',
      brand: 'Praxis',
      sku: 'PRX-PST-1307017',
      slug: 'llanta-praxis-pro-sport-130-70-17',
      size: '130/70-17',
      application: 'Sport Touring Urban',
      originalPrice: 1890,
      promoPrice: 1450,
      discountPct: 23,
      rating: 4.9,
      reviewsCount: 156,
      inStock: true,
      image: 'assets/images/products/praxis-raptor.webp',
      badge: 'MÁXIMO AGARRE'
    }
  ];

  ngOnInit(): void {
    this.meta.updateTags({
      title: 'Importadora Euro | Tienda Oficial de Llantas Praxis para Moto en México',
      description: 'Compra llantas para motocicleta Praxis con envío a todo México en 3 a 5 días hábiles. Precios de fábrica y MSI con MercadoPago.',
      keywords: 'llantas moto, comprar llantas moto mexico, llantas praxis, llantas italika, llantas 120 70 17',
      type: 'website'
    });

    // Inject Home SEO Structured Data (Store + BreadcrumbList)
    this.meta.addStructuredData({
      '@context': 'https://schema.org',
      '@graph': [
        {
          '@type': 'WebSite',
          '@id': 'https://importadoraeuro.com/#website',
          'url': 'https://importadoraeuro.com',
          'name': 'Importadora Eurollantas',
          'potentialAction': {
            '@type': 'SearchAction',
            'target': 'https://importadoraeuro.com/tienda?q={search_term_string}',
            'query-input': 'required name=search_term_string'
          }
        },
        {
          '@type': 'BreadcrumbList',
          '@id': 'https://importadoraeuro.com/#breadcrumb',
          'itemListElement': [
            {
              '@type': 'ListItem',
              'position': 1,
              'name': 'Inicio',
              'item': 'https://importadoraeuro.com'
            }
          ]
        }
      ]
    }, 'schema-home-v3');

    // Auto-advance hero carousel every 6 seconds
    this.slideTimer = setInterval(() => {
      this.nextSlide();
    }, 6000);

    this.loadDynamicBanners();
  }

  private loadDynamicBanners(): void {
    if (!this.bannerService) return;
    this.bannerService.getBanners().subscribe(banners => {
      if (!banners || banners.length === 0) return;
      const activeBanners = banners.filter(b => b.active);
      const heroB = activeBanners.filter(b => b.placement === 'home_hero' || b.placement === 'all');
      if (heroB.length > 0) {
        heroB.sort((a, b) => (a.order ?? 0) - (b.order ?? 0));
        this.heroSlides = heroB.map((b, i) => ({
          id: i,
          badge: b.badge || 'PRAXIS OFICIAL',
          title: b.title,
          highlight: b.highlight || '',
          subtitle: b.subtitle,
          ctaText: b.ctaText || 'EXPLORAR OPORTUNIDADES →',
          ctaLink: b.link || '/tienda',
          bgImage: b.imageUrl,
          bgGradient: 'radial-gradient(circle at 70% 20%, rgba(0, 172, 216, 0.25) 0%, transparent 60%)'
        }));
      }
      const b2b = activeBanners.find(b => b.placement === 'home_split_b2b');
      if (b2b) this.b2bBanner.set(b2b);
      const promo = activeBanners.find(b => b.placement === 'home_split_promo');
      if (promo) this.promoBanner.set(promo);
    });
  }

  ngOnDestroy(): void {
    if (this.slideTimer) {
      clearInterval(this.slideTimer);
    }
    this.meta.removeStructuredData('schema-home-v3');
  }

  nextSlide(): void {
    this.currentSlide.update(idx => (idx + 1) % this.heroSlides.length);
  }

  setSlide(index: number): void {
    this.currentSlide.set(index);
  }

  // Delivery Estimator by Zip Code
  calculateDelivery(): void {
    const cp = this.userZip().trim();
    if (!cp || cp.length < 5) {
      this.calculatedDelivery.set('Por favor ingresa un C.P. válido de 5 dígitos.');
      return;
    }

    const statePrefix = cp.substring(0, 2);
    if (['78', '79'].includes(statePrefix)) {
      this.calculatedDelivery.set('Entrega Express local: ¡Llega en 1 a 2 días hábiles a San Luis Potosí!');
    } else {
      this.calculatedDelivery.set('Envío nacional seguro: Entrega garantizada en 3 a 5 días hábiles a tu domicilio.');
    }
  }

  // Handle Image Fallback
  onImgError(event: Event): void {
    const target = event.target as HTMLImageElement;
    if (target) {
      target.src = 'assets/images/euro-logo-new.webp';
    }
  }

  // Execute Tire Search Filter redirecting to catalog
  searchTires(): void {
    const queryParams: any = {};
    if (this.selectedRim()) queryParams.diameter = this.selectedRim();
    if (this.selectedWidth()) queryParams.width = this.selectedWidth();
    if (this.selectedAspect()) queryParams.aspectRatio = this.selectedAspect();

    this.router.navigate(['/tienda'], { queryParams });
  }

  // Add Item Directly to Cart
  addToCart(deal: FeaturedDeal, event: Event): void {
    event.preventDefault();
    event.stopPropagation();

    const product: Product = {
      id: deal.id,
      name: { es: deal.name, en: deal.name } as any,
      slug: deal.slug,
      sku: deal.sku,
      brand: deal.brand,
      price: deal.promoPrice,
      originalPrice: deal.originalPrice,
      inStock: deal.inStock,
      images: [deal.image],
      mainImage: deal.image,
      specifications: {
        size: deal.size,
        application: deal.application
      }
    } as unknown as Product;

    this.cartService.addToCart(product, 1);
    this.cartService.openCart();
  }

  // Direct Buy Now CTA
  buyNow(deal: FeaturedDeal, event: Event): void {
    event.preventDefault();
    event.stopPropagation();

    const product: Product = {
      id: deal.id,
      name: { es: deal.name, en: deal.name } as any,
      slug: deal.slug,
      sku: deal.sku,
      brand: deal.brand,
      price: deal.promoPrice,
      originalPrice: deal.originalPrice,
      inStock: deal.inStock,
      images: [deal.image],
      mainImage: deal.image,
      specifications: {
        size: deal.size,
        application: deal.application
      }
    } as unknown as Product;

    this.cartService.addToCart(product, 1);
    this.router.navigate(['/checkout']);
  }

  quickFilterBrand(brand: string): void {
    this.router.navigate(['/tienda'], { queryParams: { brand } });
  }

  quickRimSearch(rim: string): void {
    this.router.navigate(['/tienda'], { queryParams: { diameter: rim } });
  }
}
