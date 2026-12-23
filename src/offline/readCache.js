// Last data received from the server, shown when there is no internet
import { currentUserId } from './queue';

const CACHE = 'lpg-data';

const keyOf = (config) => {
  const params = new URLSearchParams(
    Object.entries(config.params || {}).filter(([, v]) => v !== undefined && v !== null && v !== '')
  ).toString();
  return `/offline-data/${currentUserId()}${config.url}?${params}`;
};

export const saveRead = async (config, data) => {
  if (!window.caches) return;
  try {
    const cache = await window.caches.open(CACHE);
    await cache.put(keyOf(config), new Response(JSON.stringify(data)));
  } catch {
    // storage full or blocked: offline viewing just does not work for this list
  }
};

export const loadRead = async (config) => {
  if (!window.caches) return null;
  try {
    const cache = await window.caches.open(CACHE);
    const found = await cache.match(keyOf(config));
    return found ? await found.json() : null;
  } catch {
    return null;
  }
};

export const clearReads = () => window.caches?.delete(CACHE).catch(() => {});
