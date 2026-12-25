import { cylinderSaleAPI } from '../../features/cylinderSales/cylinderSaleAPI';
import { gasSaleAPI } from '../../features/gasSales/gasSaleAPI';
import { productSaleAPI } from '../../features/productSales/productSaleAPI';

// "Domestic 11.8kg", but just "15kg" when the size name already has the weight in it
const sizeLabel = (name, weight) => {
  const kg = `${Number(weight)}kg`;
  if (!name) return kg;
  return name.replace(/\s/g, '').toLowerCase().includes(kg.toLowerCase()) ? name : `${name} ${kg}`;
};

// Products sold on the same bill (pipe, regulator etc.), printed after the gas / cylinder lines
const productLines = (s) =>
  (s.product_items || []).map((p) => ({
    key: `p-${p.id}`,
    name: p.product?.name || 'Product',
    note: null,
    qty: p.quantity,
    rate: p.rate,
    total: p.total_price,
  }));

// Optional service / repair charges on the bill, printed as the last line
const serviceLines = (s) =>
  Number(s.service_charges) > 0
    ? [{ key: 'service', name: 'Service Charges', note: s.service_note || null, qty: 1, rate: s.service_charges, total: s.service_charges }]
    : [];

/**
 * One bill in the same shape for every kind of sale (used by the receipt and the customer message).
 * type: 'cylinder' | 'gas' | 'product'
 */
export const loadSaleBill = async (type, saleId) => ({ ...(await readBill(type, saleId)), type });

const readBill = async (type, saleId) => {
  const api = { gas: gasSaleAPI, product: productSaleAPI }[type] || cylinderSaleAPI;
  const d = (await api.getById(saleId)).data;

  if (type === 'product') {
    const s = d.product_sale;
    return {
      sale: s,
      paid: s.paid_amount,
      due: d.due_amount,
      method: s.payment_method,
      balance: d.customer_balance,
      pendingEmpties: 0,
      items: productLines(s),
    };
  } else if (type === 'gas') {
    const s = d.gas_sale;
    return {
      sale: s,
      paid: s.paid_amount,
      due: d.due_amount,
      method: s.payment_method,
      balance: d.customer_balance,
      pendingEmpties: 0,
      items: [
        // No gas line on a products-only bill (0 kg)
        ...(Number(s.quantity_kg) > 0
          ? [{ key: 'gas', name: 'LPG Gas', note: null, qty: `${Number(s.quantity_kg)}kg`, rate: s.rate, total: Number(s.total_amount) + Number(s.discount || 0) - Number(s.products_amount || 0) - Number(s.service_charges || 0) }]
          : []),
        ...productLines(s),
        ...serviceLines(s),
      ],
    };
  } else {
    const s = d.sale;
    return {
      sale: s,
      paid: d.summary.paid_amount,
      due: d.summary.due_amount,
      method: s.payment?.payment_method,
      balance: d.customer_balance,
      pendingEmpties: d.summary.pending_empties,
      items: s.items.map((i) => ({
        key: i.id,
        name: `${sizeLabel(i.cylinder_size?.name, i.weight)} Cylinder`,
        note: [
          `Reg ${i.regulator_number}`,
          i.sale_for === 'shop' ? 'Commercial' : 'Domestic',
          `Empty returned ${i.empty_returned}/${i.quantity}`,
        ].join(' | '),
        qty: i.quantity,
        // Price of one cylinder (also correct for per-kg sales)
        rate: Number(i.total_price) / (Number(i.quantity) || 1),
        total: i.total_price,
      })).concat(productLines(s), serviceLines(s)),
    };
  }
};
