import { format } from 'date-fns';

export const formatDate = (date) => {
  if (!date) return '-';
  return format(new Date(date), 'dd/MM/yyyy hh:mm a');
};

// Money as "Rs 39,100" (up to 2 decimals). Empty / invalid values show as Rs 0.
export const formatCurrency = (amount) => {
  const value = Number(amount);
  return new Intl.NumberFormat('en-PK', {
    style: 'currency',
    currency: 'PKR',
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  }).format(Number.isFinite(value) ? value : 0);
};

export const generateId = () => {
  return `LPG-${Date.now()}-${Math.random().toString(36).substr(2, 4)}`;
};

export const getStatusBadge = (status) => {
  const badges = {
    stock: 'bg-green-100 text-green-800',
    market: 'bg-yellow-100 text-yellow-800',
    customer: 'bg-blue-100 text-blue-800',
  };
  return badges[status] || 'bg-gray-100 text-gray-800';
};
// Cylinders as text, e.g. "2 × Domestic 11.8kg R20, 1 × 45kg R22"
export const cylinderList = (list = []) =>
  (list || [])
    // Add the weight only when the size name does not already have it ("Domestic 11.8kg" vs "15kg")
    .map((c) => `${c.quantity} × ${/\d/.test(c.cylinder_size || '') ? c.cylinder_size : `${c.cylinder_size} ${c.weight}kg`} R${c.regulator_number}`)
    .join(', ');
