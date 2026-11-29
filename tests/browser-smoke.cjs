'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const http = require('node:http');
const path = require('node:path');
const { chromium, webkit, devices } = require('playwright');

const root = path.resolve(process.env.PAGES_ARTIFACT || 'dist');
const prefix = '/travel-itinerary/';
const storage = require('./fixtures/full-backup-acceptance-fixture.json').storage;
const types = { '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png',
  '.html': 'text/html', '.json': 'application/json', '.svg': 'image/svg+xml', '.md': 'text/plain' };

function serve(request, response) {
  const pathname = new URL(request.url, 'http://localhost').pathname;
  if (!pathname.startsWith(prefix)) return response.writeHead(404).end();
  const file = path.resolve(root, pathname.slice(prefix.length) || 'index.html');
  if (!file.startsWith(root + path.sep)) return response.writeHead(404).end();
  fs.readFile(file, (error, bytes) => {
    if (error) return response.writeHead(404).end();
    response.writeHead(200, { 'Content-Type': types[path.extname(file)] || 'application/octet-stream',
      'Cache-Control': 'no-store' }).end(bytes);
  });
}
async function screenshotError(page, name) {
  const output = process.env.SMOKE_ARTIFACTS;
  if (!output) return;
  fs.mkdirSync(output, { recursive: true });
  await page.screenshot({ path: path.join(output, name + '.png') }).catch(() => {});
}

async function run(engine, base) {
  const webKit = engine === 'webkit';
  const executablePath = process.env[webKit ? 'SMOKE_WEBKIT_EXECUTABLE' : 'SMOKE_CHROMIUM_EXECUTABLE'];
  const browser = await (webKit ? webkit : chromium).launch({ executablePath });
  const context = await browser.newContext({ ...devices[webKit ? 'iPhone 13' : 'Pixel 7'], reducedMotion: 'reduce',
    serviceWorkers: webKit ? 'block' : 'allow' });
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  await context.route('**/*', route => route.request().url().startsWith(base) ? route.continue() : route.abort());
  await context.addInitScript(entries => {
    // Stub provider availability; real network loss is exercised separately.
    Object.defineProperty(navigator, 'onLine', { configurable: true, get: () => false });
    if (localStorage.getItem('browser-smoke-fixture-loaded')) return;
    for (const [key, value] of Object.entries(entries)) localStorage.setItem(key, value);
    localStorage.setItem('browser-smoke-fixture-loaded', '1');
  }, storage);
  try {
    await page.goto(base);
    await page.getByRole('heading', { name: 'Your trips', exact: true }).waitFor();
    await page.locator('[data-trip="bellora"]').tap();
    await page.waitForURL('**/#/trip/bellora/day/3');
    await page.getByRole('link', { name: 'Trip', exact: true }).waitFor();
    await page.locator('.trip-view h1').getByText('Bellora', { exact: false }).waitFor();
    await page.getByRole('link', { name: 'Show day on map' }).waitFor();
    await page.getByRole('button', { name: 'Edit itinerary' }).waitFor();
    await page.getByRole('button', { name: /^Day information:/ }).tap();
    await page.getByRole('button', { name: 'Share this day' }).waitFor();
    await page.locator('#closeDayInfo').tap();
    await page.getByRole('navigation', {name:'Main navigation'}).waitFor();

    for (const [key, route] of [['map', 'map/3'], ['spend', 'spend'], ['convert', 'currency'], ['essentials', 'essentials'], ['trip', 'day/3']]) {
      await page.locator('#tabbar [data-tab="' + key + '"]').tap();
      await page.waitForURL('**/#/trip/bellora/' + route);
      await page.waitForFunction(tab => document.querySelector('#tabbar [aria-current="page"]')?.dataset.tab === tab, key);
    }
    await page.locator('#tabbar [data-tab="spend"]').tap();
    await page.getByRole('button', { name: /add expense/i }).first().tap();
    const dialog = page.getByRole('dialog', { name: 'Add expense' });
    await dialog.waitFor();
    assert.equal(await page.getByRole('navigation', { name: 'Main navigation' }).count(), 0);
    await dialog.getByRole('button', { name: 'Cancel' }).tap();
    await dialog.waitFor({ state: 'detached' });
    await page.getByRole('navigation', { name: 'Main navigation' }).waitFor();
    const second = await context.newPage();
    second.on('pageerror', error => errors.push(error.message));
    await second.goto(base);
    await second.getByRole('heading', { name: 'Your trips', exact: true }).waitFor();
    const addTrip = (window, id) => window.evaluate(async id => {const {AppData}=await import('./assets/storage-repository.js');return AppData.write(() => __app.importTripJSON({
      id, name: id, startDate:'2027-06-01', endDate:'2027-06-01', days:[]
    }));}, id);
    const imported = await Promise.all([addTrip(page, 'release-smoke-first'), addTrip(second, 'release-smoke-second')]);
    assert.equal(await page.evaluate(async () => {const {AppData}=await import('./assets/storage-repository.js');return ['release-smoke-first','release-smoke-second']
      .every(id => Object.hasOwn(AppData.tripSnapshot().trips,id));}), true, 'both simultaneous trip writes persist: '+JSON.stringify(imported));
    await page.evaluate(async () => {const {AppData}=await import('./assets/storage-repository.js');return AppData.write(() => __app.store.update('bellora', {
      ...__app.store.trips.bellora, name:'Bellora renamed in first window'
    }));});
    const conflict=await second.evaluate(async () => {
      try {
        const {AppData}=await import('./assets/storage-repository.js');
        await AppData.write(() => __app.store.update('bellora', {...__app.store.trips.bellora,name:'Stale overwrite'}));
        return false;
      } catch (error) { return error.message.includes('changed in another window'); }
    });
    assert.equal(conflict,true,'stale edits are rejected instead of overwriting a trip');
    await second.close();
    if (!webKit) {
      await page.waitForFunction(() => navigator.serviceWorker.controller !== null);
      await context.setOffline(true);
      await page.reload();
      await page.getByRole('navigation', { name: 'Main navigation' }).waitFor();
      await page.locator('#tabbar [data-tab="trip"]').tap();
      await page.getByText('Morning market', { exact: true }).first().waitFor();
    }
    assert.deepEqual(errors, [], engine + ' unexpected page errors');
    console.log(engine + ': landing, saved day, five tabs, drawer, runtime checks' + (webKit ? '' : ', verified offline reload'));
  } catch (error) {
    await screenshotError(page, engine);
    throw error;
  } finally {
    await browser.close();
  }
}

(async () => {
  assert(fs.existsSync(path.join(root, 'service-worker.js')), 'Build the Pages artifact before running browser smoke');
  const server = http.createServer(serve);
  await new Promise((resolve, reject) => { server.once('error', reject); server.listen(0, '127.0.0.1', resolve); });
  const base = 'http://127.0.0.1:' + server.address().port + prefix;
  try {
    for (const engine of (process.env.SMOKE_ENGINES || 'chromium,webkit').split(',')) await run(engine, base);
  } finally {
    server.closeAllConnections();
    server.close();
  }
})().catch(error => { console.error(error); process.exitCode = 1; });
