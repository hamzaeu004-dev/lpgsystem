export const BUSINESS_NAME = 'Binsuleman Enterprise';

// Payment methods accepted by the backend (value = what the API expects)
export const PAYMENT_METHODS = [
  { value: 'cash', label: 'Cash' },
  { value: 'bank_transfer', label: 'Bank Transfer' },
  { value: 'cheque', label: 'Cheque' },
  { value: 'jazzcash', label: 'JazzCash' },
  { value: 'easypaisa', label: 'Easypaisa' },
];
// Suggested expense categories (the user can also type a new one)
export const EXPENSE_CATEGORIES = [
  'Transport & Fuel',
  'Staff Salary & Wages',
  'Utilities & Bills',
  'Tea & Refreshments',
  'Maintenance & Repair',
  'Shop & Depot Rent',
  'Government & License Fees',
  'Miscellaneous',
];

// Regulator numbers: add a new one here and every form shows it (the server list is Stock::REGULATORS)
export const CUSTOMER_TYPES = [
  { value: 'domestic', label: 'Domestic', long: 'Domestic (Home)' },
  { value: 'commercial', label: 'Commercial', long: 'Commercial (Shop)' },
  { value: 'parchun', label: 'Parchun', long: 'Parchun (Loose gas)' },
];
export const customerTypeLabel = (type) => CUSTOMER_TYPES.find((t) => t.value === type)?.label || 'Domestic';

export const REGULATORS = [20, 21, 22];
