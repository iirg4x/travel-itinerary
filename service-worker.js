/* Travel Itinerary — complete, versioned offline shell.
   Run node scripts/release.cjs --write whenever a shell asset changes. An
   update waits until the exact release is downloaded and verified. Activation
   is opt-in while the app is open. */
/* BEGIN GENERATED SHELL INTEGRITY */
const SHELL_CACHE = 'swiss-shell-v91-50f8550682d653abf1bc3fa2';
const SHELL_INTEGRITY = Object.freeze({
  "./": "238f910e59f8ee4f48ddee68f60ce70cfd98d3184df77425245650ff0535bb67",
  "./index.html": "238f910e59f8ee4f48ddee68f60ce70cfd98d3184df77425245650ff0535bb67",
  "./manifest.json": "2b5625079be4ae388abbb42ac44b198f1b819054a99d6ae2163182735d1605c0",
  "./AI_JSON_GUIDE.md": "6ec748b780ae83bea2e5cb523080374220b055be0aa73160063bc07640aed834",
  "./assets/legacy.css": "b54616ef9b3fca0803b13e677090d6f74af4ecab09602865c41c8ce6fdf5473d",
  "./assets/companion.css": "30018b7520dc526dce6cb18eba16623015703557c32c1337e5a02c60e5ae4967",
  "./assets/spending.css": "01beab4d728e6a2ab6af3a6bb590fd3fc76581820ae8670104d5372e56239694",
  "./assets/expense-editor.css": "a657427824e4e6a1b50b1d38662cbaf10972a05775e2736ddec68e5ccf069b35",
  "./assets/currency-converter.css": "6bc9a08e1bba58ac0afd385e1996a578f1f2297955839f00591b513e49d641e5",
  "./assets/app-scale.css": "ce97a59ae6b6cec5593593b0b8adaeb250b0351544b8736b93dcb11fecf809f3",
  "./assets/itinerary.css": "9e3bec260a9569ee285e8d6c723b0f418bad57219af9b1a264611ebcdc7d106c",
  "./assets/map.css": "52e31b43c04c19f789c83ca6b1f7cfbb8b4d9b156caf9964902dc5b971cf8bd2",
  "./assets/trip-editor.css": "dfd03b7005b8c1a956303c6b0643ea2d22c50bd16bc8a8346492fbb9cb94d0b4",
  "./assets/ticket-ui.css": "801d5dbb14309efae46bc7b8031606e94fe2952deb1134620f13bd77a9923408",
  "./assets/tab-navigation.css": "29350a72e4ba54886f0ab4fc34734114c5968de30563c711e6d7d9e2b2d60c1a",
  "./assets/essentials.css": "6ad94a12582f73ffd4b0534b6dcde02ee9e44c8687b2c8f90750b1ba3d38d36f",
  "./assets/trip-library.css": "2092a9440827378e99ea6eac5b98dcb3b6f72b82232f7e0d6c863eec888ecea4",
  "./assets/overlay-scroll.css": "e94f5eb65f6509eb767f00d1bc56e35c1af911aa519a45beec1b08bdee1adcca",
  "./assets/gestures.css": "87c28c9f07cc42298bb9e1d70617ff1cb561b522e603aee62ba23839e1091176",
  "./assets/motion.js": "b4b1bf62083291837caca3c81ee083926db4bb6c35b2026843c7ceffca3c1580",
  "./assets/legacy.js": "06cf6ed3b9283bc35c91da547ba3de01f80cef7122e9e4f0177ac1b77be4591b",
  "./assets/overlay-scroll.js": "3b8d1480eca1613ee0a07d7bb041e9330969928d9b4f6d38edeb006b06bedde7",
  "./assets/data.js": "b4607b15d7f794ccb66f9a644bfc76277085fa9be84d01b0addd085c0188299f",
  "./assets/itinerary-model.js": "79b0608aae1a5348149347d1e4df2168f94d1eb06a1fd19d52944e3dc6313bb3",
  "./assets/companion.js": "77ca739d94bd31c33481ab48f31c1682c8416e5a865bf73a6e2aaee992586ebe",
  "./assets/spending-model.js": "f871fc02df89336eade4b88bbd8671fb681706203047cdb5299044be5f301c65",
  "./assets/spending.js": "4546be80fef8ecdec6f5753b6c326d19037f33af3ef5c9197596eac112150be5",
  "./assets/expense-editor.js": "f9acd0e5970397e5a7511f0fc5c5522be3b67c9b76efebc1b136e9b09c617413",
  "./assets/currency-converter.js": "fa117329ef9819221e90d689963c50fb79d92ab30c681ad67c4a5dae877593dc",
  "./assets/trip-editor.js": "147b4d659f7f157f319bbdb8146cc0161a5e5d7008bbcfd40b031353d1b31839",
  "./assets/day-sharing.js": "be4e4ea88fbb05fecdd4844001eba85e66eaf78ac32a4c17b2bb3d17e5b6444d",
  "./assets/tickets.js": "ef9f61dbd298d1f1cc8b8c9fcf2ef767a078f4081367ef8e9401dd31c7f300bc",
  "./assets/ticket-ui.js": "ee690ea87c0f3087251c86ef4c875d4b42b1d6b9e07f712aa65856be75f2d448",
  "./assets/ticket-transfer.js": "de4a3ffbad8ec68bd8034d16b8ddb2a82b9a9641a02da6bbb0e06eb4f8281b1d",
  "./assets/essentials.js": "c874db28fff93eb9ea95b660bcb2fc51c75e58b9efdf8d4364acca496c1e0579",
  "./assets/trip-library.js": "97b33770abcd321e2ddc41e9c915ca4cc8fe7f5710efe5d8395720f889e43337",
  "./assets/tab-navigation.js": "777037eefa7a3868baf45434202c5b09f3c59309e30bcd62396c215b7d1518d4",
  "./assets/boot.js": "13955bb5d2ecba8ea20a1babef8912173496648117dd95c66f50a43241a9b5e2",
  "./assets/register.js": "025c13fe0e5cf215635a39f82f718322bd1653dc392a1d3a7e5dabfba4926db3",
  "./assets/initial-state.js": "d3f26a980899e0aa97b71e000de6d35476387fcd4856421386fd12257e95d3ad",
  "./assets/vendor/leaflet/leaflet.js": "db49d009c841f5ca34a888c96511ae936fd9f5533e90d8b2c4d57596f4e5641a",
  "./assets/vendor/leaflet/leaflet.css": "337bfca5cabd03b39815b2700febe2b3b7edf55921c59cd49f88ecb328212303",
  "./assets/vendor/leaflet/LICENSE": "bbc959aaef7488b38942e7f05cfd1244351f8bce54261951ea17dd7cf60f894b",
  "./assets/vendor/leaflet/images/marker-icon.png": "574c3a5cca85f4114085b6841596d62f00d7c892c7b03f28cbfa301deb1dc437",
  "./assets/vendor/leaflet/images/marker-icon-2x.png": "00179c4c1ee830d3a108412ae0d294f55776cfeb085c60129a39aa6fc4ae2528",
  "./assets/vendor/leaflet/images/marker-shadow.png": "264f5c640339f042dd729062cfc04c17f8ea0f29882b538e3848ed8f10edb4da",
  "./assets/vendor/leaflet/images/layers.png": "1dbbe9d028e292f36fcba8f8b3a28d5e8932754fc2215b9ac69e4cdecf5107c6",
  "./assets/vendor/leaflet/images/layers-2x.png": "066daca850d8ffbef007af00b06eac0015728dee279c51f3cb6c716df7c42edf",
  "./icons/icon-192.png": "ecd26227a22046f15e9004520843676e6fdda1f769a79223cfe5d608f5314091",
  "./icons/icon-512.png": "a9280c39dda4b28e34526a2400ca61ddc16ded3183ad43306ed5746e34e59f85",
  "./icons/icon-192-maskable.png": "7cffcac36cdd49363fe00940e212afb5572520b3ca4efa3a6eaec306e4e66ce7",
  "./icons/icon-512-maskable.png": "808f62c8e37a69c4928dfa74cb2767146d8c93868efd4186c6e272ec7d8289c5",
  "./icons/apple-touch-icon.png": "e5790fec816b596d9a533f61e4c4074e2588c96f7954f9a29eba7e621c32f229",
  "./icons/favicon-32.png": "ba57d8189684f0baf767e8db222eecc2b714e2da616fdfd7261a89ad4cd2e955"
});
/* END GENERATED SHELL INTEGRITY */
const RUNTIME_CACHE = 'swiss-runtime-v1';
const SHELL_ASSETS = [
  './', './index.html', './manifest.json', './AI_JSON_GUIDE.md',
  './assets/legacy.css', './assets/companion.css', './assets/spending.css', './assets/expense-editor.css', './assets/currency-converter.css', './assets/app-scale.css', './assets/itinerary.css', './assets/map.css', './assets/trip-editor.css', './assets/ticket-ui.css', './assets/tab-navigation.css', './assets/essentials.css', './assets/trip-library.css', './assets/overlay-scroll.css', './assets/gestures.css',
  './assets/motion.js', './assets/legacy.js', './assets/overlay-scroll.js', './assets/data.js', './assets/itinerary-model.js', './assets/companion.js',
  './assets/spending-model.js', './assets/spending.js', './assets/expense-editor.js', './assets/currency-converter.js', './assets/trip-editor.js', './assets/day-sharing.js', './assets/tickets.js', './assets/ticket-ui.js', './assets/ticket-transfer.js', './assets/essentials.js', './assets/trip-library.js', './assets/tab-navigation.js', './assets/boot.js', './assets/register.js',
  './assets/initial-state.js',
  './assets/vendor/leaflet/leaflet.js', './assets/vendor/leaflet/leaflet.css', './assets/vendor/leaflet/LICENSE',
  './assets/vendor/leaflet/images/marker-icon.png', './assets/vendor/leaflet/images/marker-icon-2x.png',
  './assets/vendor/leaflet/images/marker-shadow.png', './assets/vendor/leaflet/images/layers.png', './assets/vendor/leaflet/images/layers-2x.png',
  './icons/icon-192.png', './icons/icon-512.png',
  './icons/icon-192-maskable.png', './icons/icon-512-maskable.png',
  './icons/apple-touch-icon.png', './icons/favicon-32.png'
];
const LIVE_HOSTS = ['api.open-meteo.com', 'open.er-api.com', 'cdn.jsdelivr.net'];
const scopeURL = new URL(self.registration.scope);

async function verifyShellAsset(path, bytes) {
  const hash = await crypto.subtle.digest('SHA-256', bytes);
  const actual = Array.from(new Uint8Array(hash), byte => byte.toString(16).padStart(2, '0')).join('');
  if (actual !== SHELL_INTEGRITY[path]) throw new Error('Shell integrity mismatch: ' + path);
}

async function installShell() {
  // Fetch every required asset before committing anything to the new cache.
  // Never suppress a failed download: the old worker/cache remain usable.
  try {
    const entries = await Promise.all(SHELL_ASSETS.map(async path => {
      const request = new Request(new URL(path, scopeURL), { cache: 'reload', credentials: 'same-origin' });
      const response = await fetch(request);
      if (!response.ok) throw new Error('Shell asset unavailable: ' + path);
      const contentType = response.headers.get('content-type') || '';
      if (/\.(js|css|png)$/.test(path) && /text\/html/i.test(contentType)) {
        throw new Error('Unexpected HTML for shell asset: ' + path);
      }
      // Consume each body before waiting for the other downloads so connection
      // slots are released even when a large asset streams slowly.
      const bytes = await response.arrayBuffer();
      await verifyShellAsset(path, bytes);
      const headers = new Headers(response.headers);
      // Fetch decodes compressed bodies; the buffered response is now unencoded.
      headers.delete('content-encoding');
      headers.delete('content-length');
      return [request, new Response(bytes, { status: response.status, statusText: response.statusText, headers })];
    }));
    const cache = await caches.open(SHELL_CACHE);
    const writes = await Promise.allSettled(entries.map(([request, response]) => cache.put(request, response)));
    const failed = writes.find(write => write.status === 'rejected');
    if (failed) throw failed.reason;
  } catch (error) {
    await caches.delete(SHELL_CACHE);
    throw error;
  }
}

self.addEventListener('install', event => {
  // No automatic skipWaiting: an editor must never be interrupted by download.
  event.waitUntil(installShell());
});

self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    const cache = await caches.open(SHELL_CACHE);
    await Promise.all(SHELL_ASSETS.map(async path => {
      const response = await cache.match(new URL(path, scopeURL));
      if (!response) throw new Error('Incomplete offline shell');
      await verifyShellAsset(path, await response.arrayBuffer());
    }));
    const keys = await caches.keys();
    await Promise.all(keys.filter(key => key.startsWith('swiss-shell-') && key !== SHELL_CACHE).map(key => caches.delete(key)));
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', event => {
  const request = event.request;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  if (LIVE_HOSTS.includes(url.hostname)) {
    event.respondWith(networkFirst(request));
  } else if (url.origin === scopeURL.origin && url.pathname.startsWith(scopeURL.pathname)) {
    event.respondWith(shellFirst(request));
  }
  // Map libraries, tiles and external directions remain online-only.
});

async function shellFirst(request) {
  const cache = await caches.open(SHELL_CACHE);
  const cached = await cache.match(request, { ignoreSearch: true });
  if (cached) return cached;
  if (request.mode === 'navigate') {
    const index = await cache.match(new URL('./index.html', scopeURL));
    if (index) return index;
  }
  return fetch(request);
}

async function networkFirst(request) {
  const cache = await caches.open(RUNTIME_CACHE);
  let response;
  try {
    response = await fetch(request);
    if (!response.ok) throw new Error('Live service unavailable');
    try { await cache.put(request, response.clone()); } catch (_) { /* A full cache must not hide a valid response. */ }
    return response;
  } catch (error) {
    const cached = await cache.match(request);
    if (cached) {
      const headers=new Headers(cached.headers);headers.set('X-Itinerary-Cache','saved');
      headers.delete('content-encoding');headers.delete('content-length');
      return new Response(await cached.arrayBuffer(),{status:cached.status,statusText:cached.statusText,headers});
    }
    if (response) return response;
    throw error;
  }
}

function clientReady(client) {
  return new Promise(resolve => {
    const channel = new MessageChannel();
    const finish = ready => { clearTimeout(timer); channel.port1.close(); resolve(ready); };
    const timer = setTimeout(() => finish(false), 2000);
    channel.port1.onmessage = event => finish(event.data && event.data.ready === true);
    try { client.postMessage({ type: 'CHECK_UPDATE_READINESS' }, [channel.port2]); }
    catch (_) { finish(false); }
  });
}

self.addEventListener('message', event => {
  // v69 pages send SKIP_WAITING and blindly reload on controllerchange. Ignore
  // that legacy message: their first upgrade activates safely after tabs close.
  if (!event.data || event.data.type !== 'ACTIVATE_UPDATE' || event.data.protocol !== 1) return;
  event.waitUntil((async () => {
    const windows = (await self.clients.matchAll({ type: 'window', includeUncontrolled: true }))
      .filter(client => client.url.startsWith(self.registration.scope));
    const ready = await Promise.all(windows.map(clientReady));
    if (ready.every(Boolean)) await self.skipWaiting();
    else if (event.source) event.source.postMessage({ type: 'UPDATE_DEFERRED' });
  })());
});
