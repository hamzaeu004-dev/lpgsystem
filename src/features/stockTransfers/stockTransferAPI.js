import api from '../../api/axiosConfig';

// Backend: /api/stock-transfers (cylinders from one branch to another)
export const stockTransferAPI = {
  // params: { branch_id, waiting: 1 } - waiting = only those this user can receive now
  getAll: (params) => api.get('/stock-transfers', { params }),
  send: (data) => api.post('/stock-transfers/store', data),
  // action: 'receive' | 'reject' (receiving branch) | 'cancel' (sending branch)
  close: (action, id) => api.post(`/stock-transfers/${action}/${id}`),
};

// Tell the bell to reload after a transfer changes
export const TRANSFER_CHANGED = 'transfer:changed';
export const notifyTransferChanged = () => window.dispatchEvent(new Event(TRANSFER_CHANGED));

// "Domestic 11.8 kg", but just "15kg" when the name already has the weight in it
export const sizeLabel = (name, weight) => (/\d/.test(name || '') ? name : `${name || 'Cylinder'} ${Number(weight)} kg`);

// "2 x Domestic 11.8 kg (reg 22), filled"
export const transferLabel = (t) =>
  `${t.quantity} x ${sizeLabel(t.cylinder_size?.name, t.cylinder_size?.weight)} (reg ${t.regulator_number}), ${t.condition}`;
