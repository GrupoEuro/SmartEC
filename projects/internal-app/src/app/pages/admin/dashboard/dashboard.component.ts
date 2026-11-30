import { Component, inject, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterModule } from '@angular/router';
import { TranslateModule } from '@ngx-translate/core';
import { Firestore, collection, getDocs, orderBy, limit, query, where, Timestamp, getCountFromServer } from '@angular/fire/firestore';
import { Order } from '../../../core/models/order.model';
import { UserProfile } from '../../../core/models/user.model';
import { BlogPost } from '../../../core/models/blog.model';
import { Banner } from '../services/banner.service';
import { Product } from '../../../core/models/product.model';

interface ActivityItem {
  text: string;
  time: Date;
  timeString: string;
  link: string[];
  type: 'order' | 'user' | 'blog' | 'banner' | 'stock' | 'system';
}

interface SimpleStats {
  users: number;
  posts: number;
  pdfs: number;
  banners: number;
  distributors: number;
  newsletter: number;
  products: number;
  productsActive: number;
  productsLowStock: number;
  productsOutStock: number;
  brands: number;
  categories: number;
  orders: number;
  pendingOrders: number;
}

@Component({
  selector: 'app-dashboard',
  standalone: true,
  imports: [CommonModule, RouterModule, TranslateModule],
  templateUrl: './dashboard.component.html',
  styleUrl: './dashboard.component.css'
})
export class DashboardComponent implements OnInit {
  private firestore = inject(Firestore);

  now = new Date();

  stats: SimpleStats = {
    users: 0,
    posts: 0,
    pdfs: 0,
    banners: 0,
    distributors: 0,
    newsletter: 0,
    products: 0,
    productsActive: 0,
    productsLowStock: 0,
    productsOutStock: 0,
    brands: 0,
    categories: 0,
    orders: 0,
    pendingOrders: 0
  };

  activities: ActivityItem[] = [];

  isLoading = true;
  error = '';

  async ngOnInit() {
    await Promise.all([
      this.loadStats(),
      this.loadActivities()
    ]);
  }

  async loadActivities() {
    try {
      const promises = [
        this.fetchRecentOrders(),
        this.fetchRecentUsers(),
        this.fetchRecentBlogPosts(),
        this.fetchRecentBanners(), // Will only show newly created/updated ones from now on
        this.fetchStockAlerts()
      ];

      const results = await Promise.all(promises);
      const allActivities = results.flat();

      // Sort by time desc
      this.activities = allActivities
        .sort((a, b) => b.time.getTime() - a.time.getTime())
        .slice(0, 10);

    } catch (error) {
      console.error('Error loading activities:', error);
    }
  }

  private async fetchRecentOrders(): Promise<ActivityItem[]> {
    try {
      const q = query(collection(this.firestore, 'orders'), orderBy('createdAt', 'desc'), limit(5));
      const snap = await getDocs(q);
      return snap.docs.map(doc => {
        const data = doc.data() as Order;
        const date = this.toDate(data.createdAt);
        const customerName = data.customer?.name || data.customer?.email || 'Cliente';
        const orderNum = data.orderNumber || doc.id;
        return {
          text: `New Order #${orderNum} - ${customerName}`,
          time: date,
          timeString: this.getTimeAgo(date),
          link: ['/admin/orders', doc.id],
          type: 'order'
        };
      });
    } catch (e) { console.error('Error fetching orders', e); return []; }
  }

  private async fetchRecentUsers(): Promise<ActivityItem[]> {
    try {
      const q = query(collection(this.firestore, 'users'), orderBy('createdAt', 'desc'), limit(5));
      const snap = await getDocs(q);
      return snap.docs.map(doc => {
        const data = doc.data() as UserProfile;
        const date = this.toDate(data.createdAt);
        return {
          text: `New User Registered: ${data.displayName || data.email}`,
          time: date,
          timeString: this.getTimeAgo(date),
          link: ['/admin/users', data.uid],
          type: 'user'
        };
      });
    } catch (e) { console.error('Error fetching users', e); return []; }
  }

  private async fetchRecentBlogPosts(): Promise<ActivityItem[]> {
    try {
      const q = query(collection(this.firestore, 'blog_posts'), orderBy('date', 'desc'), limit(5));
      const snap = await getDocs(q);
      return snap.docs.map(doc => {
        const data = doc.data() as BlogPost;
        const date = this.toDate(data.date);
        return {
          text: `New Post: "${data.title}"`,
          time: date,
          timeString: this.getTimeAgo(date),
          link: ['/admin/blog', doc.id],
          type: 'blog'
        };
      });
    } catch (e) { console.error('Error fetching blog', e); return []; }
  }

  private async fetchRecentBanners(): Promise<ActivityItem[]> {
    try {
      // Note: older banners might not have createdAt, so we might need a fallback or index could be tricky
      // For now, try orderBy createdAt if possible, or just get recent and sort locally if small set
      // Assuming 'banners' collection is small enough to just process top 10
      const q = query(collection(this.firestore, 'banners'), limit(20));
      const snap = await getDocs(q);
      return snap.docs
        .map(doc => {
          const data = doc.data() as Banner;
          // Fallback for missing timestamp
          return {
            data,
            id: doc.id
          };
        })
        .filter(item => item.data.updatedAt || item.data.createdAt) // Only show if we have a date
        .map(item => {
          const date = this.toDate(item.data.updatedAt || item.data.createdAt);
          return {
            text: `Banner Updated: "${item.data.title}"`,
            time: date,
            timeString: this.getTimeAgo(date),
            link: ['/admin/banners'],
            type: 'banner'
          } as ActivityItem;
        });
    } catch (e) { console.error('Error fetching banners', e); return []; }
  }

  private async fetchStockAlerts(): Promise<ActivityItem[]> {
    try {
      const q = query(
        collection(this.firestore, 'products'),
        where('active', '==', true),
        where('stockQuantity', '<=', 5),
        limit(10)
      );
      const snap = await getDocs(q);

      return snap.docs.map(doc => {
        const data = doc.data() as Product;
        const date = this.toDate(data.updatedAt);
        const name = typeof data.name === 'string'
          ? data.name
          : ((data.name as any)?.es || (data.name as any)?.en || 'Producto');
        return {
          text: `Low Stock Alert: ${name} (${data.stockQuantity ?? 0} left)`,
          time: date,
          timeString: this.getTimeAgo(date),
          link: ['/admin/products', doc.id],
          type: 'stock'
        };
      });
    } catch (e) { console.error('Error fetching stock alerts', e); return []; }
  }

  private toDate(val: any): Date {
    if (!val) return new Date();
    if (val instanceof Timestamp) return val.toDate();
    if (typeof val.toDate === 'function') return val.toDate();
    if (val instanceof Date) return val;
    return new Date(val); // fallback for strings/numbers
  }

  private getTimeAgo(date: Date): string {
    const now = new Date();
    const seconds = Math.floor((now.getTime() - date.getTime()) / 1000);

    let interval = seconds / 31536000;
    if (interval > 1) return Math.floor(interval) + " years ago";

    interval = seconds / 2592000;
    if (interval > 1) return Math.floor(interval) + " months ago";

    interval = seconds / 86400;
    if (interval > 1) return Math.floor(interval) + " days ago";

    interval = seconds / 3600;
    if (interval > 1) return Math.floor(interval) + " hours ago";

    interval = seconds / 60;
    if (interval > 1) return Math.floor(interval) + " minutes ago";

    return Math.floor(seconds) + " seconds ago";
  }

  async loadStats() {
    try {
      this.isLoading = true;

      // Safe server-side aggregation counter (fast, lightweight, non-blocking)
      const safeCount = async (collOrQuery: any): Promise<number> => {
        try {
          const snapshot = await getCountFromServer(collOrQuery);
          return snapshot.data().count ?? 0;
        } catch (e) {
          console.warn('[Dashboard] getCountFromServer fallback for query:', e);
          return 0;
        }
      };

      // Query collections safely in parallel using server-side aggregations
      const [
        usersCount,
        customersCount,
        ordersCount,
        pendingOrdersCount,
        postsCount,
        pdfsCount,
        bannersCount,
        distributorsCount,
        newsletterCount,
        brandsCount,
        categoriesCount,
        productsResult
      ] = await Promise.all([
        safeCount(collection(this.firestore, 'users')),
        safeCount(collection(this.firestore, 'customers')),
        safeCount(collection(this.firestore, 'orders')),
        safeCount(query(collection(this.firestore, 'orders'), where('status', 'in', ['pending', 'processing']))),
        safeCount(collection(this.firestore, 'blog_posts')),
        safeCount(collection(this.firestore, 'pdfs')),
        safeCount(collection(this.firestore, 'banners')),
        safeCount(collection(this.firestore, 'distributors')),
        safeCount(collection(this.firestore, 'newsletter')),
        safeCount(collection(this.firestore, 'brands')),
        safeCount(collection(this.firestore, 'categories')),
        // Only products need full doc fetch (44 items) to calculate active/low/out stock
        getDocs(collection(this.firestore, 'products')).catch(err => {
          console.warn('[Dashboard] Products full getDocs failed:', err);
          return null;
        })
      ]);

      // Assign counts
      this.stats.users = Math.max(usersCount, customersCount);
      this.stats.orders = ordersCount;
      this.stats.pendingOrders = pendingOrdersCount;
      this.stats.posts = postsCount;
      this.stats.pdfs = pdfsCount;
      this.stats.banners = bannersCount;
      this.stats.distributors = distributorsCount;
      this.stats.newsletter = newsletterCount;
      this.stats.brands = brandsCount;
      this.stats.categories = categoriesCount;

      if (productsResult) {
        this.stats.products = productsResult.size;
        let activeCount = 0;
        let lowStockCount = 0;
        let outStockCount = 0;

        productsResult.forEach(doc => {
          const product = doc.data();
          if (product['active']) activeCount++;
          // Low stock: In stock AND stockQuantity <= 5
          if (product['inStock'] && (product['stockQuantity'] ?? 0) <= 5 && (product['stockQuantity'] ?? 0) > 0) {
            lowStockCount++;
          }
          // Out of stock: Not in stock OR stockQuantity == 0
          if (!product['inStock'] || (product['stockQuantity'] ?? 0) === 0) {
            outStockCount++;
          }
        });

        this.stats.productsActive = activeCount;
        this.stats.productsLowStock = lowStockCount;
        this.stats.productsOutStock = outStockCount;
      } else {
        // Fallback: get product count safely
        this.stats.products = await safeCount(collection(this.firestore, 'products'));
      }

    } catch (err: any) {
      console.error('❌ Error loading dashboard stats:', err);
      this.error = 'Failed to load some dashboard data.';
    } finally {
      this.isLoading = false;
    }
  }
}
