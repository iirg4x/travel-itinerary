/* Travel Itinerary — complete, versioned offline shell.
   Run node scripts/release.cjs --write whenever a shell asset changes. An
   update waits until the exact release is downloaded and verified. Activation
   is opt-in while the app is open. */
/* BEGIN GENERATED SHELL INTEGRITY */
const SHELL_CACHE = 'swiss-shell-v150-38ad5d2dabbbd9cb1d5ed613';
const SHELL_INTEGRITY = Object.freeze({
  "./": "767f1d5f0b41d45b9c265a827f0ccb073a8b155ccc9885c6bb9076c6fd46baa4",
  "./index.html": "767f1d5f0b41d45b9c265a827f0ccb073a8b155ccc9885c6bb9076c6fd46baa4",
  "./manifest.json": "0df549072ebc145942564d8156d6ddf641f5abb934a9567becc0a04eb8f59c8e",
  "./AI_JSON_GUIDE.md": "48a22e8c0a61adc21b3bdd2280196650dd62204f7b75bf27399d5f50c2e3b805",
  "./assets/legacy.css": "ecfd5d74aae8c1f2f41b0c5ab79c575906d43d82f4da37d293b6d8549b73f4fd",
  "./assets/companion.css": "80c679994f0137cae13b511bc79dde74f606e8003e0939b00044a45fa76aa324",
  "./assets/spending.css": "e58aabd0e75ed34cf62647882122129b842b3277135a74793d3a87e317330d17",
  "./assets/expense-editor.css": "77de1c599d700c6ba600f33c1a837cf22f3119cb2789cf151e1c91c52e6309d5",
  "./assets/currency-converter.css": "d5c877369389ff26a5dde7c8152056fc5f690b49f86c713eb5cb71bd0d800bc9",
  "./assets/app-scale.css": "7ed2707372d1d89ecded0d0b19fc84ff5d49c405ffdb6dbd54d635686451a489",
  "./assets/itinerary.css": "dc428045a3f51159a1198fb15f862393b22562888399178399799f0b459e18a2",
  "./assets/map.css": "2e6faa900de67cc52dd6572403c33ab1a028484f72f76f26b23716b540ba3193",
  "./assets/trip-editor.css": "8bf5d5da09c76933deeb12788ce729c76d68c6c98da51d530ea3e8754142d424",
  "./assets/tab-navigation.css": "e85f301c1035e4fe9f488d8f00f31207cad2ea7a988dae34affe2a2a0f21fa14",
  "./assets/trip-utilities.css": "44360c3cc1856f4663697b57a9be3f6894d696966fe5deb0ea509a408ea93cd9",
  "./assets/trip-library.css": "bf97b43e387a41b75937a8a08161c3985d182b6e3b23fc32cd04b2f1326d4681",
  "./assets/overlay-scroll.css": "d237a3db2cf76bbc69d808d886109938cf08eb32c0405486827b3ac837dc5318",
  "./assets/gestures.css": "f6f8a0839751413477599bf13112077102a7f4d331b260835228609c29a9e5f3",
  "./assets/motion.js": "a9c00d60f8dd2b90c0ffd837044839f7f82f8a858f5c728f1d54caef872d4202",
  "./assets/app.js": "f4227129119b5d97e21deee22187e2b65decf13dd5dd5a95119c29500bee8e08",
  "./assets/dates.js": "77940475a8eaf3bde34965cea08acd64243044627a4dcb15a1030a6a22280e0b",
  "./assets/exchange-rates.js": "94acb035c3044bc7162b91e253bb989cb495c0957360340c02b86a4d24890cdb",
  "./assets/map-view.js": "422073428a1af2f688469b7b107f57a372e7367384aa7cdb7adc17838b7ce45c",
  "./assets/router.js": "711cc75c0b33d1b26f4024f23e12cd77f54b4a557961f525a928c7dac078abfa",
  "./assets/sheet-dialog.js": "058b26ba71f3c88c29aca9f9d31612afda548f2572e51d6f73496e3bc8c1606e",
  "./assets/sheet-drag.js": "b1bc87421fa081fe4d5dcfdbabcd7469f53ece6d77bf3ba38652571cd161c1d3",
  "./assets/spending-report.js": "0fb855872bfd965e281f5dc5dbc66a2d239e01676a4b2ade747d48b29bde281b",
  "./assets/storage.js": "938cb7e155c1322ea23cb67188201dd0cc3a9884f5de4339694a3bddb4a922bb",
  "./assets/theme.js": "6ab36950f28bb313f01fb920b4ccc676d3742dd672f4113187d8236099ecae93",
  "./assets/trip-dialogs.js": "bba736fff053d659d5fc2ab38b33c9df001642205fed483403adf3911d5afa41",
  "./assets/trip-secondary-views.js": "239f2988fec4223645beef7489775f8090d75b392cdb90c43d574c1a07d6e152",
  "./assets/trip-store.js": "2a1f8c1eb2fc4922dbe8fc5c604ce65d61618280bc0923b44da617e1e2f7d0bd",
  "./assets/ui-primitives.js": "8e0cc7e2bee1d8ad7fb0e0ed5c8296029770e49925c8311218ab5b416ca8b978",
  "./assets/backup-schema.js": "bfda591c1b8b89cef49e2f6b0e02c9c715bdc52a0e9366766ee23aac224522d1",
  "./assets/storage-repository.js": "c9712650cf09feaed923885d30ff7e71d862db72ef18899f9fa729ea5eb38c60",
  "./assets/trip-presenters.js": "e4707af3592834cd494994feb3ba686a1e04fb490653321c59212dcb50140066",
  "./assets/timeline-progress.js": "dd44a7e2620c215666f2f17e129e582d9f4c5034d90dc7db4bc7d2ba290354b2",
  "./assets/trip-day-swipe.js": "ee81d0af86c52ea47ab0b0cef220286535e1d3658ad0205016d1d10b36f649d5",
  "./assets/navigation-motion.js": "b58404b056beb59ad07483a567c0ed6d5aa69112ae87fd0d81292a74afc89870",
  "./assets/navigation-policy.js": "a9fcc5bacb2ae90c702591c165a712c835330d36e83b30bb020d2db0ee966964",
  "./assets/overlay-scroll.js": "dede91ab20eebf28f036390dcdf92563f743cad856d0cdc1c20e9d95f1909f47",
  "./assets/data.js": "4877c33d5248ed8d18d0389d82faa73e4ebc48af0284c6fe8f47e5251ff0d85a",
  "./assets/itinerary-model.js": "f0992a8ba6ce412fcf4525463a0064006e8e5aa32f8918a45e8c5975e46a1ac8",
  "./assets/place-icons.js": "7a71e0528323d0e5a5624c6a28db92569e0c63468010625f14e4b98e5ac21090",
  "./assets/companion.js": "b5fc43be357c48adcf3456e4ae55a39b0b3219fd17f08bbc4b866a17de3c5a3f",
  "./assets/map-card-swipe.js": "84ca320870ba34980fd06b512dbeace4a3be840ac3d76c2d31196c29b2ee31e3",
  "./assets/map-locations.js": "f50f421c352f976a2d705f6d1b98d705daba827fc92e5d882da2cc38a24c4631",
  "./assets/swiss-places.js": "d074fb53629d6840bee2897893cdfbe658bf4d8f129f57b7c7d9f0ec85223011",
  "./assets/swiss-places-data.js": "ffb7e39c097cefdee739d0c8b1e59c41f9e62acf347b073d7480c49e5cccd491",
  "./assets/map-atlas.js": "b3d9838f0eaf1c898c1818c1621c94f8d722abdd21fa65b994d706821f596339",
  "./assets/map-basemap.js": "b9d634c8c6d6235d2c0d3f600302165b6b2785e8a3c9bbd979ba361543ac93da",
  "./assets/atlas/overview.json": "bfa1b266f91b0be1b84cfc451865a1ca841c1b4e516f6c5a62adb339127ba47d",
  "./assets/spending-model.js": "9f21955c3d851d4f431079dad39a3577f23e2a0f72428f96e40b03d40b1ffb7b",
  "./assets/spending-icons.js": "687d4d0504cbee025111b2fd8420773287a0f7032f28d63620a7a788c7d20283",
  "./assets/spending.js": "a87a766d5787d087cd8b4bd7bb749f9a334aa7fe35ec6cdd54896f66aee237ed",
  "./assets/expense-editor.js": "11f3b67760be57cf5e0fbd25904ea840b32386446baf08ea350b31ecf9333fd9",
  "./assets/currency-converter.js": "547cce477f2f4bff53dd3c513596db9f28ac07726d0dc24500d0587a0cfffc06",
  "./assets/trip-editor.js": "d753ad628659277710b024d5c8b768e17b0aab445dbeb7fe956dd6cba986553e",
  "./assets/day-sharing.js": "4b57ca2b7a3a221ff2191e4b019f1c574dbe5c1d2fc78ede38087c380c9c77db",
  "./assets/tickets.js": "1026baf17daead39effb2b2cc598972027506ad1e021c3c4de27e60d8e5f0fb0",
  "./assets/ticket-transfer.js": "51444e6d48cf6f5cb9aa2da4a9ebe1f79ebbf7b8aa3ddb250f79b8e99bbbea41",
  "./assets/trip-library.js": "a3350ebb6885f606fcb05bc20e256e31ea492ad946299ecea4ca4a5074edf209",
  "./assets/tab-navigation.js": "eb2dbf854bd0dc750eb23d683f0cb874e0524a1a9ef5f6ebbf5081effa64687f",
  "./assets/boot.js": "140cb6e557008feb2de778017d60c0588580cacc0668e16caa9a7c421043ef29",
  "./assets/register.js": "4056a119452ebb82b9ff6254a5b81680519f474a1bcb5b12a6ddf48d5dd6c23a",
  "./assets/trip-utilities.js": "a7263279ffd20297f0a0d2277edc7a3e286231cbe670533fffb96b06cddba45d",
  "./assets/trip-covers/switzerland.webp": "c4aba8564481d3566bc00fba5b1637f2e768181eb8c9bb6214de346e2f1a6acf",
  "./assets/trip-covers/austria.webp": "2fba6810acf0d1e00e21f5149f0f701f3a4d876f55fb5a74841c23e18e21ed77",
  "./assets/trip-covers/japan.webp": "c87b48cd73966516c5f187da7c9087c08b4fb39cf23151945d4f99b823002a7d",
  "./assets/trip-covers/default.webp": "0fbe45401b12dfbb005dd15f77a917b238375267d583f6ced2561a1001aa4ffd",
  "./assets/examples/japan-example.json": "a418d18b8169e32f87d9ebfdeb1efe13686bd3eb2a41d74188604929270e14bb",
  "./assets/initial-state.js": "228c5b7493a893b7303c547441b4269b37f46acb6d0938296efed247d405b7c8",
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
  "./icons/favicon-32.png": "ba57d8189684f0baf767e8db222eecc2b714e2da616fdfd7261a89ad4cd2e955",
  "./assets/trip-sync.js": "571270c652d76985e06e54282fe8a7717e7d7efbef770afc57d78e6b3edcbfb2",
  "./assets/trip-sync-engine.js": "cd2fea0a11e5133dacd3de5aab503195f67b3dce4c487311fcec36a7133c1c92",
  "./assets/trip-sync-model.js": "98961d23bb9442ddfd74464843a3cbeeab07f808694d01245ff21568a1c68fbe",
  "./assets/trip-sync-transport.js": "3f2ff740f489f26c24f42f86cc027bca5c4ee54e158d1533d5c3bed48d854968",
  "./assets/trip-sync-ui.js": "26a2c5b7cf8dfcc105ff745e1b15db7af90ff0d2b4f7b23c6e10aa2092638d37",
  "./assets/trip-sync.css": "eed4cf22767d9ac367c9453165d2f37806cdd7156548267a64da0550931c553f"
});
/* END GENERATED SHELL INTEGRITY */
const RUNTIME_CACHE = 'swiss-runtime-v1';
const SHELL_ASSETS = [
  './', './index.html', './manifest.json', './AI_JSON_GUIDE.md',
  './assets/legacy.css', './assets/companion.css', './assets/spending.css', './assets/expense-editor.css', './assets/currency-converter.css', './assets/app-scale.css', './assets/itinerary.css', './assets/map.css', './assets/trip-editor.css', './assets/tab-navigation.css', './assets/trip-utilities.css', './assets/trip-library.css', './assets/overlay-scroll.css', './assets/gestures.css',
  './assets/motion.js', './assets/app.js', './assets/dates.js', './assets/exchange-rates.js', './assets/map-view.js', './assets/router.js', './assets/sheet-dialog.js', './assets/sheet-drag.js', './assets/spending-report.js', './assets/storage.js', './assets/theme.js', './assets/trip-dialogs.js', './assets/trip-secondary-views.js', './assets/trip-store.js', './assets/ui-primitives.js', './assets/backup-schema.js', './assets/storage-repository.js', './assets/trip-presenters.js', './assets/timeline-progress.js', './assets/trip-day-swipe.js', './assets/navigation-motion.js', './assets/navigation-policy.js', './assets/overlay-scroll.js', './assets/data.js', './assets/itinerary-model.js', './assets/place-icons.js', './assets/companion.js',
  './assets/map-card-swipe.js',
  './assets/map-locations.js','./assets/swiss-places.js','./assets/swiss-places-data.js',
  './assets/map-atlas.js','./assets/map-basemap.js','./assets/atlas/overview.json',
  './assets/spending-model.js', './assets/spending-icons.js', './assets/spending.js', './assets/expense-editor.js', './assets/currency-converter.js', './assets/trip-editor.js', './assets/day-sharing.js', './assets/tickets.js', './assets/ticket-transfer.js', './assets/trip-library.js', './assets/tab-navigation.js', './assets/boot.js', './assets/register.js',
  './assets/trip-utilities.js',
  './assets/trip-covers/switzerland.webp','./assets/trip-covers/austria.webp','./assets/trip-covers/japan.webp','./assets/trip-covers/default.webp',
  './assets/examples/japan-example.json',
  './assets/initial-state.js',
  './assets/vendor/leaflet/leaflet.js', './assets/vendor/leaflet/leaflet.css', './assets/vendor/leaflet/LICENSE',
  './assets/vendor/leaflet/images/marker-icon.png', './assets/vendor/leaflet/images/marker-icon-2x.png',
  './assets/vendor/leaflet/images/marker-shadow.png', './assets/vendor/leaflet/images/layers.png', './assets/vendor/leaflet/images/layers-2x.png',
  './icons/icon-192.png', './icons/icon-512.png',
  './icons/icon-192-maskable.png', './icons/icon-512-maskable.png',
  './icons/apple-touch-icon.png', './icons/favicon-32.png',
  './assets/trip-sync.js',
  './assets/trip-sync-engine.js',
  './assets/trip-sync-model.js',
  './assets/trip-sync-transport.js',
  './assets/trip-sync-ui.js',
  './assets/trip-sync.css'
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
