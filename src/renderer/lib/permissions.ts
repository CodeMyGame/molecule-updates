export interface PermissionUser {
  role?: string;
  permissions?: string[];
}

const ROLE_DEFAULT_PERMISSIONS: Record<string, string[]> = {
  admin: ['*'],
  manager: [
    'orders.*', 'menu.*', 'staff.view', 'reports.*', 'inventory.*',
    'tables.*', 'customers.*', 'payments.*', 'day_session.*', 'settings.view',
  ],
  cashier: [
    'orders.*', 'payments.*', 'customers.*', 'tables.view',
    'menu.view', 'day_session.open', 'day_session.close',
  ],
  waiter: [
    'orders.create', 'orders.update', 'orders.view',
    'tables.view', 'tables.update', 'menu.view', 'customers.view',
  ],
  chef: [
    'orders.view', 'kots.view', 'kots.update', 'menu.view', 'inventory.view',
  ],
};

function getEffectivePermissions(user: PermissionUser | null | undefined): string[] {
  if (!user) return [];
  if (Array.isArray(user.permissions) && user.permissions.length > 0) {
    return user.permissions;
  }
  const roleKey = (user.role || '').toLowerCase();
  return ROLE_DEFAULT_PERMISSIONS[roleKey] ?? [];
}

/**
 * Checks whether a user has at least one of the required permissions.
 * Supports `*` (all) and `module.*` wildcards.
 */
export function hasPermission(
  user: PermissionUser | null | undefined,
  required: string | string[],
): boolean {
  if (!user) return false;
  if ((user.role || '').toLowerCase() === 'admin') return true;

  const perms = getEffectivePermissions(user);
  if (perms.includes('*')) return true;

  const requiredList = Array.isArray(required) ? required : [required];
  return requiredList.some((req) => {
    if (perms.includes(req)) return true;
    const [mod] = req.split('.');
    return Boolean(mod && perms.includes(`${mod}.*`));
  });
}

export const ROUTE_PERMISSIONS: Record<string, string[]> = {
  '/billing': ['orders.*', 'orders.create', 'orders.view', 'payments.*'],
  '/tables': ['tables.*', 'tables.view', 'tables.update'],
  '/kitchen': ['kots.*', 'kots.view', 'kots.update'],
  '/menu': ['menu.*'],
  '/qr-menu': ['menu.*'],
  '/inventory': ['inventory.*', 'inventory.view'],
  '/customers': ['customers.*', 'customers.view'],
  '/staff': ['staff.*', 'staff.view'],
  '/reports': ['reports.*', 'reports.view'],
  '/settings': ['settings.*', 'settings.view'],
};

const FALLBACK_ROUTE_ORDER = [
  '/billing',
  '/tables',
  '/kitchen',
  '/menu',
  '/inventory',
  '/customers',
  '/reports',
  '/staff',
  '/settings',
];

export function canAccessRoute(user: PermissionUser | null | undefined, path: string): boolean {
  const req = ROUTE_PERMISSIONS[path];
  if (!req) return true;
  return hasPermission(user, req);
}

export function getDefaultRouteForUser(user: PermissionUser | null | undefined): string {
  for (const path of FALLBACK_ROUTE_ORDER) {
    if (canAccessRoute(user, path)) return path;
  }
  return '/billing';
}
