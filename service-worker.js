/* Travel Itinerary — complete, versioned offline shell.
   Run node scripts/release.cjs --write whenever a shell asset changes. An
   update waits until the exact release is downloaded and verified. Activation
   is opt-in while the app is open. */
/* BEGIN GENERATED SHELL INTEGRITY */
const SHELL_CACHE = 'swiss-shell-v93-06945d4a49103114888d414b';
const SHELL_INTEGRITY = Object.freeze({
  "./": "984f540adf7b760a8f463fdb5112553d7a2707c60c48a98cbda3cd7ffb57df8f",
  "./index.html": "984f540adf7b760a8f463fdb5112553d7a2707c60c48a98cbda3cd7ffb57df8f",
  "./manifest.json": "2b5625079be4ae388abbb42ac44b198f1b819054a99d6ae2163182735d1605c0",
  "./AI_JSON_GUIDE.md": "6ec748b780ae83bea2e5cb523080374220b055be0aa73160063bc07640aed834",
  "./assets/legacy.css": "b54616ef9b3fca0803b13e677090d6f74af4ecab09602865c41c8ce6fdf5473d",
  "./assets/companion.css": "30018b7520dc526dce6cb18eba16623015703557c32c1337e5a02c60e5ae4967",
  "./assets/spending.css": "01beab4d728e6a2ab6af3a6bb590fd3fc76581820ae8670104d5372e56239694",
  "./assets/expense-editor.css": "a657427824e4e6a1b50b1d38662cbaf10972a05775e2736ddec68e5ccf069b35",
  "./assets/currency-converter.css": "6bc9a08e1bba58ac0afd385e1996a578f1f2297955839f00591b513e49d641e5",
  "./assets/app-scale.css": "ce97a59ae6b6cec5593593b0b8adaeb250b0351544b8736b93dcb11fecf809f3",
  "./assets/itinerary.css": "291af0bde2a7cb8c41b3458ed489994482df0fc8d9405cb08f14dcb82e168b00",
  "./assets/map.css": "52e31b43c04c19f789c83ca6b1f7cfbb8b4d9b156caf9964902dc5b971cf8bd2",
  "./assets/trip-editor.css": "dfd03b7005b8c1a956303c6b0643ea2d22c50bd16bc8a8346492fbb9cb94d0b4",
  "./assets/ticket-ui.css": "801d5dbb14309efae46bc7b8031606e94fe2952deb1134620f13bd77a9923408",
  "./assets/tab-navigation.css": "29350a72e4ba54886f0ab4fc34734114c5968de30563c711e6d7d9e2b2d60c1a",
  "./assets/essentials.css": "6ad94a12582f73ffd4b0534b6dcde02ee9e44c8687b2c8f90750b1ba3d38d36f",
  "./assets/trip-library.css": "2092a9440827378e99ea6eac5b98dcb3b6f72b82232f7e0d6c863eec888ecea4",
  "./assets/overlay-scroll.css": "e94f5eb65f6509eb767f00d1bc56e35c1af911aa519a45beec1b08bdee1adcca",
  "./assets/gestures.css": "87c28c9f07cc42298bb9e1d70617ff1cb561b522e603aee62ba23839e1091176",
  "./assets/motion.js": "2b6d6cdffe193d6001f229943d08c79df48e855298fafa7c149044432831bc67",
  "./assets/app.js": "2cbbd5ce351a127acab7cfb9825ed4479a6ebc2c8ee43157760f3e92e31cda8e",
  "./assets/dates.js": "77940475a8eaf3bde34965cea08acd64243044627a4dcb15a1030a6a22280e0b",
  "./assets/exchange-rates.js": "94acb035c3044bc7162b91e253bb989cb495c0957360340c02b86a4d24890cdb",
  "./assets/map-view.js": "30501cbcc7132246acd7c4f21e6da65dcaf4db78df071d60dfe717a0f591e46e",
  "./assets/router.js": "a39043ddc75ab5b4b86c946d4f5d451d034b95e1c886644ea80b43d893fd1208",
  "./assets/sheet-dialog.js": "dcf3046492761624f459ae6c4542610385ec049d6c4e3e7b2c23be97ec3bcfb4",
  "./assets/spending-report.js": "c38cd19f455f981c96c890f606137ad9e4f5d0cb142b6b7605170c00d285d8e1",
  "./assets/storage.js": "938cb7e155c1322ea23cb67188201dd0cc3a9884f5de4339694a3bddb4a922bb",
  "./assets/theme.js": "af0720eb30ee3b30c8d9b62dd57fe9ead7ba163de983cf4065bfd1a7d18e60a3",
  "./assets/trip-dialogs.js": "697936d9c1c1b4e2cc427c50aa4fc11c35d92bb93cbacdcefc01cb51f9d8130a",
  "./assets/trip-secondary-views.js": "e63dfe946f697bd0854d50995e3a0bb313dba23d61264cbe302bb934df8c1305",
  "./assets/trip-store.js": "2a1f8c1eb2fc4922dbe8fc5c604ce65d61618280bc0923b44da617e1e2f7d0bd",
  "./assets/ui-primitives.js": "886ae0e736e864ffabbfa4b2d8a9859b7d6a3eca5de51aa28d9d060365a21930",
  "./assets/backup-schema.js": "bfda591c1b8b89cef49e2f6b0e02c9c715bdc52a0e9366766ee23aac224522d1",
  "./assets/storage-repository.js": "6f3b2b773b2603412e12e3ff0a1a97cf111bf32bd6c5d4fddaa07f40822db667",
  "./assets/trip-presenters.js": "e84a77a37ca19069e606a35bda257d0cd4fd495d1a10d33eba45f4bff083d895",
  "./assets/navigation-motion.js": "0676f87a555784c646906773387de13213cc3b36bab6fb50bb07b45398e30b35",
  "./assets/navigation-policy.js": "7f71cc671d9bc456b3d2e4a26a7c863fab2812495ae6fa2e75a57e1a135669c9",
  "./assets/overlay-scroll.js": "1e5987672d089cc699d19d4307a6c96f3c89337cd37133e840415d287ac01f9b",
  "./assets/data.js": "7a0dde152bc42d1224092d646624cc2eae0f01f42b76d743429ba99dfce55071",
  "./assets/itinerary-model.js": "f0992a8ba6ce412fcf4525463a0064006e8e5aa32f8918a45e8c5975e46a1ac8",
  "./assets/companion.js": "e3380d604f8c763a303556070c2ba58cffff875635d3f6ddfe8c7f671fa03c01",
  "./assets/spending-model.js": "846e12d6731f506b3f8dc42ab1acddce759398e926e3fda9f1fa054da878ea91",
  "./assets/spending.js": "b9ac5b4df472bba5644d8cb7fddb3c92ff73fc6135e72e6f4d3e45805c470bcf",
  "./assets/expense-editor.js": "8521b355c589f23a4df17e93f757cf8182c127d549e913b5074fdec84b8b1fe9",
  "./assets/currency-converter.js": "a9a779a157f8f37e97df6a51a3a7ce790d9e7522c06a4a6a6f133bc1f4272077",
  "./assets/trip-editor.js": "74a750fd271553c5ddd5504343c0cdb54e8843a8bf3d2a5dbff5511af05a8335",
  "./assets/day-sharing.js": "4b57ca2b7a3a221ff2191e4b019f1c574dbe5c1d2fc78ede38087c380c9c77db",
  "./assets/tickets.js": "7eecf27ec27885084ae65c46f84737d7f12afad29df8ad4a16f71f38198d15ff",
  "./assets/ticket-ui.js": "4b95067874a5360c61a3533fec7b03366f244c7aa2b3e9ab3ed8d1211a42a235",
  "./assets/ticket-transfer.js": "3a9d78cd64d25f55ea737a06f36cbc61419101189bc1ebae6d2b9b7fbc064e22",
  "./assets/essentials.js": "20c860a76e9e44074a63527a48b55bd98d0858badf71e63adf97ccbbda9a460f",
  "./assets/trip-library.js": "9275c3d472a6bea600be56d727d6cfe5e8839aaf7d304f56585d2ad63005ef67",
  "./assets/tab-navigation.js": "b9602a8b47f949723fd5e233db6a4e11ffc2b4c153e578afb19814f89efb97a9",
  "./assets/boot.js": "0a261a0a4debc63f03706029e82b3ecf63663d9a76855529e1f3bd300d2575c2",
  "./assets/register.js": "4056a119452ebb82b9ff6254a5b81680519f474a1bcb5b12a6ddf48d5dd6c23a",
  "./assets/initial-state.js": "1dc275e729240b70dacf766db4db4afe1e0a687e2f9c4f42b9481ed75359efe5",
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
  './assets/motion.js', './assets/app.js', './assets/dates.js', './assets/exchange-rates.js', './assets/map-view.js', './assets/router.js', './assets/sheet-dialog.js', './assets/spending-report.js', './assets/storage.js', './assets/theme.js', './assets/trip-dialogs.js', './assets/trip-secondary-views.js', './assets/trip-store.js', './assets/ui-primitives.js', './assets/backup-schema.js', './assets/storage-repository.js', './assets/trip-presenters.js', './assets/navigation-motion.js', './assets/navigation-policy.js', './assets/overlay-scroll.js', './assets/data.js', './assets/itinerary-model.js', './assets/companion.js',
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
