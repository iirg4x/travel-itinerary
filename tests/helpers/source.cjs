// VM-only source adapter for existing injected DOM, storage, and provider fixtures.
// The production app imports modules directly; this adapter never ships.
const fs = require('node:fs');
const path = require('node:path');
const root = path.resolve(__dirname, '../../assets');
function moduleBody(name) {
  return fs.readFileSync(path.join(root,name),'utf8')
    .replace(/^import .* from '.+';\n/gm,'')
    .replace(/^export const /gm,'const ')
    .replace(/^export (?:\{.*\}|default \w+);\n/gm,'');
}
function fixtureSource(name) {
  if (name==='legacy.js') {
    return ['ui-primitives.js','storage.js','exchange-rates.js','trip-store.js','navigation-policy.js','router.js',
      'trip-secondary-views.js','swiss-places-data.js','swiss-places.js','map-locations.js','map-view.js','theme.js','spending-report.js','trip-dialogs.js','app.js']
      .map(moduleBody).join('\n')+'\n';
  }
  let body=moduleBody(name);
  if(name==='data.js') {
    body=moduleBody('storage-repository.js')+'\n'+moduleBody('backup-schema.js')+'\nAppData.validateBackup=validateBackupEnvelope;\n'+body+'\n'+moduleBody('sheet-dialog.js');
    // These two synchronous fixture helpers isolate schema semantics from IDB.
    // The active backup orchestration is separately covered by ticket-transfer tests.
    body+=`
App.prototype.exportBackup=function(){
 const storage=AppData.snapshot();
 if(!storage.trips_v1)storage.trips_v1=JSON.stringify(this.store.trips||{});
 const backup={format:AppData.format,version:AppData.version,storage};
 this.download('backup.json',JSON.stringify(backup));return backup;
};
App.prototype.restoreBackup=function(raw){
 const storage=AppData.validateBackup(raw);
 AppData.commit(storage,true);
 return this.applyBackupStorage(storage);
};
App.prototype.refreshDayRoute=updateDerivedDayRoute;
`;
  }
  if(name==='spending.js')body=moduleBody('spending-icons.js')+'\n'+body;
  if(name==='companion.js')body=moduleBody('trip-presenters.js')+'\n'+body;
  if(name==='trip-editor.js'||name==='companion.js')body=moduleBody('place-icons.js').replace(/^const /gm,'var ')+'\n'+body;
  if(name==='tab-navigation.js')body=moduleBody('navigation-policy.js')+'\n'+moduleBody('navigation-motion.js')+'\n'+body;
  if(name==='tickets.js')body+='\nconst validateBackupEnvelope=value=>AppData.validateBackup(value);';
  if(name==='overlay-scroll.js')body+='\nOverlayScroll.installEvents();';
  if(name==='register.js')body+='\ninstallUpdates();';
  return body.replace(/^(async )?function app_(\w+)\(/gm,(_,async,name)=>'App.prototype.'+name+'='+(async||'')+'function(');
}
module.exports={fixtureSource,moduleBody};
