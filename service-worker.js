/* Travel Itinerary — complete, versioned offline shell.
   Run node scripts/release.cjs --write whenever a shell asset changes. An
   update waits until the exact release is downloaded and verified. Activation
   is opt-in while the app is open. */
/* BEGIN GENERATED SHELL INTEGRITY */
const SHELL_CACHE = 'swiss-shell-v159-ae715ebdbe18e499342c4513';
const SHELL_INTEGRITY = Object.freeze({
  "./": "a481a6910a73b1d2bc0a9343f2e54a816a7262555f6e7dadcd3c2b6e7345129c",
  "./index.html": "a481a6910a73b1d2bc0a9343f2e54a816a7262555f6e7dadcd3c2b6e7345129c",
  "./manifest.json": "0df549072ebc145942564d8156d6ddf641f5abb934a9567becc0a04eb8f59c8e",
  "./AI_JSON_GUIDE.md": "256a6a807105c0e3d2e5e07a944026f58cf21843018f4183d8d5dd09d550769a",
  "./assets/legacy.css": "7a3642b7601e113d173f590c65ae577e0983335e8919443065edfa883d862355",
  "./assets/companion.css": "578b0dd1a52f042d23d96dcdd23c6d19aae141d423f48495f983b52d8e0031bd",
  "./assets/spending.css": "a698fd59d9a158260c6ed2fbe2a621b5e5b363475e3673a7311253aaca85c98d",
  "./assets/expense-editor.css": "d1e03a869220efb228628cb72ee4e307801a5535156aaaa77bafa1e7c313c524",
  "./assets/currency-converter.css": "f486d67d7e6fc51f29f9c68284b330a2dd5929cd721e846e76605b2ca8ba5554",
  "./assets/app-scale.css": "7ed2707372d1d89ecded0d0b19fc84ff5d49c405ffdb6dbd54d635686451a489",
  "./assets/itinerary.css": "6fe9de2853da38eae0936565a8eb259cf4c3677aedbe8309525de57dc7174d7b",
  "./assets/map.css": "f7529ec414ef64fc955ff51e5e84d4375fea55e11a707b9034550d491410a65b",
  "./assets/trip-editor.css": "b649f40be9a9c79adbe3552b7045f2406f30e00b35ed59929843a8b43ef7a8d9",
  "./assets/tab-navigation.css": "e1d7353437ada62efc3e8398067c11458496beb03374546c863f5634c50c47ad",
  "./assets/trip-utilities.css": "44360c3cc1856f4663697b57a9be3f6894d696966fe5deb0ea509a408ea93cd9",
  "./assets/trip-library.css": "a28a38ab391ccaaab8f603d803ab215fb9d74beff8d04289e743cfcd559b39f3",
  "./assets/overlay-scroll.css": "e61fefeda53115c2d61efb66df93e0d63f915b6359980b3f9355859297d58c7c",
  "./assets/gestures.css": "c7206ab0b52af7f05337a428135f3b16543b0630c70edd25c515ff08b4746b8b",
  "./assets/motion.js": "073f1997097e427c8d2c1ec95a04c3f78a2e7707f593da93c95891e0db93b020",
  "./assets/app.js": "79045d0d168300106fd17e124be3a4598bb66683f2a617916f31316ca7b4f65e",
  "./assets/dates.js": "6d92501a3d07be94afdf4564d75b257ea1a2173d9603d2c5a225ed5c1ff490d0",
  "./assets/exchange-rates.js": "e8e11dd6a1b3bc9e92e9a699807090c30c3384ae37d901f58c599f2e8f6dc00a",
  "./assets/map-view.js": "28621702baaeccef2df40e15c87fe390159db751f61cebce80f55728a9b5b9bb",
  "./assets/router.js": "d5075f23a6c1b55eabe4a381f8d06baacd1518968a9a101f808c1217ffacf104",
  "./assets/sheet-dialog.js": "3e478d25cb3454826e36a2cb3a7224206c4f506bb4d0df0f402aaa90cfb9e31b",
  "./assets/sheet-drag.js": "b1bc87421fa081fe4d5dcfdbabcd7469f53ece6d77bf3ba38652571cd161c1d3",
  "./assets/spending-report.js": "ea7a7ed7d4fdb05d15c8ae0dba5901ccabd76d5d9f8ab305fd6c1d5f1be49843",
  "./assets/storage.js": "938cb7e155c1322ea23cb67188201dd0cc3a9884f5de4339694a3bddb4a922bb",
  "./assets/theme.js": "6ab36950f28bb313f01fb920b4ccc676d3742dd672f4113187d8236099ecae93",
  "./assets/trip-dialogs.js": "148820040027cf32363a06004202f545752baa58900ce62a9dc0a0e9601909f4",
  "./assets/trip-secondary-views.js": "fb6833c421570229781fcc3e9c0b960021942de2ad5f3720e45c6c785ddfdef1",
  "./assets/trip-store.js": "20f292aa77508edf6989e6cfcf3ecb47d29ecb7cb1480f598da42e8ee5d01a64",
  "./assets/ui-primitives.js": "f2cfe287c65146920f475a7db8590764b1cfdf212ce0ad1d1dfb1c1b897904bd",
  "./assets/backup-schema.js": "bfda591c1b8b89cef49e2f6b0e02c9c715bdc52a0e9366766ee23aac224522d1",
  "./assets/storage-repository.js": "73a32f188d01fc2b9af59ffbcc4a92ccd68427ed19171cfa7d8a47bdbb187058",
  "./assets/trip-presenters.js": "34a59054f6608bd63d0789c7491e6ddc50a6405ce56e50e55ac27ec713a4a3d5",
  "./assets/timeline-progress.js": "dd44a7e2620c215666f2f17e129e582d9f4c5034d90dc7db4bc7d2ba290354b2",
  "./assets/trip-day-swipe.js": "791c2fe3e77c6afe3ba459c6fb08bfc51e32e654742ac3c47487090b12a7671a",
  "./assets/navigation-motion.js": "9e689c0d0baf19c4c3706754b3434dc0e7840eb99e8500c14d031eb1c9b6470c",
  "./assets/navigation-policy.js": "a9fcc5bacb2ae90c702591c165a712c835330d36e83b30bb020d2db0ee966964",
  "./assets/overlay-scroll.js": "27233691821d4f596b5ab90e5f751003e8762727075e8317dcd6b1a34e6e7e00",
  "./assets/data.js": "e13b0f3f318d3e25b5f1d571fc2ea789ed8cf5fc3c7e38af3702f71656c790cf",
  "./assets/itinerary-model.js": "f0992a8ba6ce412fcf4525463a0064006e8e5aa32f8918a45e8c5975e46a1ac8",
  "./assets/place-icons.js": "7a71e0528323d0e5a5624c6a28db92569e0c63468010625f14e4b98e5ac21090",
  "./assets/companion.js": "6238855d91065b5a8781387e450ae95d05c3c0a67d806a7dd03c2fd9fdd25ee0",
  "./assets/map-card-swipe.js": "84ca320870ba34980fd06b512dbeace4a3be840ac3d76c2d31196c29b2ee31e3",
  "./assets/map-locations.js": "d899736fd0c73ae2225f582f1d5052a6e42826b808fdf5f593153bf8ab97026f",
  "./assets/swiss-places.js": "4326455ccf0961f1c036834b36392682e6b1cfc863f27f0c5c46f00f3e21ac6d",
  "./assets/swiss-places-data.js": "ffb7e39c097cefdee739d0c8b1e59c41f9e62acf347b073d7480c49e5cccd491",
  "./assets/map-atlas.js": "843a41015d979bfd918bc8fcbf353ab69c2d0d39d6c670896eb7e2b521c13585",
  "./assets/map-basemap.js": "b9d634c8c6d6235d2c0d3f600302165b6b2785e8a3c9bbd979ba361543ac93da",
  "./assets/atlas/overview.json": "bfa1b266f91b0be1b84cfc451865a1ca841c1b4e516f6c5a62adb339127ba47d",
  "./assets/spending-model.js": "ae9eeb12f5134f20436180e3638ed675940c27eda0139ac8ed5c705bd6d6fc6f",
  "./assets/spending-icons.js": "687d4d0504cbee025111b2fd8420773287a0f7032f28d63620a7a788c7d20283",
  "./assets/spending.js": "7d4c0c5857fd809fb774e953fe2ed11ebba7d7ecbbcf07eb95090f34ef398817",
  "./assets/expense-editor.js": "ffeb9c226face41c009d3644aa05597aee68b63130edf70f71bb7e85037d4788",
  "./assets/currency-converter.js": "7354f0c680218bf48f8693158866a3b676c536bc00a95823dd764fdc9d9852d1",
  "./assets/trip-editor.js": "637f4400860ea9ab66fb483e3ab45878048fecd51ee477bd4d62a1397a7ee82e",
  "./assets/day-sharing.js": "4b57ca2b7a3a221ff2191e4b019f1c574dbe5c1d2fc78ede38087c380c9c77db",
  "./assets/tickets.js": "1026baf17daead39effb2b2cc598972027506ad1e021c3c4de27e60d8e5f0fb0",
  "./assets/ticket-transfer.js": "1375fb11fae20fd9ce9b50d808a61bb4d1cad7f114bdcb180046ce07dc990fe9",
  "./assets/trip-library.js": "b76533a53a642b17095e3323a6e7830c5405327f341a6088b7f784b9a3548df7",
  "./assets/tab-navigation.js": "8645cbac172a1b0e8305294a56920c473c75564c4dba6ccc0f5582c5b61d7cb5",
  "./assets/boot.js": "fcbbbd6b4dda1ee6dd8fb16e99aba951e15af5d1dced52d6ff2f8c0ed9a97fc8",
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
  "./icons/icon-512.png": "56025067a9bf759cc0e4e175bcdc1af73ab63d19a241cc86252c06bcab53a994",
  "./icons/icon-192-maskable.png": "7cffcac36cdd49363fe00940e212afb5572520b3ca4efa3a6eaec306e4e66ce7",
  "./icons/icon-512-maskable.png": "763884bb6c9de0801510674acbe22379c00395d9691a274410d587c50216b63a",
  "./icons/apple-touch-icon.png": "e5790fec816b596d9a533f61e4c4074e2588c96f7954f9a29eba7e621c32f229",
  "./icons/favicon-32.png": "ba57d8189684f0baf767e8db222eecc2b714e2da616fdfd7261a89ad4cd2e955",
  "./assets/trip-sync.js": "63b69dc12aa37bdb90d685ddc0c18c92d38528880f05bed11af50bd65a22f799",
  "./assets/trip-sync-engine.js": "480df73fad14543fd6979ad5091ae305933f4a6d3a053e1c5baf6c492589a543",
  "./assets/trip-sync-model.js": "ec7e5f790c7fd6a417332f8db847a63a229d7112d435831b5c2748fee9ca3041",
  "./assets/trip-sync-transport.js": "05a656763e2a55562a2e7177609cb9c331f323873a1cd053e47e0254e0e4d85f",
  "./assets/trip-sync-ui.js": "2a803dde6ca7c57ddbcc0a5f7ea08207c399b57db9eaad934d6e47507ca95b40",
  "./assets/trip-sync.css": "4201b3bae6fb4fac01d65504ef99af0ab281f6d3f039a9afcfbb48bff1234ee6"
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

async function checkedResponse(path,response) {
  if (!response.ok) throw new Error('Shell asset unavailable: ' + path);
  const headers=new Headers(response.headers);
  if (/\.(js|css|png)$/.test(path) && /text\/html/i.test(headers.get('content-type') || '')) {
    throw new Error('Unexpected HTML for shell asset: ' + path);
  }
  const bytes=await response.arrayBuffer();
  await verifyShellAsset(path,bytes);
  // Fetch decodes compressed bodies. Keep the original MIME type but remove
  // transport headers that no longer describe the buffered bytes.
  headers.delete('content-encoding');
  headers.delete('content-length');
  return new Response(bytes,{status:response.status,statusText:response.statusText,headers});
}

async function obtainShellAsset(path,previous) {
  const url=new URL(path,scopeURL);
  if(previous){
    try{
      const prior=await previous.match(url);
      if(prior)return await checkedResponse(path,prior);
    }catch{/* Missing, stale or damaged previous release. Try the browser cache. */}
  }
  // Foreground modules and styles often just finished downloading. Reuse
  // HTTP cache bytes only after checking this release's expected digest.
  const request=cache=>new Request(url,{cache,credentials:'same-origin'});
  try{return await checkedResponse(path,await fetch(request('force-cache')));}
  catch{return checkedResponse(path,await fetch(request('reload')));}
}

async function installShell() {
  // Never publish an incomplete release or mutate the worker serving open
  // editors. The root and index.html are two keys for the same document.
  try {
    const prior=(await caches.keys()).reverse().find(name=>name.startsWith('swiss-shell-')&&name!==SHELL_CACHE);
    const previous=prior?await caches.open(prior):null;
    const index=obtainShellAsset('./',previous);
    const entries = await Promise.all(SHELL_ASSETS.map(async path => {
      const request=new Request(new URL(path,scopeURL));
      if(path==='./')return [request,await index];
      if(path==='./index.html'&&SHELL_INTEGRITY[path]===SHELL_INTEGRITY['./'])return [request,(await index).clone()];
      return [request,await obtainShellAsset(path,previous)];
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
