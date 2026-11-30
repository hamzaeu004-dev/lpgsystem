// Sales is a parent module. Each sale type gets its own sub-page under /sales/<id>.
// To add a sale type: add an entry here, create its page, and add a <Route path="<id>"> under "sales" in App.js.
const SALES_CATEGORIES = [
  {
    id: 'cylinder',
    label: 'Cylinder Sale',
    path: '/sales/cylinder',
    description: 'Filled cylinders sold to registered customers'
  },
  {
    id: 'gas',
    label: 'Gas Sale',
    path: '/sales/gas',
    description: 'Loose gas sold by kg, walk-in or customer'
  },
  {
    id: 'usage',
    label: 'Cylinder Usage',
    path: '/sales/usage',
    description: 'Shop cylinders emptied for loose gas'
  }
];

export const DEFAULT_SALES_PATH = SALES_CATEGORIES[0].path;

export default SALES_CATEGORIES;
