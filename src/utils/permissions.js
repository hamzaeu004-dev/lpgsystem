import { getCurrentUser } from './authHelper';

/**
 * Permission checks for the UI (show / hide pages and buttons).
 * The backend always checks again, so this is only for a clean screen.
 * Keys look like "customers.create" (list: lpg-retailer/config/rbac.php).
 */

// Can the logged-in user do this? The owner can do everything.
export const can = (key) => {
  const user = getCurrentUser();
  if (user.is_super_admin) return true;
  return Array.isArray(user.permissions) && user.permissions.includes(key);
};

// True if the user has at least one of the keys
export const canAny = (...keys) => keys.some(can);

export const isOwner = () => Boolean(getCurrentUser().is_super_admin);

// Which permission opens which page (in sidebar order; used by the sidebar, the route guard
// and to find the first page a user may open after login)
export const PAGE_PERMISSIONS = [
  { path: '/dashboard', perm: 'dashboard.view' },
  { path: '/sales/cylinder', perm: 'cylinder-sales.view' },
  { path: '/sales/gas', perm: 'gas-sales.view' },
  { path: '/customers', perm: 'customers.view' },
  { path: '/purchase/lpg', perm: 'gas-purchases.view' },
  { path: '/purchase/cylinders', perm: 'cylinder-purchases.view' },
  { path: '/suppliers', perm: 'suppliers.view' },
  { path: '/cylinders', perm: 'stock.view' },
  { path: '/products', perm: 'products.view' },
  { path: '/milk/sale', perm: 'milk-sales.view' },
  { path: '/milk/customers', perm: 'milk-sales.view' },
  { path: '/milk/purchase', perm: 'milk-purchases.view' },
  { path: '/milk/suppliers', perm: 'milk-purchases.view' },
  { path: '/milk/report', perm: 'milk-purchases.view' },
  { path: '/expense', perm: 'expenses.view' },
  { path: '/cash', perm: 'cash-entries.view' },
  { path: '/shops', perm: 'branches.view' },
  { path: '/committee-collection', perm: 'committees.view' },
  { path: '/owner-ledger', perm: 'owner' },
  { path: '/payroll', perm: 'payroll.view' },
  { path: '/vehicles', perm: 'vehicles.view' },
  { path: '/assets', perm: 'assets.view' },
  { path: '/reports', perm: 'reports.view' },
  { path: '/users', perm: ['users.view', 'roles.view'] },
  { path: '/settings', perm: null }, // everyone
];

// Can the user open this page path?
export const canOpen = (path) => {
  const page = PAGE_PERMISSIONS.find((p) => p.path === path);
  if (!page || page.perm === null) return true;
  if (page.perm === 'owner') return isOwner();
  return Array.isArray(page.perm) ? canAny(...page.perm) : can(page.perm);
};

// First page this user may open (used instead of /dashboard when they cannot see it)
export const firstAllowedPath = () => PAGE_PERMISSIONS.find((p) => canOpen(p.path))?.path || '/settings';
