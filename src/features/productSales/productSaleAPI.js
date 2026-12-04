import api from '../../api/axiosConfig';

// Backend: /api/product-sales (only products sold, started from the Products page)
export const productSaleAPI = {
  create: (data) => api.post('/product-sales/store', data),
  // One bill with branch phone/address and the customer's total balance (for the printed receipt)
  getById: (id) => api.get(`/product-sales/show/${id}`),
};
