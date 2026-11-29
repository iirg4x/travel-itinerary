/* Travel Itinerary — complete, versioned offline shell.
   Run node scripts/release.cjs --write whenever a shell asset changes. An
   update waits until the exact release is downloaded and verified. Activation
   is opt-in while the app is open. */
/* BEGIN GENERATED SHELL INTEGRITY */
const SHELL_CACHE = 'swiss-shell-v103-e8c1d5204eec47aa313b32c7';
const SHELL_INTEGRITY = Object.freeze({
  "./": "984f540adf7b760a8f463fdb5112553d7a2707c60c48a98cbda3cd7ffb57df8f",
  "./index.html": "984f540adf7b760a8f463fdb5112553d7a2707c60c48a98cbda3cd7ffb57df8f",
  "./manifest.json": "2b5625079be4ae388abbb42ac44b198f1b819054a99d6ae2163182735d1605c0",
  "./AI_JSON_GUIDE.md": "65c420c8c6a7d97026190315fddcc5ccc90db1bd26c1a2d40a3f12309895f1d0",
  "./assets/legacy.css": "7d82264d694ab10013c1a74076879713e66f8449c5f476e162e62b4c65754201",
  "./assets/companion.css": "30018b7520dc526dce6cb18eba16623015703557c32c1337e5a02c60e5ae4967",
  "./assets/spending.css": "01beab4d728e6a2ab6af3a6bb590fd3fc76581820ae8670104d5372e56239694",
  "./assets/expense-editor.css": "a657427824e4e6a1b50b1d38662cbaf10972a05775e2736ddec68e5ccf069b35",
  "./assets/currency-converter.css": "1300db569c8b2a49bb7200964e8a483aab7264d294509ebd995ac1f21c85f315",
  "./assets/app-scale.css": "6dbb0226c17844506de25027eb1a63cfa086316805fff090c6fe1105bfd23bf2",
  "./assets/itinerary.css": "833bddbf3b3fb260129ac8b8a52e77a2525469057aeb2f602a237d45bffe1e5f",
  "./assets/map.css": "83d9632f5f8b71e9a1ebb79dedc749f6942b181c0978b14403a3b935ed94d462",
  "./assets/trip-editor.css": "dfd03b7005b8c1a956303c6b0643ea2d22c50bd16bc8a8346492fbb9cb94d0b4",
  "./assets/ticket-ui.css": "801d5dbb14309efae46bc7b8031606e94fe2952deb1134620f13bd77a9923408",
  "./assets/tab-navigation.css": "3107f765b01ceb65e557a66afc7c4754d80380425844cd5a958a24e92cbf172d",
  "./assets/essentials.css": "bc8395a7b83869ed5bb8da8e6aa9875fbb6373796e6ccc0b246742bf72fd0ee3",
  "./assets/trip-library.css": "266641f5ad2f6f8bfdca0408e2e84cc7308e97d17576fb2c0114f6820c795c35",
  "./assets/overlay-scroll.css": "e94f5eb65f6509eb767f00d1bc56e35c1af911aa519a45beec1b08bdee1adcca",
  "./assets/gestures.css": "cbe37730a7399ec76293b79ea194d69ba0f1b15db9f5d1ab04a77271e5b62d26",
  "./assets/motion.js": "00a4afe90ab6ce5351b744f692081829b56505d39c81e0473f4abe11b261f9c3",
  "./assets/app.js": "63d073f3c684412df25a7c2c20a88ac2eea2c1f92cbc00a3858c76d0e80327e6",
  "./assets/dates.js": "77940475a8eaf3bde34965cea08acd64243044627a4dcb15a1030a6a22280e0b",
  "./assets/exchange-rates.js": "94acb035c3044bc7162b91e253bb989cb495c0957360340c02b86a4d24890cdb",
  "./assets/map-view.js": "dc70424e12f6ff94c1faa208ec133e88a6264b4e498787613cb26894814b258e",
  "./assets/router.js": "f6f27988d106ca4a6975fbee71f2eec00b206062a81e94250da718ce3fab85fb",
  "./assets/sheet-dialog.js": "dcf3046492761624f459ae6c4542610385ec049d6c4e3e7b2c23be97ec3bcfb4",
  "./assets/spending-report.js": "c38cd19f455f981c96c890f606137ad9e4f5d0cb142b6b7605170c00d285d8e1",
  "./assets/storage.js": "938cb7e155c1322ea23cb67188201dd0cc3a9884f5de4339694a3bddb4a922bb",
  "./assets/theme.js": "af0720eb30ee3b30c8d9b62dd57fe9ead7ba163de983cf4065bfd1a7d18e60a3",
  "./assets/trip-dialogs.js": "bba736fff053d659d5fc2ab38b33c9df001642205fed483403adf3911d5afa41",
  "./assets/trip-secondary-views.js": "e63dfe946f697bd0854d50995e3a0bb313dba23d61264cbe302bb934df8c1305",
  "./assets/trip-store.js": "2a1f8c1eb2fc4922dbe8fc5c604ce65d61618280bc0923b44da617e1e2f7d0bd",
  "./assets/ui-primitives.js": "886ae0e736e864ffabbfa4b2d8a9859b7d6a3eca5de51aa28d9d060365a21930",
  "./assets/backup-schema.js": "bfda591c1b8b89cef49e2f6b0e02c9c715bdc52a0e9366766ee23aac224522d1",
  "./assets/storage-repository.js": "6f3b2b773b2603412e12e3ff0a1a97cf111bf32bd6c5d4fddaa07f40822db667",
  "./assets/trip-presenters.js": "3ab20afa18354de60d92b740002c931657f1d23335b77094c15baa976d85dd3d",
  "./assets/navigation-motion.js": "eec4ab10106f9cb03e9cb0fb85718b993801bc554a96f6e3995ab28cb881d58f",
  "./assets/navigation-policy.js": "a9fcc5bacb2ae90c702591c165a712c835330d36e83b30bb020d2db0ee966964",
  "./assets/overlay-scroll.js": "1e5987672d089cc699d19d4307a6c96f3c89337cd37133e840415d287ac01f9b",
  "./assets/data.js": "7a0dde152bc42d1224092d646624cc2eae0f01f42b76d743429ba99dfce55071",
  "./assets/itinerary-model.js": "f0992a8ba6ce412fcf4525463a0064006e8e5aa32f8918a45e8c5975e46a1ac8",
  "./assets/companion.js": "92ede7a103f4b44a482c7507bd552ec71354e0d1ee6e410a0523aa577c96e905",
  "./assets/map-card-swipe.js": "9b4076fffe1f0ee722fa68e0ce59b66599bf940397b9ecbe811302909ceba3a3",
  "./assets/map-locations.js": "dcccdf7e7862524d4797373b5142aef744310b10fd8682a146ef6d5142dc4d25",
  "./assets/swiss-places.js": "d074fb53629d6840bee2897893cdfbe658bf4d8f129f57b7c7d9f0ec85223011",
  "./assets/swiss-places-data.js": "ffb7e39c097cefdee739d0c8b1e59c41f9e62acf347b073d7480c49e5cccd491",
  "./assets/map-atlas.js": "b3d9838f0eaf1c898c1818c1621c94f8d722abdd21fa65b994d706821f596339",
  "./assets/map-basemap.js": "b9d634c8c6d6235d2c0d3f600302165b6b2785e8a3c9bbd979ba361543ac93da",
  "./assets/atlas/overview.json": "bfa1b266f91b0be1b84cfc451865a1ca841c1b4e516f6c5a62adb339127ba47d",
  "./assets/spending-model.js": "846e12d6731f506b3f8dc42ab1acddce759398e926e3fda9f1fa054da878ea91",
  "./assets/spending.js": "b9ac5b4df472bba5644d8cb7fddb3c92ff73fc6135e72e6f4d3e45805c470bcf",
  "./assets/expense-editor.js": "8521b355c589f23a4df17e93f757cf8182c127d549e913b5074fdec84b8b1fe9",
  "./assets/currency-converter.js": "631b8f06db0ed6e3b1bc5eba27063d3c311dcb61cebab918d42c6705eacba296",
  "./assets/trip-editor.js": "201b477482114245530eb577955a31e8bf7d78b0d7faf604aba8603b3797b9ba",
  "./assets/day-sharing.js": "4b57ca2b7a3a221ff2191e4b019f1c574dbe5c1d2fc78ede38087c380c9c77db",
  "./assets/tickets.js": "1026baf17daead39effb2b2cc598972027506ad1e021c3c4de27e60d8e5f0fb0",
  "./assets/ticket-ui.js": "f19f7d606b62cda379edfc00d2060a384d63ce7a3422d8d7e7c3ca5ab26b3738",
  "./assets/ticket-transfer.js": "3a9d78cd64d25f55ea737a06f36cbc61419101189bc1ebae6d2b9b7fbc064e22",
  "./assets/essentials.js": "0dd9b94d24b48d84e501294bbc97292dd68267328562d0eb0126d75eb700850f",
  "./assets/trip-library.js": "f8a3f58014067138098635c3ed9a11ce1d7ade5e6a0155c21277cc85d767050a",
  "./assets/tab-navigation.js": "480dbd238b2e90be4f2a517eced293d0152b0b259ade555396bb28682cb7bc39",
  "./assets/boot.js": "0a261a0a4debc63f03706029e82b3ecf63663d9a76855529e1f3bd300d2575c2",
  "./assets/register.js": "4056a119452ebb82b9ff6254a5b81680519f474a1bcb5b12a6ddf48d5dd6c23a",
  "./assets/trip-utilities.js": "8364ba52cbd075d93cf8d8018b6f60b21e996479655e9fe0b37f40f7d559e69a",
  "./assets/trip-covers/switzerland.webp": "c4aba8564481d3566bc00fba5b1637f2e768181eb8c9bb6214de346e2f1a6acf",
  "./assets/trip-covers/austria.webp": "2fba6810acf0d1e00e21f5149f0f701f3a4d876f55fb5a74841c23e18e21ed77",
  "./assets/trip-covers/japan.webp": "c87b48cd73966516c5f187da7c9087c08b4fb39cf23151945d4f99b823002a7d",
  "./assets/trip-covers/default.webp": "0fbe45401b12dfbb005dd15f77a917b238375267d583f6ced2561a1001aa4ffd",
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
  './assets/map-card-swipe.js',
  './assets/map-locations.js','./assets/swiss-places.js','./assets/swiss-places-data.js',
  './assets/map-atlas.js','./assets/map-basemap.js','./assets/atlas/overview.json',
  './assets/spending-model.js', './assets/spending.js', './assets/expense-editor.js', './assets/currency-converter.js', './assets/trip-editor.js', './assets/day-sharing.js', './assets/tickets.js', './assets/ticket-ui.js', './assets/ticket-transfer.js', './assets/essentials.js', './assets/trip-library.js', './assets/tab-navigation.js', './assets/boot.js', './assets/register.js',
  './assets/trip-utilities.js',
  './assets/trip-covers/switzerland.webp','./assets/trip-covers/austria.webp','./assets/trip-covers/japan.webp','./assets/trip-covers/default.webp',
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
  // Detailed third-party tiles and external directions remain online-only.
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
