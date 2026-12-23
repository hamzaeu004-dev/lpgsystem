// Entries made without internet. They wait here (in this browser) and are sent later.
import { USER_KEY } from '../utils/authHelper';

const STORE = 'lpg_offline_queue';
const CHANGED = 'offline-queue-changed';

// Only these entries may be saved without internet: [address, name shown to the user]
const ALLOWED = [
  [/^\/sales\/store$/, 'Cylinder sale'],
  [/^\/gas-sales\/store$/, 'Gas sale'],
  [/^\/product-sales\/store$/, 'Product sale'],
  [/^\/customer-payments\/store$/, 'Customer payment'],
  [/^\/customers\/store$/, 'New customer'],
  [/^\/expenses\/store$/, 'Expense'],
  [/^\/cash-entries\/store$/, 'Cash in / out'],
  [/^\/committees\/collect-many\/\d+$/, 'Committee qist'],
  [/^\/milk\/(sale|purchase)s\/store$/, 'Milk entry'],
];

export const offlineLabel = (config) =>
  (config?.method === 'post' ? ALLOWED.find(([path]) => path.test(config.url))?.[1] : undefined);

export const newRequestId = () =>
  (window.crypto?.randomUUID ? window.crypto.randomUUID() : `${Date.now()}-${Math.random().toString(36).slice(2)}`);

export const currentUserId = () => {
  try {
    return JSON.parse(localStorage.getItem(USER_KEY))?.id || 0;
  } catch {
    return 0;
  }
};

const readAll = () => {
  try {
    return JSON.parse(localStorage.getItem(STORE)) || [];
  } catch {
    return [];
  }
};
const writeAll = (items) => {
  localStorage.setItem(STORE, JSON.stringify(items));
  window.dispatchEvent(new Event(CHANGED));
};

/** Entries of the logged-in user, oldest first */
export const queueItems = () => readAll().filter((i) => i.userId === currentUserId());

export const addToQueue = (item) => {
  const items = readAll();
  if (!items.some((i) => i.id === item.id)) writeAll([...items, { ...item, userId: currentUserId(), savedAt: new Date().toISOString() }]);
};
export const removeFromQueue = (id) => writeAll(readAll().filter((i) => i.id !== id));
export const updateInQueue = (id, changes) => writeAll(readAll().map((i) => (i.id === id ? { ...i, ...changes } : i)));

export const onQueueChange = (listener) => {
  window.addEventListener(CHANGED, listener);
  window.addEventListener('storage', listener); // another tab
  return () => {
    window.removeEventListener(CHANGED, listener);
    window.removeEventListener('storage', listener);
  };
};
