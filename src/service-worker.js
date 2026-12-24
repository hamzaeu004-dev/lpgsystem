/* eslint-disable no-restricted-globals */
// Keeps the app's own files in the browser, so it opens without internet.
// Data is not handled here (see offline/).
import { clientsClaim } from 'workbox-core';
import { createHandlerBoundToURL, precacheAndRoute, cleanupOutdatedCaches } from 'workbox-precaching';
import { registerRoute } from 'workbox-routing';

self.skipWaiting();
clientsClaim();
cleanupOutdatedCaches();
// Must be before createHandlerBoundToURL, which only accepts a file already in this list
precacheAndRoute(self.__WB_MANIFEST);

// Every page: ask the server first (so a new version shows at once), saved copy when offline
const savedPage = createHandlerBoundToURL(`${process.env.PUBLIC_URL}/index.html`);
registerRoute(
  ({ request, url }) => request.mode === 'navigate' && !url.pathname.startsWith('/api'),
  async (options) => {
    try {
      const abort = new AbortController();
      const timer = setTimeout(() => abort.abort(), 4000);
      const response = await fetch(options.request, { signal: abort.signal });
      clearTimeout(timer);
      if (response.ok) return response;
    } catch {
      // no internet or too slow
    }
    return savedPage(options);
  }
);
