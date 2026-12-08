// Milk is a parent module (separate from gas). Each page is under /milk/<id>; routes are in App.js.
const MILK_CATEGORIES = [
  { id: 'sale', label: 'Milk Sale', path: '/milk/sale' },
  { id: 'customers', label: 'Milk Customers', path: '/milk/customers' },
  { id: 'purchase', label: 'Milk Purchase', path: '/milk/purchase' },
  { id: 'suppliers', label: 'Milk Suppliers', path: '/milk/suppliers' },
  { id: 'report', label: 'Milk Report', path: '/milk/report' },
];

export const DEFAULT_MILK_PATH = MILK_CATEGORIES[0].path;

export default MILK_CATEGORIES;
