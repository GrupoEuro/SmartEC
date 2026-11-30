export interface RouteNode {
    path: string;
    label: string;
    icon?: string;
    type: 'public' | 'admin' | 'ops' | 'dev' | 'system' | 'marketing' | 'support';
    description?: string;
    children?: RouteNode[];
}

export const APP_MAP: RouteNode[] = [
    {
        path: '/',
        label: 'Storefront (Public App)',
        type: 'public',
        icon: 'globe',
        description: 'Main entry point for customers (Storefront SPA)',
        children: [
            { path: '', label: 'Home V3', type: 'public', icon: 'home' },
            { path: 'catalog', label: 'Product Catalog V2', type: 'public', icon: 'shopping-bag' },
            { path: 'product/:slug', label: 'Product Detail', type: 'public', icon: 'tag' },
            { path: 'praxis', label: 'Praxis Brand Hub', type: 'public', icon: 'award' },
            { path: 'cart', label: 'Shopping Cart', type: 'public', icon: 'shopping-cart' },
            { path: 'checkout', label: 'Checkout Flow', type: 'public', icon: 'credit-card' },
            { path: 'account', label: 'Customer Account', type: 'public', icon: 'user' },
            { path: 'garantias', label: 'Warranty Registration', type: 'public', icon: 'shield' },
            { path: 'blog', label: 'Blog & Guides', type: 'public', icon: 'book-open' }
        ]
    },
    {
        path: '/marketing',
        label: 'Marketing Hub',
        type: 'marketing',
        icon: 'trending-up',
        description: 'Full-funnel attribution, campaigns, QR studio, search demand & RFM retention',
        children: [
            { path: 'dashboard', label: 'Marketing Overview & Funnel', type: 'marketing', icon: 'bar-chart-2' },
            { path: 'campaigns', label: 'Campaigns & Ad Spend', type: 'marketing', icon: 'megaphone' },
            { path: 'coupons', label: 'Coupons & QR Print Studio', type: 'marketing', icon: 'tag' },
            { path: 'attribution', label: 'Multi-Touch Attribution & ROAS', type: 'marketing', icon: 'pie-chart' },
            { path: 'ai-analytics', label: 'AI Referrals & Chat Analytics', type: 'marketing', icon: 'cpu' },
            { path: 'whatsapp', label: 'WhatsApp Engagement', type: 'marketing', icon: 'message-circle' },
            { path: 'abandoned-carts', label: 'Abandoned Carts Recovery', type: 'marketing', icon: 'shopping-cart' },
            { path: 'busquedas', label: 'Search, Tire Demand & SEO', type: 'marketing', icon: 'search' },
            { path: 'segments', label: 'RFM & Cohort Retention', type: 'marketing', icon: 'users' }
        ]
    },
    {
        path: '/customer-care',
        label: 'Customer Care Portal',
        type: 'support',
        icon: 'headphones',
        description: 'Omnichannel inbox, service appointments & warranty claims',
        children: [
            { path: 'inbox', label: 'Omnichannel Inbox', type: 'support', icon: 'message-square' },
            { path: 'appointments', label: 'Service Appointments', type: 'support', icon: 'calendar' },
            { path: 'warranties', label: 'Warranty Management', type: 'support', icon: 'shield' }
        ]
    },
    {
        path: '/command-center',
        label: 'Command Center',
        type: 'system',
        icon: 'cpu',
        description: 'Executive BI & Real-time Analytics Suite',
        children: [
            { path: 'dashboard', label: 'Mission Control', type: 'system', icon: 'activity' },
            { path: 'financials', label: 'Financial Performance', type: 'system', icon: 'dollar-sign' },
            { path: 'sales-analytics', label: 'Sales Analytics', type: 'system', icon: 'trending-up' },
            { path: 'inventory-analytics', label: 'Inventory Intelligence', type: 'system', icon: 'box' },
            { path: 'customer-insights', label: 'Customer Insights', type: 'system', icon: 'users' },
            { path: 'operational-metrics', label: 'Operational Metrics', type: 'system', icon: 'bar-chart-2' },
            { path: 'income-statement', label: 'Income Statement (P&L)', type: 'system', icon: 'file-text' },
            { path: 'expenses', label: 'Expense Management', type: 'system', icon: 'credit-card' }
        ]
    },
    {
        path: '/operations',
        label: 'Operations Portal',
        type: 'ops',
        icon: 'package',
        description: 'Order fulfillment, warehouse & inventory management',
        children: [
            { path: 'dashboard', label: 'Ops Dashboard', type: 'ops', icon: 'clipboard' },
            {
                path: 'orders',
                label: 'Order Queue',
                type: 'ops',
                icon: 'list',
                children: [
                    { path: ':id', label: 'Fulfillment Detail', type: 'ops', icon: 'check-square' }
                ]
            },
            { path: 'inventory', label: 'Inventory Lookup', type: 'ops', icon: 'search' },
            { path: 'Kardex', label: 'Kardex (Ledger)', type: 'ops', icon: 'book' },
            { path: 'procurement', label: 'Procurement (PO)', type: 'ops', icon: 'ShoppingBag' },
            { path: 'receiving', label: 'Warehouse Receiving', type: 'ops', icon: 'download' },
            { path: 'Cycle Counting', label: 'Cycle Counting', type: 'ops', icon: 'refresh-cw' },
            { path: 'locations', label: 'Bin Management', type: 'ops', icon: 'grid' },
            { path: 'warehouses', label: 'Visual Warehouse', type: 'ops', icon: 'map' },
            { path: 'Locator', label: 'Product Locator', type: 'ops', icon: 'compass' },
            { path: 'pricing-grid', label: 'Smart Pricing Grid', type: 'ops', icon: 'dollar-sign' },
            { path: 'promotions', label: 'Promotions Manager', type: 'ops', icon: 'percent' },
            { path: 'warranties', label: 'Ops Warranties', type: 'ops', icon: 'shield' }
        ]
    },
    {
        path: '/admin',
        label: 'Admin Panel',
        type: 'admin',
        icon: 'shield',
        description: 'Content management, catalog & system configuration',
        children: [
            { path: 'dashboard', label: 'Overview', type: 'admin', icon: 'grid' },
            {
                path: 'products',
                label: 'Products',
                type: 'admin',
                icon: 'box',
                children: [
                    { path: 'new', label: 'Create Product', type: 'admin', icon: 'plus' },
                    { path: 'edit/:id', label: 'Edit Product', type: 'admin', icon: 'edit' }
                ]
            },
            { path: 'kits', label: 'Product Kits', type: 'admin', icon: 'layers' },
            { path: 'categories', label: 'Categories', type: 'admin', icon: 'folder' },
            { path: 'brands', label: 'Brands', type: 'admin', icon: 'award' },
            { path: 'coupons', label: 'Coupons', type: 'admin', icon: 'tag' },
            { path: 'banners', label: 'Banners', type: 'admin', icon: 'image' },
            { path: 'distributors', label: 'Distributors (B2B)', type: 'admin', icon: 'truck' },
            { path: 'customers', label: 'Customers CRM', type: 'admin', icon: 'users' },
            { path: 'users', label: 'Staff & Roles', type: 'admin', icon: 'user-check' },
            { path: 'logs', label: 'Audit Logs', type: 'admin', icon: 'list' },
            { path: 'settings', label: 'Website & WhatsApp Settings', type: 'admin', icon: 'settings' },
            { path: 'integrations', label: 'ERP & Webhooks', type: 'admin', icon: 'link' }
        ]
    },
    {
        path: '/dev-tools',
        label: 'Developer Console',
        type: 'dev',
        icon: 'terminal',
        description: 'System diagnostics, schema explorer, i18n studio & utilities',
        children: [
            { path: 'config', label: 'System Doctor', type: 'dev', icon: 'activity' },
            { path: 'backlog', label: 'Actionable Backlog', type: 'dev', icon: 'check-square' },
            { path: 'data-seeder', label: 'Data Tools & Seeder', type: 'dev', icon: 'database' },
            { path: 'meli-reconciliator', label: 'MeLi Reconciliator', type: 'dev', icon: 'refresh-cw' },
            { path: 'i18n', label: 'i18n Translation Studio', type: 'dev', icon: 'globe' },
            { path: 'database', label: 'Database Outlook & ERD', type: 'dev', icon: 'hard-drive' },
            { path: 'permissions', label: 'Permissions Matrix', type: 'dev', icon: 'shield' },
            { path: 'routes', label: 'Route Visualizer', type: 'dev', icon: 'git-branch' },
            { path: 'stats', label: 'Project Vitality', type: 'dev', icon: 'pie-chart' }
        ]
    }
];
