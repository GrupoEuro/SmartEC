export interface AdminLog {
    id?: string;
    action: 'CREATE' | 'UPDATE' | 'DELETE' | 'LOGIN' | 'LOGOUT' | 'REGISTER' | 'UNAUTHORIZED' | 'PAGE_VIEW' | 'ROUTE_LEAVE';
    module: 'BANNER' | 'BLOG' | 'AUTH' | 'SECURITY' | 'PRICING' | 'NAV' | 'PRODUCTS' | 'ORDERS' | 'CUSTOMERS' | 'CATALOG' | 'MARKETING' | 'SYSTEM';
    portal?: 'admin' | 'operations' | 'marketing' | 'customer-care' | 'command-center' | 'system';
    path?: string;
    previousPath?: string;
    timeSpentSeconds?: number;
    targetId?: string;
    details: string;
    timestamp: Date;
    userEmail: string;
    userId: string;
    userName?: string;
    displayName?: string;
    ipAddress?: string;
}
