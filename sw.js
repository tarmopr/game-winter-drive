importScripts('site-files.js');

const { version, files } = self.SITE;
const CACHE_PREFIX = 'harmakyla-';
const CACHE = CACHE_PREFIX + version;
const THREE_BUILD = 'https://cdn.jsdelivr.net/npm/three@0.187.0/build/';
const FONT_STYLES = 'https://fonts.googleapis.com/css2?family=Overpass:wght@500;700;800&display=swap';
const OUTSIDE_HOSTS = ['cdn.jsdelivr.net', 'fonts.googleapis.com', 'fonts.gstatic.com'];

async function store(cache, url, options) {
  const response = await fetch(url, options);
  if (!response.ok) throw new Error(`${url} answered ${response.status}`);
  await cache.put(url, response.clone());
  return response;
}

async function storeFonts(cache) {
  const styles = await (await store(cache, FONT_STYLES)).text();
  await Promise.all(Array.from(styles.matchAll(/url\((https:[^)]+)\)/g), ([, url]) => store(cache, url)));
}

async function storeEverything() {
  const cache = await caches.open(CACHE);
  await Promise.all([
    ...files.map((file) => store(cache, file, { cache: 'reload' })),
    ...['three.module.js', 'three.core.js'].map((file) => store(cache, THREE_BUILD + file)),
    storeFonts(cache).catch((error) => console.warn('Offline play will use a system font:', error.message)),
  ]);
}

// The origin is shared with other GitHub Pages sites, so only this game's caches may go.
async function dropOldVersions() {
  const names = await caches.keys();
  await Promise.all(names.filter((name) => name.startsWith(CACHE_PREFIX) && name !== CACHE).map((name) => caches.delete(name)));
}

async function answer(request) {
  const cache = await caches.open(CACHE);
  const stored = await cache.match(request.mode === 'navigate' ? 'index.html' : request, { ignoreVary: true });
  if (stored) return stored;
  const response = await fetch(request);
  if (response.ok && OUTSIDE_HOSTS.includes(new URL(request.url).hostname)) await cache.put(request, response.clone());
  return response;
}

addEventListener('install', (event) => event.waitUntil(storeEverything()));
// Without the claim, the very first visit would never hear of a newer version.
addEventListener('activate', (event) => event.waitUntil(dropOldVersions().then(() => clients.claim())));
addEventListener('message', ({ data }) => data === 'use-new-version' && skipWaiting());
addEventListener('fetch', (event) => {
  const { hostname } = new URL(event.request.url);
  if (event.request.method !== 'GET' || (hostname !== location.hostname && !OUTSIDE_HOSTS.includes(hostname))) return;
  event.respondWith(answer(event.request));
});
