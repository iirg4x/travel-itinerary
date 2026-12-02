import { AppData } from './storage-repository.js';
import { isoLocal } from './dates.js';
import { Storage } from './storage.js';
import { TripTickets } from './tickets.js';
import { esc, svg, toast } from './ui-primitives.js';

/* Private full backups preserve files from previous releases. */
'use strict';
const backupMessage=(error,fallback)=>error.message?.replace(/\btickets?\b/gi,label=>(label[0]==='T'?'Saved':'saved')+(/s$/i.test(label)?' files':' file'))||fallback;
function app_exportBackup() {
  if (this._backupExportPromise) return this._backupExportPromise;
  this._backupExportPromise = (async () => {
    try {
      const backup = await TripTickets.exportBackup(this);
      this.download('itinerary-backup-' + isoLocal(new Date()) + '.json', JSON.stringify(backup));
      toast('Full backup exported');
      return backup;
    } catch (error) {
      toast(backupMessage(error,'Could not export this backup.'));
      return null;
    } finally { this._backupExportPromise = null; }
  })();
  return this._backupExportPromise;
};
async function app_restoreBackup(raw) {
  if(AppData.hasSyncLink())throw Error(AppData.linkedRestoreMessage);
  const restored = await TripTickets.restoreBackup(raw);
  return this.applyBackupStorage(restored.storage);
};
function app_openRestore() {
  if(AppData.hasSyncLink()){
    const ui=this.sheet(`<h3>Restore a backup</h3><p class="hint" role="status">${esc(AppData.linkedRestoreMessage)}</p>
      <button class="btn block" id="restoreCancel">Close</button>`);
    ui.$('#restoreCancel').onclick=ui.close;
    return ui;
  }
  const ui = this.sheet(`<h3>Restore a backup</h3>
    <p class="hint">Restore trips, spending and progress. This replaces this app’s saved data on this device.</p>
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
      status(file.name + ' · ' + trips + (trips === 1 ? ' trip' : ' trips') + (candidate.version === 1 ? '. This older backup does not contain saved files.' : ''));
      ui.$('#restoreGo').disabled = false;
    } catch (error) { if (token === request) status(backupMessage(error,'Could not read this backup.')); }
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
    } catch (error) { status(backupMessage(error,'Restore failed.')); }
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
  const name=esc(trip.name);
  const syncNote=AppData.hasSyncLink()?' This may also remove it from your synced devices.':'';
  const ui=this.sheet(`<h3>Delete ${name}?</h3>
    <p id="deleteTripDescription">This will remove ${name} from your trips.${syncNote}</p>
    <div class="delete-confirm-actions">
      <button type="button" class="delete-confirm-danger" id="deleteTripGo">${svg('trash')}<span>Delete trip</span></button>
      <button type="button" id="deleteTripCancel">Keep trip</button>
    </div>
    <p id="deleteTripStatus" role="status"></p>`,{variant:'confirm'});
  ui.sheet.classList.add('delete-confirm-sheet');
  ui.sheet.setAttribute('aria-describedby','deleteTripDescription');
  let busy=false;
  const run=async()=>{
    if(busy||!ui.isCurrent())return;
    busy=true;ui.sheet.dataset.dismissLocked='true';
    ui.$('#deleteTripStatus').textContent='';
    const buttons=[...ui.sheet.querySelectorAll('button')];buttons.forEach(button=>button.disabled=true);
    try{
      await TripTickets.deleteTrip(this,trip.id,{keepTickets:true});
      this._sessionLastDays?.delete(trip.id);this._converterStates?.delete(trip.id);
      this._converterDefaultTo?.delete(trip.id);this._spendingStates?.delete(trip.id);
      delete ui.sheet.dataset.dismissLocked;ui.close();this.router.go('/trips');toast('Trip deleted');
    }catch(error){ui.$('#deleteTripStatus').textContent=backupMessage(error,'Could not delete this trip.');}
    finally{
      busy=false;delete ui.sheet.dataset.dismissLocked;
      if(ui.isCurrent()){buttons.forEach(button=>button.disabled=false);ui.focus('#deleteTripCancel');}
    }
  };
  ui.$('#deleteTripGo').onclick=run;
  ui.$('#deleteTripCancel').onclick=()=>ui.close();ui.focus?.('#deleteTripCancel');return ui;
};

export { app_exportBackup, app_openDeleteTrip, app_openRestore, app_restoreBackup };
