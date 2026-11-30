import { Routes } from '@angular/router';
import { inject } from '@angular/core';
import { Router } from '@angular/router';
import { CartService } from './core/services/cart.service';

export const routes: Routes = [
    {
        path: '',
        loadComponent: () => import('./pages/catalog-v2/catalog-v2.component').then(m => m.CatalogV2Component),
        title: 'Tienda Oficial de Llantas Praxis para Moto | Importadora Euro'
    },
    {
        path: 'explorar',
        loadComponent: () => import('./pages/home-v3/home-v3.component').then(m => m.HomeV3Component),
        title: 'Descubre Llantas Praxis para Moto | Importadora Euro'
    },
    {
        path: 'home-classic',
        loadComponent: () => import('./pages/home/home.component').then(m => m.HomeComponent),
        title: 'Importadora Eurollantas | Llantas Praxis para Moto en México'
    },
    {
        path: 'nosotros',
        loadComponent: () => import('./pages/nosotros/nosotros.component').then(m => m.NosotrosComponent),
        title: 'Nosotros | Importadora Eurollantas'
    },
    {
        path: 'login',
        loadComponent: () => import('./pages/auth/login/login.component').then(m => m.LoginComponent),
        title: 'Sign In | Eurollantas'
    },
    {
        path: 'forgot-password',
        loadComponent: () => import('./pages/auth/forgot-password/forgot-password.component').then(m => m.ForgotPasswordComponent),
        title: 'Recuperar Contraseña | Eurollantas'
    },
    {
        path: 'activar',
        loadComponent: () => import('./pages/auth/activate/activate.component').then(m => m.ActivateComponent),
        title: 'Establecer Contraseña | Eurollantas'
    },
    {
        path: 'activate',
        redirectTo: 'activar',
        pathMatch: 'full'
    },
    {
        path: 'checkout',
        loadComponent: () => import('./pages/checkout/checkout.component').then(m => m.CheckoutComponent),
        title: 'NAVBAR.CHECKOUT',
        canActivate: [() => {
            const cartService = inject(CartService);
            const router = inject(Router);
            return cartService.cartCount() > 0 ? true : router.createUrlTree(['/comprar']);
        }]
    },
    {
        path: 'checkout/success',
        loadComponent: () => import('./pages/order-confirmation/order-confirmation.component').then(m => m.OrderConfirmationComponent),
        title: 'Pago Confirmado | Importadora Euro',
        data: { mpRedirectOutcome: 'success' }
    },
    {
        path: 'checkout/pending',
        loadComponent: () => import('./pages/order-confirmation/order-confirmation.component').then(m => m.OrderConfirmationComponent),
        title: 'Pago en Proceso | Importadora Euro',
        data: { mpRedirectOutcome: 'pending' }
    },
    {
        path: 'checkout/failure',
        loadComponent: () => import('./pages/order-confirmation/order-confirmation.component').then(m => m.OrderConfirmationComponent),
        title: 'Estado del Pago | Importadora Euro',
        data: { mpRedirectOutcome: 'failure' }
    },
    {
        path: 'order-confirmation',
        loadComponent: () => import('./pages/order-confirmation/order-confirmation.component').then(m => m.OrderConfirmationComponent),
        title: 'Confirmación de Pedido | Importadora Euro'
    },
    {
        path: 'blog',
        loadComponent: () => import('./pages/blog/blog-list/blog-list.component').then(m => m.BlogListComponent)
    },
    {
        path: 'blog/:slug',
        loadComponent: () => import('./pages/blog/blog-detail/blog-detail.component').then(m => m.BlogDetailComponent)
    },
    {
        path: 'praxis',
        loadComponent: () => import('./pages/praxis/praxis.component').then(m => m.PraxisComponent)
    },
    // /michelin alias redirects to tienda
    { path: 'michelin', redirectTo: '/tienda', pathMatch: 'full' },
    {
        path: 'biblioteca',
        loadComponent: () => import('./pages/pdf-library/pdf-library.component').then(m => m.PdfLibraryComponent)
    },
    // ── URL aliases → /tienda & /comprar ──────────────────────────────────
    { path: 'catalogo',   redirectTo: '/tienda', pathMatch: 'full' },
    { path: 'catalog',    redirectTo: '/tienda', pathMatch: 'full' },
    { path: 'shop',       redirectTo: '/tienda', pathMatch: 'full' },
    { path: 'store',      redirectTo: '/tienda', pathMatch: 'full' },
    { path: 'products',   redirectTo: '/tienda', pathMatch: 'full' },
    { path: 'productos',  redirectTo: '/tienda', pathMatch: 'full' },
    // ── Primary shop routes ───────────────────────────────────────────────────
    {
        path: 'tienda',
        loadComponent: () => import('./pages/catalog-v2/catalog-v2.component').then(m => m.CatalogV2Component),
        title: 'Tienda Oficial de Llantas Praxis para Moto | Importadora Euro'
    },
    {
        path: 'comprar',
        loadComponent: () => import('./pages/catalog-v2/catalog-v2.component').then(m => m.CatalogV2Component),
        title: 'Tienda Oficial de Llantas Praxis para Moto | Importadora Euro'
    },
    {
        path: 'product/:slug',
        loadComponent: () => import('./pages/product-detail/product-detail.component').then(m => m.ProductDetailComponent)
    },
    {
        path: 'terms',
        loadComponent: () => import('./pages/legal/terms/terms.component').then(m => m.TermsComponent)
    },
    {
        path: 'privacy',
        loadComponent: () => import('./pages/legal/privacy/privacy.component').then(m => m.PrivacyComponent)
    },
    {
        path: 'help',
        loadChildren: () => import('./pages/help/help.routes').then(m => m.helpRoutes)
    },
    {
        path: 'account',
        loadChildren: () => import('./pages/account/account.routes').then(m => m.accountRoutes)
    },
    {
        path: 'view/:slug',
        loadComponent: () => import('./pages/public/document-viewer/document-viewer.component').then(m => m.DocumentViewerComponent)
    },
    {
        path: 'q/:code',
        loadComponent: () => import('./pages/public/qr-tracking/qr-tracking.component').then(m => m.QrTrackingComponent)
    },
    {
        path: '**',
        loadComponent: () => import('./pages/not-found/not-found.component').then(m => m.NotFoundComponent)
    }
];
