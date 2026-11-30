import { Injectable, inject } from '@angular/core';
import { Firestore, collection, collectionData, doc, deleteDoc, setDoc, addDoc, updateDoc } from '@angular/fire/firestore';
import { Storage, ref, uploadBytes, getDownloadURL, deleteObject } from '@angular/fire/storage';
import { Observable } from 'rxjs';
import { AdminLogService } from './admin-log.service';

export type BannerPlacement = 'all' | 'catalog_hero' | 'home_hero' | 'home_split_b2b' | 'home_split_promo';

export interface BannerPlacementGuide {
  placement: BannerPlacement;
  label: string;
  recommendedWidth: number;
  recommendedHeight: number;
  aspectRatio: string;
  maxFileSizeKb: number;
  description: string;
  mobileTip: string;
}

export const BANNER_PLACEMENT_GUIDES: Record<BannerPlacement, BannerPlacementGuide> = {
  catalog_hero: {
    placement: 'catalog_hero',
    label: 'Tienda / Catálogo Principal (Hero)',
    recommendedWidth: 1920,
    recommendedHeight: 600,
    aspectRatio: '3.2:1 (Panorámico)',
    maxFileSizeKb: 500,
    description: 'Banner superior principal en /tienda y /comprar. Soporta carrusel con múltiples banners interactivos.',
    mobileTip: 'En smartphones se centra automáticamente; mantén elementos visuales clave en el tercio central.'
  },
  home_hero: {
    placement: 'home_hero',
    label: 'Inicio / Explorar (Hero Card)',
    recommendedWidth: 1200,
    recommendedHeight: 700,
    aspectRatio: '16:9 / 12:7 (Tarjeta Hero)',
    maxFileSizeKb: 450,
    description: 'Carrusel principal en /explorar al lado del Buscador por Medida de Rin.',
    mobileTip: 'Fondo con viñeta o degradado oscuro a la izquierda para máxima legibilidad tipográfica.'
  },
  home_split_b2b: {
    placement: 'home_split_b2b',
    label: 'Inicio - Mayoreo y Flotillas (Mitad Izquierda)',
    recommendedWidth: 800,
    recommendedHeight: 500,
    aspectRatio: '16:10 (Tarjeta Mediana)',
    maxFileSizeKb: 350,
    description: 'Tarjeta comercial en /explorar para talleres, refaccionarias, flotillas y precios mayoristas.',
    mobileTip: 'Imagen de almacén o motocicletas de trabajo con buena nitidez.'
  },
  home_split_promo: {
    placement: 'home_split_promo',
    label: 'Inicio - Calidad y Garantía (Mitad Derecha)',
    recommendedWidth: 800,
    recommendedHeight: 500,
    aspectRatio: '16:10 (Tarjeta Mediana)',
    maxFileSizeKb: 350,
    description: 'Tarjeta comercial en /explorar para resaltar tecnología 6PR, garantía directa y modelos.',
    mobileTip: 'Imagen en primer plano de piso de llanta o asfalto.'
  },
  all: {
    placement: 'all',
    label: 'Global / Multiuso (Todos los carruseles)',
    recommendedWidth: 1920,
    recommendedHeight: 600,
    aspectRatio: '3.2:1 Panorámico',
    maxFileSizeKb: 500,
    description: 'Se despliega en los carruseles principales tanto de Tienda como de Explorar.',
    mobileTip: 'Composición centrada que funciona tanto recortada a 16:9 como panorámica.'
  }
};

export interface Banner {
  id?: string;
  title: string;
  highlight?: string;
  subtitle: string;
  badge?: string;
  ctaText?: string;
  imageUrl: string;
  imagePath: string; // Store path to delete later
  link?: string;
  placement?: BannerPlacement;
  order: number;
  active: boolean;
  createdAt?: any; // Timestamp or Date
  updatedAt?: any;
}

@Injectable({
  providedIn: 'root'
})
export class BannerService {
  private firestore: Firestore = (inject('FIRESTORE' as any, { optional: true }) || inject(Firestore, { optional: true })) as Firestore;
  private storage: Storage = (inject('STORAGE' as any, { optional: true }) || inject(Storage, { optional: true })) as Storage;
  private logService = inject(AdminLogService);
  private collectionName = 'banners';

  constructor() { }

  getBanners(): Observable<Banner[]> {
    const colRef = collection(this.firestore, this.collectionName);
    return collectionData(colRef, { idField: 'id' }) as Observable<Banner[]>;
  }

  async createBanner(banner: Banner, file?: File): Promise<void> {
    if (file && this.storage) {
      const path = `banners/${new Date().getTime()}_${file.name}`;
      const storageRef = ref(this.storage, path);
      const result = await uploadBytes(storageRef, file);
      const url = await getDownloadURL(result.ref);

      banner.imageUrl = url;
      banner.imagePath = path;
    }

    const colRef = collection(this.firestore, this.collectionName);
    const docRef = await addDoc(colRef, {
      ...banner,
      placement: banner.placement || 'catalog_hero',
      createdAt: new Date(),
      updatedAt: new Date()
    });
    this.logService.log('CREATE', 'BANNER', `Created banner: ${banner.title}`, docRef.id);
  }

  async updateBanner(id: string, banner: Banner, file?: File): Promise<void> {
    if (file && this.storage) {
      // Delete old image if exists
      if (banner.imagePath) {
        try {
          const oldRef = ref(this.storage, banner.imagePath);
          await deleteObject(oldRef);
        } catch (e) {
          console.error('Error deleting old image', e);
        }
      }

      // Upload new
      const path = `banners/${new Date().getTime()}_${file.name}`;
      const storageRef = ref(this.storage, path);
      const result = await uploadBytes(storageRef, file);
      const url = await getDownloadURL(result.ref);

      banner.imageUrl = url;
      banner.imagePath = path;
    }

    const docRef = doc(this.firestore, this.collectionName, id);
    await updateDoc(docRef, {
      ...banner,
      placement: banner.placement || 'catalog_hero',
      updatedAt: new Date()
    });
    this.logService.log('UPDATE', 'BANNER', `Updated banner: ${banner.title}`, id);
  }

  async deleteBanner(banner: Banner): Promise<void> {
    if (banner.id) {
      // Delete image
      if (banner.imagePath && this.storage) {
        try {
          const storageRef = ref(this.storage, banner.imagePath);
          await deleteObject(storageRef);
        } catch (e) {
          console.error('Error deleting image', e);
        }
      }
      const docRef = doc(this.firestore, this.collectionName, banner.id);
      await deleteDoc(docRef);
      this.logService.log('DELETE', 'BANNER', `Deleted banner: ${banner.title}`, banner.id);
    }
  }
}
