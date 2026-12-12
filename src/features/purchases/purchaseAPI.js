import { useEffect, useRef } from 'react';
import api from '../../api/axiosConfig';

// Backend: /api/purchases (gas refill from the plant)
export const purchaseAPI = {
  getAll: () => api.get('/purchases'),
  create: (data) => api.post('/purchases/store', data),
  update: (id, data) => api.put(`/purchases/update/${id}`, data),
  delete: (id) => api.delete(`/purchases/delete/${id}`),
  // Admin sets the price of stock saved without a price
  setPrice: (id, data) => api.post(`/purchases/set-price/${id}`, data),
  // params: { branch_id, type: 'refill' | 'new_cylinder' }
  nextNumber: (params) => api.get('/purchases/next-number', { params }),

  // New cylinders bought (filled or empty): /api/cylinder-purchases
  getAllCylinder: () => api.get('/cylinder-purchases'),
  createCylinder: (data) => api.post('/cylinder-purchases/store', data),
  updateCylinder: (id, data) => api.put(`/cylinder-purchases/update/${id}`, data),
  deleteCylinder: (id) => api.delete(`/cylinder-purchases/delete/${id}`),
  setCylinderPrice: (id, data) => api.post(`/cylinder-purchases/set-price/${id}`, data),
};

/**
 * Fills the invoice box of a new purchase with the branch's next number (again when the branch changes).
 * A number the user typed is kept. Returns a function: true when the box still has the number we filled in,
 * so the form sends nothing and the server picks the number (no clash if two purchases are saved together).
 */
export const useAutoInvoice = (type, branchId, enabled, setInvoice) => {
  const filled = useRef('');

  useEffect(() => {
    if (!enabled || !branchId) return undefined;
    let active = true;
    purchaseAPI.nextNumber({ type, branch_id: branchId })
      .then((res) => {
        if (!active) return;
        const previous = filled.current;
        filled.current = res.data.invoice_number;
        setInvoice((current) => (!current.trim() || current === previous ? res.data.invoice_number : current));
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [type, branchId, enabled, setInvoice]);

  return (value) => value === filled.current;
};
