import { ApplicationConfig, importProvidersFrom, APP_INITIALIZER } from '@angular/core';
import { provideImageLoader } from './core/services/config/image-loader.config';
import { provideRouter, withInMemoryScrolling } from '@angular/router';
import { routes } from './app.routes';
import { provideClientHydration } from '@angular/platform-browser';
import { provideAnimations } from '@angular/platform-browser/animations';
import { HttpClient, provideHttpClient, withFetch } from '@angular/common/http';
import { TranslateModule, TranslateLoader } from '@ngx-translate/core';
import { TranslateHttpLoader } from '@ngx-translate/http-loader';
import { provideFirebaseApp, initializeApp, getApp } from '@angular/fire/app';
import { getFirestore, provideFirestore, initializeFirestore, memoryLocalCache } from '@angular/fire/firestore';
import { provideAuth, getAuth } from '@angular/fire/auth';
import { getStorage, provideStorage } from '@angular/fire/storage';
import { getFunctions, provideFunctions } from '@angular/fire/functions';
import { environment } from '../environments/environment';
import { NavigationTelemetryService } from './core/services/navigation-telemetry.service';

export function HttpLoaderFactory(http: HttpClient) {
  // Use a root-relative path and cache-buster query parameter so json files always resolve from root
  return new TranslateHttpLoader(http, '/assets/i18n/', '.json?v=' + Date.now());
}

export function initTelemetry(telemetry: NavigationTelemetryService) {
  return () => telemetry.init();
}

export const appConfig: ApplicationConfig = {
  providers: [
    provideRouter(routes, withInMemoryScrolling({ anchorScrolling: 'enabled', scrollPositionRestoration: 'enabled' })),
    provideClientHydration(),
    provideHttpClient(withFetch()),
    importProvidersFrom(
      TranslateModule.forRoot({
        defaultLanguage: 'es',
        loader: {
          provide: TranslateLoader,
          useFactory: HttpLoaderFactory,
          deps: [HttpClient]
        }
      })
    ),
    provideFirebaseApp(() => initializeApp(environment.firebase)),
    provideFirestore(() => {
      const app = getApp();
      return initializeFirestore(app, {
        localCache: memoryLocalCache()
      });
    }),
    provideAuth(() => {
      const app = getApp();
      return getAuth(app);
    }),
    provideStorage(() => {
      const app = getApp();
      return getStorage(app);
    }),
    provideFunctions(() => {
      const app = getApp();
      return getFunctions(app);
    }),
    provideImageLoader(),
    provideAnimations(),
    {
      provide: APP_INITIALIZER,
      useFactory: initTelemetry,
      deps: [NavigationTelemetryService],
      multi: true
    }
  ]
};
