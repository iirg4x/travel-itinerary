const {fixtureSource}=require('./helpers/source.cjs');
const fs = require('fs');
const path = require('node:path');
const vm = require('vm');
const { webcrypto } = require('node:crypto');
const assert = require('node:assert/strict');
const root = path.resolve(__dirname, '..');
const workerCode = fs.readFileSync(root + '/service-worker.js', 'utf8');
const registerCode = fixtureSource('register.js');
const results = [];
async function test(name, run) { await run(); results.push({ name, result: 'PASS' }); console.log('PASS ' + name); }
function setupWorker(options = {}) {
  const listeners = {}, stores = new Map(), state = { fetched: [], skip: 0, claim: 0, offline: false, fail: null, html: null, oldAsset: null, putFail: null, clients: [], messages: [] };
  const normalize = x => new URL(typeof x === 'string' ? x : x.url || x.href, 'https://example.test/travel-itinerary/').href;
  const cache = name => {
    if (!stores.has(name)) stores.set(name, new Map());
    const entries = stores.get(name);
    return {
      async put(request, response) { const url = normalize(request); if (state.putFail && url.endsWith(state.putFail)) throw new Error('quota'); entries.set(url, response.clone()); },
      async match(request, options) { const url = normalize(request); const key = options && options.ignoreSearch ? [...entries.keys()].find(x => x.split('?')[0] === url.split('?')[0]) : url; return entries.has(key) ? entries.get(key).clone() : undefined; }
    };
  };
  const caches = { async open(name) { return cache(name); }, async keys() { return [...stores.keys()]; }, async delete(name) { return stores.delete(name); } };
  class Channel {
    constructor() {
      this.port1 = { onmessage: null, close() {} };
      this.port2 = { postMessage: data => queueMicrotask(() => this.port1.onmessage && this.port1.onmessage({ data })) };
    }
  }
  const context = vm.createContext({
    self: { registration: { scope: 'https://example.test/travel-itinerary/' }, addEventListener(type, callback) { listeners[type] = callback; }, async skipWaiting() { state.skip++; }, clients: { async matchAll() { return state.clients; }, async claim() { state.claim++; } } },
    caches, Request, Response, Headers, URL, MessageChannel: Channel, setTimeout, clearTimeout, crypto: webcrypto,
    fetch: async request => { const url = normalize(request); state.fetched.push(url); if (state.offline) throw new Error('offline'); if (state.fail && url.endsWith(state.fail)) return new Response('unavailable', { status: 503 }); if (state.html && url.endsWith(state.html)) return new Response('<html>fallback</html>', { headers: { 'content-type': 'text/html' } }); const parsed = new URL(url); const prefix = '/travel-itinerary/'; const file = parsed.pathname.startsWith(prefix) ? path.join(root, parsed.pathname.slice(prefix.length) || 'index.html') : '';
      const body = state.oldAsset && url.endsWith(state.oldAsset) ? '/* old but correctly typed asset */' : file && fs.existsSync(file) && fs.statSync(file).isFile() ? fs.readFileSync(file) : 'asset:' + url;
      return new Response(body, { headers: { 'content-type': url.endsWith('.js') ? 'text/javascript' : url.endsWith('.png') ? 'image/png' : 'text/plain' } }); }
  });
  vm.runInContext(workerCode, context);
  return {
    state, stores, cache, context, shell: vm.runInContext('SHELL_CACHE', context),
    async fire(type, fields = {}) { const waits = []; let response; listeners[type]({ ...fields, waitUntil(promise) { waits.push(promise); }, respondWith(promise) { response = promise; } }); await Promise.all(waits); return response && await response; },
    client(url, ready) { return { url, postMessage(message, ports) { if (ready !== undefined) ports[0].postMessage({ ready }); } }; },
    request(path, mode = 'same-origin') { return { url: new URL(path, 'https://example.test/travel-itinerary/').href, method: 'GET', mode }; }
  };
}
function setupPage({ editing = false, focus = false, ticketBusy = false, controlled = true, waiting = true } = {}) {
  const state = { editing, focus, ticketBusy, reloads: 0, sent: [], registrationOptions: null }, swEvents = {}, regEvents = {}, body = [];
  class Element {
    constructor(tag) { this.tagName = tag.toUpperCase(); this.children = []; this.dataset = {}; this.style = {}; this.attrs = {}; }
    append(...children) { this.children.push(...children); }
    setAttribute(k, v) { this.attrs[k] = v; }
    querySelector(selector) { if (selector === 'button') return this.children.find(x => x.tagName === 'BUTTON'); return null; }
  }
  const document = {
    readyState: 'complete', activeElement: { matches() { return state.focus; }, isContentEditable: false },
    body: { appendChild(el) { body.push(el); } }, createElement(tag) { return new Element(tag); }, getElementById(id) { return body.find(x => x.id === id); },
    querySelector(selector) { if (selector.startsWith('.sheet')) return state.editing ? {} : null; const banner = body.find(x => x.id === 'updateBanner'); return banner && banner.children.find(x => x.dataset.updateMessage !== undefined); }
  };
  const registration = { waiting: waiting ? { postMessage(data) { state.sent.push(data); } } : null, installing: null, addEventListener(type, callback) { regEvents[type] = callback; } };
  const navigator = { serviceWorker: { controller: controlled ? {} : null, addEventListener(type, callback) { swEvents[type] = callback; }, async register(url, options) { state.registrationOptions = { url, ...options }; return registration; } } };
  const window = { addEventListener() {} };
  vm.runInNewContext(registerCode, { document, navigator, window, TripTickets: { busy: () => state.ticketBusy }, location: { protocol: 'https:', reload() { state.reloads++; } } });
  return { state, document, navigator, window, registration, async ready() { await new Promise(resolve => setImmediate(resolve)); }, fire(type, fields = {}) { swEvents[type](fields); }, button() { return document.getElementById('updateBanner').querySelector('button'); }, message() { return document.querySelector('#updateBanner [data-update-message]').textContent; } };
}
(async () => {
  await test('complete install precaches all declared local assets without skipWaiting', async () => {
    const w = setupWorker(); await w.fire('install'); assert.equal(w.stores.get(w.shell).size, vm.runInContext('SHELL_ASSETS.length', w.context)); assert.equal(w.state.skip, 0); assert(w.state.fetched.every(x => x.startsWith('https://example.test/travel-itinerary/')));
    assert.equal(w.state.fetched.length,w.stores.get(w.shell).size-1,'the two HTML aliases share one download');
  });
  await test('update reuses verified prior files and reloads only stale HTTP cache entries',async()=>{
    const w=setupWorker(),old=w.cache('swiss-shell-v90'),hits=[];
    await old.put('./assets/app.js',new Response(fs.readFileSync(root+'/assets/app.js'),{headers:{'content-type':'text/javascript'}}));
    await old.put('./assets/boot.js',new Response('old'));
    const transport=w.context.fetch;
    w.context.fetch=async request=>{
      hits.push([request.url,request.cache]);
      if(request.url.endsWith('/assets/boot.js')&&request.cache==='force-cache')return new Response('old');
      return transport(request);
    };
    await w.fire('install');
    assert(!hits.some(([url])=>url.endsWith('/assets/app.js')));
    assert.deepEqual(hits.filter(([,mode])=>mode==='reload').map(([url])=>new URL(url).pathname),['/travel-itinerary/assets/boot.js']);
    assert.equal(await (await old.match('./assets/boot.js')).text(),'old');
    assert.equal(await (await w.cache(w.shell).match('./assets/boot.js')).text(),fs.readFileSync(root+'/assets/boot.js','utf8'));
    await w.fire('activate');assert.equal(w.state.claim,1);
  });
  await test('missing script rejects install and preserves the old shell', async () => {
    const w = setupWorker(); await w.cache('swiss-shell-v69').put('./index.html', new Response('old')); w.state.fail = '/assets/companion.js'; await assert.rejects(w.fire('install')); assert(w.stores.has('swiss-shell-v69')); assert(!w.stores.has(w.shell));
  });
  await test('cache quota failure removes the incomplete new cache', async () => {
    const w = setupWorker(); await w.cache('swiss-shell-v74').put('./index.html', new Response('old')); w.state.putFail = '/assets/companion.js'; await assert.rejects(w.fire('install')); assert(w.stores.has('swiss-shell-v74')); assert(!w.stores.has(w.shell));
  });
  await test('HTML fallback masquerading as JavaScript rejects install', async () => {
    const w = setupWorker(); w.state.html = '/assets/app.js'; await assert.rejects(w.fire('install')); assert(!w.stores.has(w.shell));
  });
  await test('mixed release bytes preserve the old verified shell', async () => {
    const w = setupWorker();
    await w.cache('swiss-shell-v90').put('./index.html', new Response('old'));
    for (const asset of ['/assets/companion.js', '/assets/companion.css']) {
      w.state.oldAsset = asset;
      await assert.rejects(w.fire('install'), /Shell integrity mismatch/);
      assert(!w.stores.has(w.shell));
      assert(w.stores.has('swiss-shell-v90'));
    }
  });
  await test('a replaced cached asset prevents activation even when all URLs exist', async () => {
    const w = setupWorker();
    await w.cache('swiss-shell-v90').put('./index.html', new Response('old'));
    await w.fire('install');
    await w.cache(w.shell).put('./assets/companion.js', new Response('/* prior release */'));
    await assert.rejects(w.fire('activate'), /Shell integrity mismatch/);
    assert(w.stores.has('swiss-shell-v90'));
    assert.equal(w.state.claim, 0);
  });
  await test('incomplete new cache cannot activate or remove old cache', async () => {
    const w = setupWorker(); await w.cache('swiss-shell-v69').put('./index.html', new Response('old')); await assert.rejects(w.fire('activate')); assert(w.stores.has('swiss-shell-v69')); assert.equal(w.state.claim, 0);
  });
  await test('activation cleans old app shells but preserves runtime and unrelated caches', async () => {
    const w = setupWorker(); for (const key of ['swiss-shell-v69', 'swiss-runtime-v1', 'another-app-cache']) await w.cache(key).put('./index.html', new Response('old')); await w.fire('install'); await w.fire('activate'); assert(!w.stores.has('swiss-shell-v69')); assert(w.stores.has('swiss-runtime-v1')); assert(w.stores.has('another-app-cache')); assert.equal(w.state.claim, 1);
  });
  await test('offline cold navigation uses the scoped index entry including query variants', async () => {
    const w = setupWorker(); await w.fire('install'); w.state.offline = true; const before = w.state.fetched.length; for (const path of ['./index.html?launch=1', './?launch=1', './unknown/deep/path']) { const r = await w.fire('fetch', { request: w.request(path, 'navigate') }); assert.equal(r.status, 200); } assert.equal(w.state.fetched.length, before);
  });
  await test('every cached CSS JS image and manifest serves offline with no network', async () => {
    const w = setupWorker(); await w.fire('install'); w.state.offline = true; const before = w.state.fetched.length; for (const path of vm.runInContext('SHELL_ASSETS', w.context)) { const r = await w.fire('fetch', { request: w.request(path + '?v=71') }); assert.equal(r.status, 200); } assert.equal(w.state.fetched.length, before);
  });
  await test('FX HTTP failures fall back to previously cached response', async () => {
    const w = setupWorker(); const request = new Request('https://open.er-api.com/v6/latest/USD'); await w.cache('swiss-runtime-v1').put(request, new Response('{"rates":{"AED":3.67}}',{headers:{'content-encoding':'gzip','content-length':'999'}})); w.state.fail = '/latest/USD'; const r = await w.fire('fetch', { request }); assert.equal(r.headers.get('X-Itinerary-Cache'),'saved'); assert.equal(r.headers.get('content-encoding'),null); assert.equal(r.headers.get('content-length'),null); assert.equal(await r.text(), '{"rates":{"AED":3.67}}');
  });
  await test('map tiles remain network pass-through and are not claimed offline', async () => {
    const w = setupWorker(); assert.equal(await w.fire('fetch', { request: new Request('https://tile.openstreetmap.org/1/1/1.png') }), undefined);
  });
  await test('unsafe legacy SKIP_WAITING is ignored during the first in-place upgrade', async () => {
    const w = setupWorker(); await w.fire('message', { data: { type: 'SKIP_WAITING' } }); assert.equal(w.state.skip, 0);
  });
  await test('open editor in any app window blocks explicit activation', async () => {
    const w = setupWorker(); w.state.clients = [w.client('https://example.test/travel-itinerary/index.html', true), w.client('https://example.test/travel-itinerary/index.html#/trip/test/day/1', false)]; await w.fire('message', { data: { type: 'ACTIVATE_UPDATE', protocol: 1 }, source: { postMessage(data) { w.state.messages.push(data.type); } } }); assert.equal(w.state.skip, 0); assert.deepEqual(w.state.messages, ['UPDATE_DEFERRED']);
  });
  await test('explicit activation succeeds only after all in-scope windows are ready', async () => {
    const w = setupWorker(); w.state.clients = [w.client('https://example.test/travel-itinerary/index.html', true), w.client('https://example.test/other-app/', undefined)]; await w.fire('message', { data: { type: 'ACTIVATE_UPDATE', protocol: 1 } }); assert.equal(w.state.skip, 1);
  });
  await test('nonresponsive legacy window defers the update', async () => {
    const w = setupWorker(); w.state.clients = [w.client('https://example.test/travel-itinerary/index.html', undefined)]; await w.fire('message', { data: { type: 'ACTIVATE_UPDATE', protocol: 1 } }); assert.equal(w.state.skip, 0);
  });
  await test('registration bypasses HTTP cache and detects an already-waiting update', async () => {
    const p = setupPage(); await p.ready(); assert.equal(p.state.registrationOptions.updateViaCache, 'none'); assert.equal(p.button().textContent, 'Update');
  });
  await test('an open expense or stop sheet prevents update acceptance', async () => {
    const p = setupPage({ editing: true }); await p.ready(); p.button().onclick(); assert.equal(p.state.sent.length, 0); assert.match(p.message(), /Finish or close/);
  });
  await test('focused form input prevents update acceptance', async () => {
    const p = setupPage({ focus: true }); await p.ready(); p.button().onclick(); assert.equal(p.state.sent.length, 0);
  });
  await test('pending ticket work blocks update after its sheet closes, then permits completion', async () => {
    const p = setupPage({ ticketBusy: true }); await p.ready(); p.button().onclick(); assert.equal(p.state.sent.length, 0);
    p.state.ticketBusy = false; p.button().onclick(); assert.equal(p.state.sent[0].type, 'ACTIVATE_UPDATE');
  });
  await test('ticket work begun during activation blocks reload and reports not ready', async () => {
    const p = setupPage(); await p.ready(); p.button().onclick(); p.state.ticketBusy = true; p.fire('controllerchange'); assert.equal(p.state.reloads, 0);
    let ready; p.fire('message', { data: { type: 'CHECK_UPDATE_READINESS' }, ports: [{ postMessage(data) { ready = data.ready; } }] }); assert.equal(ready, false);
  });
  await test('safe explicit update sends guarded protocol then reloads once', async () => {
    const p = setupPage(); await p.ready(); p.button().onclick(); assert.equal(p.state.sent[0].type, 'ACTIVATE_UPDATE'); assert.equal(p.state.sent[0].protocol, 1); p.fire('controllerchange'); p.fire('controllerchange'); assert.equal(p.state.reloads, 1);
  });
  await test('editor opened during activation prevents controllerchange reload', async () => {
    const p = setupPage(); await p.ready(); p.button().onclick(); p.state.editing = true; p.fire('controllerchange'); assert.equal(p.state.reloads, 0); assert.equal(p.button().textContent, 'Reload');
  });
  await test('another window activating an update never blindly reloads this window', async () => {
    const p = setupPage({ editing: true }); await p.ready(); p.fire('controllerchange'); assert.equal(p.state.reloads, 0); assert.equal(p.button().textContent, 'Reload');
  });
  await test('initial service-worker claim does not reload the first launch', async () => {
    const p = setupPage({ controlled: false, waiting: false }); await p.ready(); p.fire('controllerchange'); assert.equal(p.state.reloads, 0); assert.equal(p.document.getElementById('updateBanner'), undefined);
  });
  await test('readiness handshake reports editor state without touching storage', async () => {
    const p = setupPage({ editing: true }); await p.ready(); let result; p.fire('message', { data: { type: 'CHECK_UPDATE_READINESS' }, ports: [{ postMessage(data) { result = data.ready; } }] }); assert.equal(result, false); p.state.editing = false; p.fire('message', { data: { type: 'CHECK_UPDATE_READINESS' }, ports: [{ postMessage(data) { result = data.ready; } }] }); assert.equal(result, true);
  });
  const output = { suite: 'PWA worker and registration model tests', passed: results.length, failed: 0, browserVerification: false, results };
  console.log(JSON.stringify({ passed: results.length, failed: 0 }));
})().catch(error => { console.error(error); process.exitCode = 1; });
