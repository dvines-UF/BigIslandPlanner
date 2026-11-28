const APP_SHELL_CACHE = 'app-shell-__BUILD_HASH__';
const TILE_CACHE = 'map-tiles-v1';
const MAX_TILES = 250;

const PRECACHE_ASSETS = /*__PRECACHE_ASSETS__*/ [];

/**
 * Sanitize redirected responses so iOS Safari never rejects cached offline navigations.
 */
async function sanitizeResponse(response) {
  if (!response || !response.redirected) {
    return response;
  }
  const body = await response.clone().arrayBuffer();
  return new Response(body, {
    status: response.status,
    statusText: response.statusText,
    headers: new Headers(response.headers),
  });
}

function resolveRelativeUrl(relPath) {
  return new URL(relPath, self.registration.scope).toString();
}

self.addEventListener('install', (event) => {
  event.waitUntil(
    (async () => {
      const cache = await caches.open(APP_SHELL_CACHE);
      const urls = PRECACHE_ASSETS.length > 0 ? PRECACHE_ASSETS : ['./', './index.html', './manifest.json'];
      await Promise.all(
        urls.map(async (rel) => {
          const absUrl = resolveRelativeUrl(rel);
          try {
            const resp = await fetch(new Request(absUrl, { cache: 'reload' }));
            if (resp && resp.status === 200) {
              const clean = await sanitizeResponse(resp);
              await cache.put(absUrl, clean);
            }
          } catch {
            // Skip unreachable entries during dev; production dist assets are always local.
          }
        })
      );
      await self.skipWaiting();
    })()
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    (async () => {
      const names = await caches.keys();
      await Promise.all(
        names
          .filter((name) => name !== APP_SHELL_CACHE && name !== TILE_CACHE)
          .map((name) => caches.delete(name))
      );
      await self.clients.claim();
    })()
  );
});

async function enforceTileCap(cache) {
  const keys = await cache.keys();
  if (keys.length <= MAX_TILES) return;
  const excess = keys.length - MAX_TILES;
  for (let i = 0; i < excess; i++) {
    await cache.delete(keys[i]);
  }
}

async function handleTileRequest(request) {
  const cache = await caches.open(TILE_CACHE);
  const cached = await cache.match(request);
  if (cached) {
    return cached;
  }

  try {
    const response = await fetch(request);
    // Cache ONLY valid CORS responses (status 200); never cache opaque status 0 responses.
    if (response && response.status === 200 && response.type !== 'opaque') {
      await cache.put(request, response.clone());
      await enforceTileCap(cache);
    }
    return response;
  } catch {
    return new Response('', { status: 504, statusText: 'Tile Offline' });
  }
}

async function handleAppShellRequest(request) {
  const cache = await caches.open(APP_SHELL_CACHE);
  const isNav = request.mode === 'navigate';

  if (isNav) {
    const indexAbs = resolveRelativeUrl('./index.html');
    const scopeAbs = resolveRelativeUrl('./');
    const cachedNav = (await cache.match(indexAbs)) || (await cache.match(scopeAbs));
    if (cachedNav) {
      return sanitizeResponse(cachedNav);
    }
    try {
      const networkResp = await fetch(request);
      if (networkResp && networkResp.status === 200) {
        const clean = await sanitizeResponse(networkResp);
        await cache.put(indexAbs, clean.clone());
        return clean;
      }
      return networkResp;
    } catch {
      return new Response('Offline', { status: 503, statusText: 'Offline' });
    }
  }

  const cachedAsset = await cache.match(request, { ignoreSearch: true });
  if (cachedAsset) {
    return sanitizeResponse(cachedAsset);
  }

  try {
    const networkResp = await fetch(request);
    if (networkResp && networkResp.status === 200 && networkResp.type !== 'opaque') {
      const clean = await sanitizeResponse(networkResp);
      await cache.put(request, clean.clone());
      return clean;
    }
    return networkResp;
  } catch {
    return new Response('Offline', { status: 503, statusText: 'Offline' });
  }
}

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;

  const url = new URL(request.url);
  if (
    url.hostname === 'server.arcgisonline.com' ||
    url.hostname.endsWith('basemaps.cartocdn.com')
  ) {
    event.respondWith(handleTileRequest(request));
    return;
  }

  if (url.origin === self.location.origin) {
    event.respondWith(handleAppShellRequest(request));
  }
});
