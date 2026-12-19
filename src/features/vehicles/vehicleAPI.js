import { format, parseISO } from 'date-fns';
import api from '../../api/axiosConfig';

// Backend: /api/vehicles (the vehicles and what is spent on them, not shop cash)
export const vehicleAPI = {
  getAll: () => api.get('/vehicles'),
  getById: (id) => api.get(`/vehicles/show/${id}`),
  create: (data) => api.post('/vehicles/store', data),
  update: (id, data) => api.put(`/vehicles/update/${id}`, data),
  delete: (id) => api.delete(`/vehicles/delete/${id}`),
  addExpense: (vehicleId, data) => api.post(`/vehicles/expenses/store/${vehicleId}`, data),
  updateExpense: (id, data) => api.put(`/vehicles/expenses/update/${id}`, data),
  deleteExpense: (id) => api.delete(`/vehicles/expenses/delete/${id}`),
  // Earnings (jobs). A new one can carry the money received now.
  addIncome: (vehicleId, data) => api.post(`/vehicles/incomes/store/${vehicleId}`, data),
  updateIncome: (id, data) => api.put(`/vehicles/incomes/update/${id}`, data),
  deleteIncome: (id) => api.delete(`/vehicles/incomes/delete/${id}`),
  receive: (incomeId, data) => api.post(`/vehicles/incomes/receive/${incomeId}`, data),
  deleteReceipt: (id) => api.delete(`/vehicles/receipts/delete/${id}`),
};

export const VEHICLE_TYPES = [
  { value: 'truck', label: 'Truck' },
  { value: 'pickup', label: 'Pickup' },
  { value: 'car', label: 'Car' },
  { value: 'bike', label: 'Bike' },
  { value: 'other', label: 'Other' },
];

export const typeLabel = (value) => VEHICLE_TYPES.find((t) => t.value === value)?.label || value;

// tone = color of the badge (see TONE in common/ui)
export const EXPENSE_KINDS = [
  { value: 'fuel', label: 'Petrol / Diesel', tone: 'amber' },
  { value: 'repair', label: 'Repair / Maintenance', tone: 'blue' },
  { value: 'document', label: 'Documents', tone: 'indigo' },
  { value: 'salary', label: 'Driver Salary', tone: 'emerald' },
  { value: 'other', label: 'Other', tone: 'slate' },
];

export const kindInfo = (value) => EXPENSE_KINDS.find((k) => k.value === value) || EXPENSE_KINDS[4];

/** "12 Dec 2026" */
export const dayLabel = (value) => format(parseISO(value), 'd MMM yyyy');

/** "Dec 2026" from "2026-12" */
export const monthLabel = (value) => format(parseISO(`${value}-01`), 'MMM yyyy');

/** One document of the API: how long it is valid, in words */
export const documentText = (d) => {
  if (d.state === 'expired') return `Expired ${Math.abs(d.days_left)} day${Math.abs(d.days_left) === 1 ? '' : 's'} ago`;
  if (d.days_left === 0) return 'Ends today';
  return `${d.days_left} day${d.days_left === 1 ? '' : 's'} left`;
};

export const documentTone = (d) => ({ expired: 'rose', soon: 'amber', ok: 'emerald' }[d.state]);
