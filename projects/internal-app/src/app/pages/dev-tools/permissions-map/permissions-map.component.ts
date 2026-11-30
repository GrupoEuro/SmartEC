import { Component } from '@angular/core';
import { CommonModule } from '@angular/common';
import { AppIconComponent } from '../../../shared/components/app-icon/app-icon.component';

interface PermissionRow {
    route: string;
    description: string;
    guard: string;
    roles: Record<string, 'ALLOWED' | 'DENIED' | 'WARNING'>;
    risk?: 'HIGH' | 'MEDIUM' | 'LOW';
}

@Component({
    selector: 'app-permissions-map',
    standalone: true,
    imports: [CommonModule, AppIconComponent],
    templateUrl: './permissions-map.component.html',
    styleUrls: ['./permissions-map.component.css']
})
export class PermissionsMapComponent {

    roles = ['SUPER_ADMIN', 'MANAGER', 'ADMIN', 'MARKETING', 'OPERATIONS', 'SUPPORT', 'EDITOR', 'CUSTOMER'];

    matrix: PermissionRow[] = [
        {
            route: '/admin',
            description: 'Admin Portal Root',
            guard: 'adminGuard',
            roles: {
                'SUPER_ADMIN': 'ALLOWED',
                'MANAGER': 'ALLOWED',
                'ADMIN': 'ALLOWED',
                'MARKETING': 'DENIED',
                'OPERATIONS': 'ALLOWED',
                'SUPPORT': 'DENIED',
                'EDITOR': 'ALLOWED',
                'CUSTOMER': 'DENIED'
            },
            risk: 'HIGH'
        },
        {
            route: '/admin/users',
            description: 'User Management',
            guard: 'roleGuard',
            roles: {
                'SUPER_ADMIN': 'ALLOWED',
                'MANAGER': 'DENIED',
                'ADMIN': 'DENIED',
                'MARKETING': 'DENIED',
                'OPERATIONS': 'DENIED',
                'SUPPORT': 'DENIED',
                'EDITOR': 'DENIED',
                'CUSTOMER': 'DENIED'
            }
        },
        {
            route: '/admin/settings',
            description: 'Website & WhatsApp Settings',
            guard: 'roleGuard',
            roles: {
                'SUPER_ADMIN': 'ALLOWED',
                'MANAGER': 'ALLOWED',
                'ADMIN': 'ALLOWED',
                'MARKETING': 'DENIED',
                'OPERATIONS': 'DENIED',
                'SUPPORT': 'DENIED',
                'EDITOR': 'DENIED',
                'CUSTOMER': 'DENIED'
            }
        },
        {
            route: '/marketing',
            description: 'Marketing Hub (9 Sub-Portals)',
            guard: 'marketingGuard',
            roles: {
                'SUPER_ADMIN': 'ALLOWED',
                'MANAGER': 'ALLOWED',
                'ADMIN': 'ALLOWED',
                'MARKETING': 'ALLOWED',
                'OPERATIONS': 'DENIED',
                'SUPPORT': 'DENIED',
                'EDITOR': 'DENIED',
                'CUSTOMER': 'DENIED'
            }
        },
        {
            route: '/customer-care',
            description: 'Customer Care Portal (Inbox, Appointments, Warranties)',
            guard: 'customerCareGuard',
            roles: {
                'SUPER_ADMIN': 'ALLOWED',
                'MANAGER': 'ALLOWED',
                'ADMIN': 'ALLOWED',
                'MARKETING': 'DENIED',
                'OPERATIONS': 'ALLOWED',
                'SUPPORT': 'ALLOWED',
                'EDITOR': 'DENIED',
                'CUSTOMER': 'DENIED'
            }
        },
        {
            route: '/operations',
            description: 'Operations Portal',
            guard: 'operationsGuard',
            roles: {
                'SUPER_ADMIN': 'ALLOWED',
                'MANAGER': 'DENIED',
                'ADMIN': 'ALLOWED',
                'MARKETING': 'DENIED',
                'OPERATIONS': 'ALLOWED',
                'SUPPORT': 'DENIED',
                'EDITOR': 'DENIED',
                'CUSTOMER': 'DENIED'
            }
        },
        {
            route: '/command-center',
            description: 'Command Center',
            guard: 'commandCenterGuard',
            roles: {
                'SUPER_ADMIN': 'ALLOWED',
                'MANAGER': 'ALLOWED',
                'ADMIN': 'DENIED',
                'MARKETING': 'DENIED',
                'OPERATIONS': 'DENIED',
                'SUPPORT': 'DENIED',
                'EDITOR': 'DENIED',
                'CUSTOMER': 'DENIED'
            }
        },
        {
            route: '/dev-tools',
            description: 'Developer Tools',
            guard: 'devModeGuard',
            roles: {
                'SUPER_ADMIN': 'ALLOWED',
                'MANAGER': 'ALLOWED',
                'ADMIN': 'ALLOWED',
                'MARKETING': 'ALLOWED',
                'OPERATIONS': 'ALLOWED',
                'SUPPORT': 'ALLOWED',
                'EDITOR': 'ALLOWED',
                'CUSTOMER': 'WARNING' // Auth only check
            },
            risk: 'MEDIUM'
        },
        {
            route: '/catalog',
            description: 'Public Catalog',
            guard: '-',
            roles: {
                'SUPER_ADMIN': 'ALLOWED',
                'MANAGER': 'ALLOWED',
                'ADMIN': 'ALLOWED',
                'MARKETING': 'ALLOWED',
                'OPERATIONS': 'ALLOWED',
                'SUPPORT': 'ALLOWED',
                'EDITOR': 'ALLOWED',
                'CUSTOMER': 'ALLOWED' // Public
            }
        }
    ];

    getIcon(status: 'ALLOWED' | 'DENIED' | 'WARNING'): string {
        switch (status) {
            case 'ALLOWED': return 'check-circle';
            case 'DENIED': return 'x-circle';
            case 'WARNING': return 'alert-triangle';
        }
    }

    getColor(status: 'ALLOWED' | 'DENIED' | 'WARNING'): string {
        switch (status) {
            case 'ALLOWED': return 'text-emerald-500';
            case 'DENIED': return 'text-gray-300 opacity-30';
            case 'WARNING': return 'text-amber-500';
        }
    }
}
