// Sends the waiting entries to the server, oldest first
import api from '../api/axiosConfig';
import { getToken } from '../utils/authHelper';
import { queueItems, removeFromQueue, updateInQueue } from './queue';

let sending = false;

/** Returns how many entries were saved on the server */
export const sendQueue = async () => {
  if (sending || !getToken() || !navigator.onLine) return 0;
  sending = true;
  let sent = 0;
  try {
    for (const item of queueItems().filter((i) => !i.error)) {
      try {
        // eslint-disable-next-line no-await-in-loop
        await api.post(item.url, item.body, { headers: { 'X-Request-Id': item.id, 'Content-Type': 'application/json' }, fromQueue: true });
        removeFromQueue(item.id);
        sent += 1;
      } catch (e) {
        const status = e.response?.status;
        // No internet, login ended or server busy: try all of it again later
        if (!status || [401, 409, 429, 502, 503, 504].includes(status)) break;
        // The server refused this entry (e.g. no stock): keep it with the reason, go on with the next
        const data = e.response.data;
        updateInQueue(item.id, { error: Object.values(data?.errors || {})[0]?.[0] || data?.message || `Server error ${status}` });
      }
    }
  } finally {
    sending = false;
  }
  return sent;
};
