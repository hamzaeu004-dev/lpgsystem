import api from '../api/axiosConfig';
import { clearReads } from '../offline/readCache';

// The login token and the logged-in user are kept in the browser after login.
// The token is sent to the API on every request (see api/axiosConfig.js).
export const TOKEN_KEY = 'token';
export const USER_KEY = 'lpg_erp_user';

export const getToken = () => localStorage.getItem(TOKEN_KEY);

export const isLoggedIn = () => Boolean(getToken());

export const getCurrentUser = () => {
  try {
    return JSON.parse(localStorage.getItem(USER_KEY)) || { name: 'User', role: 'Admin' };
  } catch {
    return { name: 'User', role: 'Admin' };
  }
};

// Remove the saved login (used on logout)
export const clearLogin = () => {
  localStorage.removeItem(TOKEN_KEY);
  localStorage.removeItem(USER_KEY);
  clearReads(); // saved lists of this user (waiting entries stay until they are sent)
};

// Ask the backend for a token. Wrong email/password -> the API error toast is shown and this throws.
export const loginUser = async (email, password) => {
  const res = await api.post('/login', { email: email.trim(), password });
  localStorage.setItem(TOKEN_KEY, res.data.token);
  localStorage.setItem(USER_KEY, JSON.stringify(res.data.user));
  return res.data.user;
};

// Get the user again from the server (fresh role, branch and permissions) and save it.
// Called when the app opens, so permission changes made by the owner show up after a refresh.
export const refreshCurrentUser = async () => {
  const res = await api.get('/me');
  localStorage.setItem(USER_KEY, JSON.stringify(res.data));
  return res.data;
};

// Tell the backend to cancel the token, then forget it here (even if the request fails)
export const logoutUser = async () => {
  try {
    await api.post('/logout');
  } catch {
    // token may already be expired; nothing else to do
  } finally {
    clearLogin();
  }
};
