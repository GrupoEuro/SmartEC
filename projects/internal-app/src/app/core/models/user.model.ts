export type UserRole =
    | 'SUPER_ADMIN'    // Full access to everything
    | 'MANAGER'        // Command Center + read-only elsewhere
    | 'ADMIN'          // Admin Panel only
    | 'OPERATIONS'     // Operations Portal only
    | 'EDITOR'         // Content management
    | 'CUSTOMER';      // Public site users

export interface CustomerStats {
    totalOrders: number;
    totalSpend: number;
    lastOrderDate?: any; // Timestamp
    averageOrderValue: number;
    pendingBalance?: number; // Total outstanding debt from unpaid or partially paid orders
}

export interface CustomerNote {
    id?: string;
    text: string;
    authorId: string;
    authorName: string;
    createdAt: any; // Timestamp
}

export interface TaxInfo {
    rfc: string;                  // Registro Federal de Contribuyentes
    legalName: string;            // Razón Social / Nombre Fiscal
    fiscalRegime: string;         // Régimen Fiscal (e.g., 601)
    fiscalZip: string;            // Código Postal Fiscal 
    cfdiUse: string;              // Uso de CFDI (e.g., G03)
    email?: string;               // Correo electrónico de facturación
    csfUrl?: string;              // Optional: URL to uploaded PDF Constancia SAT
    constanciaFiscalUrl?: string; // Legacy alias
    csfFileName?: string;         // Optional: File name of uploaded CSF PDF
    csfUploadedAt?: any;          // Optional: Timestamp of CSF upload
    updatedAt?: any;              // Optional: Timestamp of last update
}

export interface PortalDefinition {
    id: string;
    title: string;
    description: string;
    icon: string;
    route: string;
    defaultRoles: UserRole[];
}

export const PORTAL_DEFINITIONS: PortalDefinition[] = [
    {
        id: 'command-center',
        title: 'Centro de Control',
        description: 'Ventas globales, analytics y KPIs principales',
        icon: 'hub',
        route: '/command-center',
        defaultRoles: ['SUPER_ADMIN', 'MANAGER']
    },
    {
        id: 'operations',
        title: 'Operaciones e Inventarios',
        description: 'Gestión de órdenes, almacén, compras y precios',
        icon: 'inventory_2',
        route: '/operations',
        defaultRoles: ['SUPER_ADMIN', 'OPERATIONS', 'MANAGER']
    },
    {
        id: 'admin',
        title: 'Panel de Administración',
        description: 'Usuarios, productos, tienda web y configuración',
        icon: 'admin_panel_settings',
        route: '/admin/dashboard',
        defaultRoles: ['SUPER_ADMIN', 'ADMIN']
    },
    {
        id: 'marketing',
        title: 'Marketing y Campañas',
        description: 'Campañas, promociones, cupones y carritos abandonados',
        icon: 'megaphone',
        route: '/marketing/dashboard',
        defaultRoles: ['SUPER_ADMIN', 'ADMIN', 'MANAGER']
    },
    {
        id: 'customer-care',
        title: 'Atención al Cliente',
        description: 'Inbox unificado de WhatsApp, Instagram, Telegram y Email',
        icon: 'support_agent',
        route: '/customer-care/inbox',
        defaultRoles: ['SUPER_ADMIN', 'ADMIN', 'MANAGER']
    },
    {
        id: 'help',
        title: 'Capacitación y Ayuda',
        description: 'Manuales de usuario, documentación y guías',
        icon: 'school',
        route: '/help',
        defaultRoles: ['SUPER_ADMIN', 'MANAGER', 'OPERATIONS', 'ADMIN', 'EDITOR']
    },
    {
        id: 'dev-tools',
        title: 'Herramientas Dev',
        description: 'Configuración técnica y utilidades del sistema',
        icon: 'terminal',
        route: '/dev-tools',
        defaultRoles: ['SUPER_ADMIN']
    }
];

export interface UserProfile {
    uid: string;
    email: string;
    displayName?: string;
    photoURL?: string;
    role: UserRole;
    isActive: boolean;
    allowedPortals?: string[]; // Custom granular portal permissions
    createdAt: any; // Timestamp
    lastLogin?: any; // Timestamp

    // CRM
    stats?: CustomerStats;
    phone?: string;
    taxInfo?: TaxInfo; // SAT / Invoicing Data
    shippingAddress?: any; // To be typed rigidly later if needed

    // Persistent UI Preferences (synced across devices & sessions)
    uiPreferences?: {
        opsSidebarWidth?: number;
        opsSidebarCollapsed?: boolean;
        opsExpandedSections?: string[];
        ccSidebarWidth?: number;
        ccSidebarCollapsed?: boolean;
        ccExpandedSections?: string[];
    };
}
