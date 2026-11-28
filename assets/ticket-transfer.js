/* Private full backups include local ticket bytes; trip exports stay unchanged. */
'use strict';
App.prototype.exportBackup = function () {
  if (this._backupExportPromise) return this._backupExportPromise;
  this._backupExportPromise = (async () => {
    try {
      const backup = await TripTickets.exportBackup(this);
      this.download('itinerary-backup-' + window.isoLocal(new Date()) + '.json', JSON.stringify(backup));
      toast('Full backup exported');
      return backup;
    } catch (error) {
      toast(error.message || 'Could not export this backup.');
      return null;
    } finally { this._backupExportPromise = null; }
  })();
  return this._backupExportPromise;
};
App.prototype.restoreBackup = async function (raw) {
  const restored = await TripTickets.restoreBackup(raw);
  return this.applyBackupStorage(restored.storage);
};
App.prototype.openRestore = function () {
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
