import axios from 'axios';
import toast from 'react-hot-toast';
import { addToQueue, newRequestId, offlineLabel } from '../offline/queue';
import { loadRead, saveRead } from '../offline/readCache';

const api = axios.create({
  baseURL: process.env.REACT_APP_API_URL || '/api',
  timeout: 30000,
  headers: {
    'Content-Type': 'application/json',
  },
});

// Request Interceptor
api.interceptors.request.use(
  (config) => {
    // Send the login token if there is one
    const token = localStorage.getItem('token');
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    // Entries that can wait offline: one id per entry, so the server saves it only once
    if (offlineLabel(config)) {
      if (!config.headers['X-Request-Id']) config.headers['X-Request-Id'] = newRequestId();
      if (!config.fromQueue) config.timeout = 15000; // slow internet: keep the entry and send it later
    }
    return config;
  },
  (error) => {
    return Promise.reject(error);
  }
);

// Turn a raw Laravel field name into normal words.
// "items.0.cylinder_size_id" -> "Row 1 cylinder weight", "new_customer.phone" -> "phone"
const readableField = (text) =>
  text
    .replace(/\b[a-z_]+\.(\d+)\.([a-z_]+)/g, (_, index, field) => `row ${Number(index) + 1} ${field}`)
    .replace(/\bnew_customer\./g, '')
    .replace(/_id\b/g, '')
    .replace(/([a-z])_([a-z])/g, '$1 $2')
    .replace(/cylinder size( id)?/g, 'cylinder weight');

// Pick a short, normal message to show the user (no field codes or server details)
const friendlyMessage = (error) => {
  // No response at all: server is off or internet is down
  if (!error.response) {
    return error.code === 'ECONNABORTED'
      ? 'The server is taking too long. Please try again.'
      : 'Cannot connect to the server. Please check the connection and try again.';
  }

  const { status, data } = error.response;

  // Validation error: show only the first problem, e.g. "The phone field is required."
  if (status === 422) {
    const firstError = data?.errors && Object.values(data.errors)[0]?.[0];
    return readableField(firstError || data?.message || 'Please check the form and try again.');
  }

  if (status === 404) return data?.message && !data.message.includes('route') ? data.message : 'Record not found.';
  if (status >= 500) return `${data?.message || 'Something went wrong on the server.'} Please try again.`;

  return data?.message || 'Something went wrong. Please try again.';
};

let redirectingToLogin = false;

// Response Interceptor
api.interceptors.response.use(
  (response) => {
    if (response.config.method === 'get') saveRead(response.config, response.data);
    return response.data;
  },
  async (error) => {
    const config = error.config || {};
    if (config.fromQueue) return Promise.reject(error); // handled by offline/sync.js

    const noServer = !error.response || [502, 503, 504].includes(error.response.status);
    if (noServer && config.method === 'get') {
      const saved = await loadRead(config);
      if (saved) return saved;
    }
    const label = offlineLabel(config);
    if (noServer && label) {
      const message = `${label} saved on this device. It will be sent when the internet is back.`;
      addToQueue({ id: config.headers['X-Request-Id'], url: config.url, body: config.data, label });
      // Forms see "offline: true" and do not expect data from the server
      return { status: true, offline: true, message, data: null };
    }
    const isLoginRequest = error.config?.url === '/login';

    // Token missing or expired: forget it and go to the login page (once, even if many requests fail)
    if (error.response?.status === 401 && !isLoginRequest) {
      if (!redirectingToLogin) {
        redirectingToLogin = true;
        // Same keys as utils/authHelper.js (not imported here to avoid a circular import)
        localStorage.removeItem('token');
        localStorage.removeItem('lpg_erp_user');
        toast.error('Your session has ended. Please log in again.');
        window.location.assign('/login');
      }
      return Promise.reject(error);
    }

    // No permission while only loading data (e.g. a list this role cannot see): stay quiet,
    // the page just shows less. Saving or deleting without permission still shows the message.
    const isRead = (error.config?.method || 'get').toLowerCase() === 'get';
    if (error.response?.status === 403 && isRead) {
      return Promise.reject(error);
    }

    toast.error(friendlyMessage(error));
    return Promise.reject(error);
  }
);

export default api;