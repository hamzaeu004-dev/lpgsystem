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

// Cylinders as text, e.g. "2 × Domestic 11.8kg R20, 1 × 45kg R22"
export const cylinderList = (list = []) =>
  (list || [])
    // Add the weight only when the size name does not already have it ("Domestic 11.8kg" vs "15kg")
    .map((c) => `${c.quantity} × ${/\d/.test(c.cylinder_size || '') ? c.cylinder_size : `${c.cylinder_size} ${c.weight}kg`} R${c.regulator_number}`)
    .join(', ');
