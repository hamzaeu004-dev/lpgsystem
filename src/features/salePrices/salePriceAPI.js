import { useEffect, useState } from 'react';
import api from '../../api/axiosConfig';

// Backend: /api/sale-prices (one price for every branch)
export const salePriceAPI = {
  getAll: () => api.get('/sale-prices'),           // with purchase cost and history
  getCurrent: () => api.get('/sale-prices/current'), // only the prices, for the sale forms
  save: (prices) => api.post('/sale-prices/store', { prices }), // [{ cylinder_size_id (null = gas per kg), price }]
};

/** Prices for a sale form: { gas_per_kg, cylinders: { sizeId: price } }. null while loading or if it failed. */
export const useSalePrices = () => {
  const [prices, setPrices] = useState(null);
  useEffect(() => {
    let active = true;
    salePriceAPI
      .getCurrent()
      .then((res) => active && setPrices(res.data))
      .catch(() => {}); // the rate can still be typed
    return () => {
      active = false;
    };
  }, []);
  return prices;
};
