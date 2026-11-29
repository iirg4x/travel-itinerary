import { isoLocal } from './dates.js';
import { Storage } from './storage.js';
import { TripTickets } from './tickets.js';
import { esc, svg, toast } from './ui-primitives.js';

/* Private full backups include local ticket bytes; trip exports stay unchanged. */
'use strict';
function app_exportBackup() {
  if (this._backupExportPromise) return this._backupExportPromise;
  this._backupExportPromise = (async () => {
    try {
      const backup = await TripTickets.exportBackup(this);
      this.download('itinerary-backup-' + isoLocal(new Date()) + '.json', JSON.stringify(backup));
      toast('Full backup exported');
      return backup;
    } catch (error) {
      toast(error.message || 'Could not export this backup.');
      return null;
    } finally { this._backupExportPromise = null; }
  })();
  return this._backupExportPromise;
};
async function app_restoreBackup(raw) {
  const restored = await TripTickets.restoreBackup(raw);
  return this.applyBackupStorage(restored.storage);
};
function app_openRestore() {
  const ui = this.sheet(`<h3>Restore a backup</h3>
    <p class="hint">Restore trips, spending, progress and saved tickets. This replaces this app’s saved data on this device.</p>
    <button class="btn block" id="restoreChoose">${svg('folder')} Choose backup from Files</button>
    <input id="restoreFile" type="file" accept="application/json,.json" hidden>
    <p id="restoreStatus" class="hint" role="status"></p>
    <div class="sheet-actions"><button class="btn ghost block" id="restoreCancel">Cancel</button><button class="btn block" id="restoreGo" disabled>Restore backup</button></div>`);
  ui.sheet.dataset.autosave = 'true';
  let prepared = null, request = 0, busy = false;
  const status = message => { if (ui.isCurrent()) ui.$('#restoreStatus').textContent = message; };
  ui.$('#restoreChoose').onclick = () => { if (!busy) ui.$('#restoreFile').click(); };
  ui.$('#restoreFile').onchange = async event => {
    const file = event.target.files?.[0];
    if (!file || busy) return;
    const token = ++request;
    prepared = null; ui.$('#restoreGo').disabled = true; status('Checking backup…');
    try {
      // 50 MiB of encoded files plus local records fit below this envelope.
      // Bound the read before allocating a very large JSON string on a phone.
      if (file.size > 96 * 1024 * 1024) throw Error('This backup is too large to open here (96 MiB maximum).');
      const candidate = await TripTickets.validateBackup(await file.text());
      if (token !== request || !ui.isCurrent()) return;
      prepared = candidate;
      const trips = Object.keys(JSON.parse(candidate.storage.trips_v1)).length;
      status(file.name + ' · ' + trips + (trips === 1 ? ' trip' : ' trips') + ' · ' + candidate.tickets.length + (candidate.tickets.length === 1 ? ' ticket' : ' tickets') + (candidate.version === 1 ? '. This older backup contains no tickets.' : ''));
      ui.$('#restoreGo').disabled = false;
    } catch (error) { if (token === request) status(error.message || 'Could not read this backup.'); }
    finally { event.target.value = ''; }
  };
  ui.$('#restoreCancel').onclick = () => { if (!busy) ui.close(); };
  ui.$('#restoreGo').onclick = async () => {
    if (!prepared || busy) return;
    const candidate = prepared;
    busy = true; ui.sheet.dataset.dismissLocked = 'true';
    for (const id of ['#restoreGo', '#restoreChoose', '#restoreCancel']) ui.$(id).disabled = true;
    ui.sheet.setAttribute('aria-busy', 'true'); status('Restoring backup…');
    try {
      const id = await this.restoreBackup(candidate);
      delete ui.sheet.dataset.dismissLocked;
      ui.close();
      const destination = Storage.get('last_route') || (id ? '/trip/' + encodeURIComponent(id) + '/overview' : '/trips');
      this.router.go(destination);
      toast('Backup restored');
    } catch (error) { status(error.message || 'Restore failed.'); }
    finally {
      busy = false; delete ui.sheet.dataset.dismissLocked;
      if (ui.isCurrent()) {
        ui.sheet.removeAttribute('aria-busy');
        for (const id of ['#restoreGo', '#restoreChoose', '#restoreCancel']) ui.$(id).disabled = false;
      }
    }
  };
  ui.closed.then(() => { request++; prepared = null; });
  return ui;
};

function app_openDeleteTrip(trip) {
  const ui=this.sheet(`<h3>Delete ${esc(trip.name)}?</h3>
    <p class="hint">This removes the itinerary, spending, progress and preferences on this device. Kept tickets remain in Saved tickets and future full backups as unlinked files.</p>
    <p class="hint" id="deleteTripStatus" role="status"></p>
    <div class="menu-list"><button id="deleteTripKeep">Delete trip, keep tickets</button><button class="danger" id="deleteTripPurge">Delete trip and tickets</button><button id="deleteTripCancel">Cancel</button></div>`);
  let busy=false;
  const run=async keepTickets=>{
    if(busy)return;
    busy=true;ui.sheet.dataset.dismissLocked='true';
    const buttons=[...ui.sheet.querySelectorAll('button')];buttons.forEach(button=>button.disabled=true);
    try{
      await TripTickets.deleteTrip(this,trip.id,{keepTickets});
      this._sessionLastDays?.delete(trip.id);this._converterStates?.delete(trip.id);
      this._converterDefaultTo?.delete(trip.id);this._spendingStates?.delete(trip.id);
      this._tripTicketRecords?.delete(trip.id);
      delete ui.sheet.dataset.dismissLocked;ui.close();this.router.go('/trips');toast('Trip deleted');
    }catch(error){ui.$('#deleteTripStatus').textContent=error.message||'Could not delete this trip.';}
    finally{busy=false;delete ui.sheet.dataset.dismissLocked;buttons.forEach(button=>button.disabled=false);}
  };
  ui.$('#deleteTripKeep').onclick=()=>run(true);
  ui.$('#deleteTripPurge').onclick=()=>run(false);
  ui.$('#deleteTripCancel').onclick=()=>ui.close();ui.focus?.('#deleteTripCancel');return ui;
};

export { app_exportBackup, app_openDeleteTrip, app_openRestore, app_restoreBackup };
