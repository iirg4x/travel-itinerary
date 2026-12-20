/* Travel Itinerary — complete, versioned offline shell.
   Run node scripts/release.cjs --write whenever a shell asset changes. An
   update waits until the exact release is downloaded and verified. Activation
   is opt-in while the app is open. */
/* BEGIN GENERATED SHELL INTEGRITY */
const SHELL_CACHE = 'swiss-shell-v159-cbd34c7a5e2b5d6a2021f81e';
const SHELL_INTEGRITY = Object.freeze({
  "./": "0b43ffe469c71e8508679fbeb83c09b9ac9aae739d0f93b1fd4f4e419edc97ce",
  "./index.html": "0b43ffe469c71e8508679fbeb83c09b9ac9aae739d0f93b1fd4f4e419edc97ce",
  "./manifest.json": "0df549072ebc145942564d8156d6ddf641f5abb934a9567becc0a04eb8f59c8e",
  "./AI_JSON_GUIDE.md": "a936a211841a99cb24d717c4d572d06dd8120d4bd18c6f0933f887cb66cc3556",
  "./assets/legacy.css": "ecfd5d74aae8c1f2f41b0c5ab79c575906d43d82f4da37d293b6d8549b73f4fd",
  "./assets/companion.css": "80c679994f0137cae13b511bc79dde74f606e8003e0939b00044a45fa76aa324",
  "./assets/spending.css": "5ecc24e973759ae93f3be1f1eb64cce306c6ada2306c54a7e5b6c14dda664048",
  "./assets/expense-editor.css": "d1e03a869220efb228628cb72ee4e307801a5535156aaaa77bafa1e7c313c524",
  "./assets/currency-converter.css": "d5c877369389ff26a5dde7c8152056fc5f690b49f86c713eb5cb71bd0d800bc9",
  "./assets/app-scale.css": "7ed2707372d1d89ecded0d0b19fc84ff5d49c405ffdb6dbd54d635686451a489",
  "./assets/itinerary.css": "dc428045a3f51159a1198fb15f862393b22562888399178399799f0b459e18a2",
  "./assets/map.css": "2e6faa900de67cc52dd6572403c33ab1a028484f72f76f26b23716b540ba3193",
  "./assets/trip-editor.css": "3d5d040d3cf92564909242f89bd877ac6715d487487e7a55d9bbf692549f3df2",
  "./assets/tab-navigation.css": "e85f301c1035e4fe9f488d8f00f31207cad2ea7a988dae34affe2a2a0f21fa14",
  "./assets/trip-utilities.css": "44360c3cc1856f4663697b57a9be3f6894d696966fe5deb0ea509a408ea93cd9",
  "./assets/trip-library.css": "d7efadea8e3b8c5bb81dd3beb746a832ede157330c6b28b603f7f37ad1856190",
  "./assets/overlay-scroll.css": "d237a3db2cf76bbc69d808d886109938cf08eb32c0405486827b3ac837dc5318",
  "./assets/gestures.css": "f6f8a0839751413477599bf13112077102a7f4d331b260835228609c29a9e5f3",
  "./assets/motion.js": "a9c00d60f8dd2b90c0ffd837044839f7f82f8a858f5c728f1d54caef872d4202",
  "./assets/app.js": "4b532efc8246931a39ce0cbcea2cdc3166c1753e46e65fd86616cb556569e12b",
  "./assets/dates.js": "6d92501a3d07be94afdf4564d75b257ea1a2173d9603d2c5a225ed5c1ff490d0",
  "./assets/exchange-rates.js": "94acb035c3044bc7162b91e253bb989cb495c0957360340c02b86a4d24890cdb",
  "./assets/map-view.js": "422073428a1af2f688469b7b107f57a372e7367384aa7cdb7adc17838b7ce45c",
  "./assets/router.js": "d5ae7bcdc58384f7342463b0d55cb559381bee0c0ed7ef37d6a3f81bb1da6da9",
  "./assets/sheet-dialog.js": "a394be8b16977356e8320f21424e0a8dfc78982a8ce831b46bcb7635a452e712",
  "./assets/sheet-drag.js": "b1bc87421fa081fe4d5dcfdbabcd7469f53ece6d77bf3ba38652571cd161c1d3",
  "./assets/spending-report.js": "ea7a7ed7d4fdb05d15c8ae0dba5901ccabd76d5d9f8ab305fd6c1d5f1be49843",
  "./assets/storage.js": "938cb7e155c1322ea23cb67188201dd0cc3a9884f5de4339694a3bddb4a922bb",
  "./assets/theme.js": "6ab36950f28bb313f01fb920b4ccc676d3742dd672f4113187d8236099ecae93",
  "./assets/trip-dialogs.js": "47ccc140fc33d928fa8a5ff9028fed8fa3326510a59002c9c10da8a4000e2dd5",
  "./assets/trip-secondary-views.js": "0e617e44badb4183ecd0729c0a245c1aa29adc9bfadd1ac37b9ca3de1afd46a5",
  "./assets/trip-store.js": "c66ddc0df02e64528a9e5ae8bc5e425321a72b17bdc4f4b87d12f8d58d5b7102",
  "./assets/ui-primitives.js": "f2cfe287c65146920f475a7db8590764b1cfdf212ce0ad1d1dfb1c1b897904bd",
  "./assets/backup-schema.js": "bfda591c1b8b89cef49e2f6b0e02c9c715bdc52a0e9366766ee23aac224522d1",
  "./assets/storage-repository.js": "12826bbd9e8148e515cb39816ef979621762cff3d3d71fafb7713595f0168d8f",
  "./assets/trip-presenters.js": "8070b01128ac9e08d840cf9eceb3b499639d8c6209ff3908422571e78389d70c",
  "./assets/timeline-progress.js": "dd44a7e2620c215666f2f17e129e582d9f4c5034d90dc7db4bc7d2ba290354b2",
  "./assets/trip-day-swipe.js": "ee81d0af86c52ea47ab0b0cef220286535e1d3658ad0205016d1d10b36f649d5",
  "./assets/navigation-motion.js": "b58404b056beb59ad07483a567c0ed6d5aa69112ae87fd0d81292a74afc89870",
  "./assets/navigation-policy.js": "a9fcc5bacb2ae90c702591c165a712c835330d36e83b30bb020d2db0ee966964",
  "./assets/overlay-scroll.js": "dede91ab20eebf28f036390dcdf92563f743cad856d0cdc1c20e9d95f1909f47",
  "./assets/data.js": "e97f98fe19b3d5e3a89be13d3c9f8bdb7292a7f03fafab85dc0828435a8ce5be",
  "./assets/itinerary-model.js": "f0992a8ba6ce412fcf4525463a0064006e8e5aa32f8918a45e8c5975e46a1ac8",
  "./assets/place-icons.js": "7a71e0528323d0e5a5624c6a28db92569e0c63468010625f14e4b98e5ac21090",
  "./assets/companion.js": "30ad4ebd72e2d03470a80be2f27d3183db371959fd7b0008454e04b31e0c4629",
  "./assets/map-card-swipe.js": "84ca320870ba34980fd06b512dbeace4a3be840ac3d76c2d31196c29b2ee31e3",
  "./assets/map-locations.js": "f50f421c352f976a2d705f6d1b98d705daba827fc92e5d882da2cc38a24c4631",
  "./assets/swiss-places.js": "d074fb53629d6840bee2897893cdfbe658bf4d8f129f57b7c7d9f0ec85223011",
  "./assets/swiss-places-data.js": "ffb7e39c097cefdee739d0c8b1e59c41f9e62acf347b073d7480c49e5cccd491",
  "./assets/map-atlas.js": "b3d9838f0eaf1c898c1818c1621c94f8d722abdd21fa65b994d706821f596339",
  "./assets/map-basemap.js": "b9d634c8c6d6235d2c0d3f600302165b6b2785e8a3c9bbd979ba361543ac93da",
  "./assets/atlas/overview.json": "bfa1b266f91b0be1b84cfc451865a1ca841c1b4e516f6c5a62adb339127ba47d",
  "./assets/spending-model.js": "8ec0e43940085252b32e146d0625032a2706891847887356a898b5d864efa992",
  "./assets/spending-icons.js": "687d4d0504cbee025111b2fd8420773287a0f7032f28d63620a7a788c7d20283",
  "./assets/spending.js": "3ad0f96d0c37ba73c70f7c685c654ba2a938c22f4def38ef3d8acf816e1964cd",
  "./assets/expense-editor.js": "aee96b79b6c512078c9f5035031f680b5c23dd22f8aff5fa5a934ffbb6ed1b7f",
  "./assets/currency-converter.js": "bf80b0b778323828bfa0b6541ecae95bc0aded8499a01664dcee8425848987dd",
  "./assets/trip-editor.js": "637f4400860ea9ab66fb483e3ab45878048fecd51ee477bd4d62a1397a7ee82e",
  "./assets/day-sharing.js": "4b57ca2b7a3a221ff2191e4b019f1c574dbe5c1d2fc78ede38087c380c9c77db",
  "./assets/tickets.js": "1026baf17daead39effb2b2cc598972027506ad1e021c3c4de27e60d8e5f0fb0",
  "./assets/ticket-transfer.js": "1375fb11fae20fd9ce9b50d808a61bb4d1cad7f114bdcb180046ce07dc990fe9",
  "./assets/trip-library.js": "b76533a53a642b17095e3323a6e7830c5405327f341a6088b7f784b9a3548df7",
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
  "./assets/trip-sync.js": "0f25155056315576394d44955e75756a078636f2b2fee09d233ebcc4b3edebd1",
  "./assets/trip-sync-engine.js": "480df73fad14543fd6979ad5091ae305933f4a6d3a053e1c5baf6c492589a543",
  "./assets/trip-sync-model.js": "8f96e551c91ad59a52a2037d348cafeda33df688ffaaa26b6743d789cbc95f36",
  "./assets/trip-sync-transport.js": "05a656763e2a55562a2e7177609cb9c331f323873a1cd053e47e0254e0e4d85f",
  "./assets/trip-sync-ui.js": "72e6f62afaf8ecf40263412a993eacbe984e0a8bdf5eee64996a3a8985fd7509",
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
