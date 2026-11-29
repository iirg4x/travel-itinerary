const {fixtureSource}=require('./helpers/source.cjs');
/* Synthetic file and private-backup boundary checks; no browser/device data. */
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const {webcrypto}=require('node:crypto');
globalThis.crypto=webcrypto;
const root=path.resolve(__dirname,'..');
const {TicketFiles}=require(path.join(root,'assets/tickets.js'));
const source=fixtureSource('tickets.js');
const results=[];
const png=Uint8Array.from(Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+afooAAAAASUVORK5CYII=','base64'));
const pdf=new TextEncoder().encode('%PDF-1.4\n1 0 obj\n<< /Type /Catalog >>\nendobj\n%%EOF\n');
const jpeg=Uint8Array.from([255,216,255,224,0,16,74,70,73,70,0,1,255,217]);
const webp=Uint8Array.from([82,73,70,70,12,0,0,0,87,69,66,80,86,80,56,32,0,0,0,0]);
const trip={id:'fictional',name:'Sample trip',startDate:'2028-05-01',endDate:'2028-05-01',days:[{title:'One day',timeline:[{label:'East gate',_visitId:'occurrence-one'}]}]};
const storage={trips_v1:JSON.stringify({fictional:trip}),active_trip:'fictional',visited_fictional:'{"occurrence-one":true}',expenses_fictional:'[{"amt":20,"cur":"AED"}]',chk_fictional_0:'[0]',prep_fictional_passport:'true'};
const file=(bytes,type,name='ticket')=>({size:bytes.length,type,name,arrayBuffer:async()=>bytes.slice().buffer});
async function record(bytes=png,type='image/png',extra={}){return {id:'synthetic-ticket-1',tripId:'fictional',stopId:'occurrence-one',name:'gate.png',type,size:bytes.length,sha256:await TicketFiles.digest(bytes),addedAt:'2028-04-30T12:00:00.000Z',base64:TicketFiles.encode(bytes),...extra};}
const validateStorage=value=>{assert.equal(value.format,'travel-itinerary-backup');assert.equal(value.version,1);assert(value.storage.trips_v1);assert(!Object.hasOwn(value.storage,TicketFiles.GENERATION_KEY));};
const backup=async(extra={})=>({format:'travel-itinerary-backup',version:2,storage:{...storage},tickets:[await record()],...extra});
async function test(name,fn){try{await fn();results.push({name,status:'passed'});}catch(error){results.push({name,status:'failed',message:error.stack});}}
function withoutIDB(initial={}){
 const values={...initial},commits=[];
 const AppData={format:'travel-itinerary-backup',version:1,owns:key=>Object.hasOwn(storage,key),snapshot:()=>({...values}),commit(next,replace){commits.push({next,replace});if(replace)Object.keys(values).forEach(key=>delete values[key]);Object.assign(values,next);},validateBackup(value){assert.equal(value.version,1);if(!value.storage.trips_v1)throw Error('Missing trips');return value.storage;}};
 const context=vm.createContext({AppData,localStorage:{getItem:key=>values[key]??null},crypto:webcrypto,Blob,Uint8Array,URL,Date,Map,Set,Object,Array,Promise,JSON,Number,String,Error,btoa,atob,console,setTimeout});
 vm.runInContext(source+'\nglobalThis.TestTickets=TripTickets;',context);
 return {api:context.TestTickets,AppData,values,commits};
}
(async()=>{
 await test('Limits are explicit and immutable',()=>{assert.equal(TicketFiles.LIMITS.fileBytes,10*1024*1024);assert.equal(TicketFiles.LIMITS.totalBytes,50*1024*1024);assert.equal(TicketFiles.LIMITS.count,500);assert(Object.isFrozen(TicketFiles.LIMITS));});
 await test('Only supported PDF, PNG, JPEG and WebP signatures are accepted',()=>{for(const [bytes,type]of [[pdf,'application/pdf'],[png,'image/png'],[jpeg,'image/jpeg'],[webp,'image/webp']])assert.equal(TicketFiles.validateBytes(bytes,type),type);});
 await test('SVG, HTML, scripts and disguised MIME types are rejected',()=>{
  for(const value of ['<svg xmlns="http://www.w3.org/2000/svg"><script/></svg>','<!doctype html><img src="https://example.test/private">','javascript:alert(1)'])assert.throws(()=>TicketFiles.validateBytes(new TextEncoder().encode(value),'image/png'),/Choose a PDF/);
  for(const type of ['text/html','image/svg+xml','application/octet-stream','application/pdf'])assert.throws(()=>TicketFiles.validateBytes(png,type),/matching file type/);
 });
 await test('Empty, oversized and incomplete selected files fail before persistence',async()=>{
  assert.throws(()=>TicketFiles.validateBytes(new Uint8Array()),/non-empty/);assert.throws(()=>TicketFiles.validateBytes(new Uint8Array(TicketFiles.LIMITS.fileBytes+1)),/10 MiB/);
  await assert.rejects(TicketFiles.inspect({...file(png,'image/png'),size:png.length+1}),/read completely/);
  await assert.rejects(TicketFiles.inspect({size:TicketFiles.LIMITS.fileBytes+1,arrayBuffer:()=>{throw Error('Must not read oversized file');}}),/10 MiB/);
 });
 await test('Empty OS MIME is derived from bytes while conflicting MIME fails',async()=>{const result=await TicketFiles.inspect(file(png,'','picture'));assert.equal(result.type,'image/png');assert.equal(result.name,'picture.png');assert.equal(result.blob.type,'image/png');await assert.rejects(TicketFiles.inspect(file(png,'image/jpeg')),/matching file type/);});
 await test('Filename normalization removes paths/control characters and enforces extension',()=>{
  assert.equal(TicketFiles.filename('../secret/\u0000voucher.html','application/pdf'),'voucher.pdf');assert.equal(TicketFiles.filename('C:\\notes\\photo.jpg','image/png'),'photo.png');assert.equal(TicketFiles.filename('....','image/png'),'Ticket.png');assert.equal(TicketFiles.filename('scan.JPEG','image/jpeg'),'scan.JPEG');assert.equal(TicketFiles.filename('scan.jpegSECRET','image/jpeg'),'scan.jpg');
 });
 await test('Inspection records exact bytes, size and SHA-256 without changing the input',async()=>{const before=png.slice(),result=await TicketFiles.inspect(file(png,'image/png','gate.png'));assert.deepEqual(png,before);assert.equal(result.size,png.length);assert.equal(result.sha256,await TicketFiles.digest(png));assert.deepEqual(new Uint8Array(await result.blob.arrayBuffer()),png);});
 await test('Base64 encoding round-trips exact ticket bytes',()=>{for(const bytes of [png,pdf,jpeg,webp,Uint8Array.from([0,1,2,253,254,255])])assert.deepEqual(TicketFiles.decode(TicketFiles.encode(bytes)),bytes);});
 await test('Malformed, noncanonical and oversized base64 is rejected',()=>{for(const value of ['', '!!!!','Zg=','Zg===','Zh==','data:image/png;base64,AAAA','A'.repeat(4*Math.ceil(TicketFiles.LIMITS.fileBytes/3)+4)])assert.throws(()=>TicketFiles.decode(value),/invalid|oversized/);});
 await test('Metadata permits unlinked files but excludes database keys and unknown fields',async()=>{
  const input=await record(png,'image/png',{tripId:'removed-trip',stopId:'removed-stop',generation:'PRIVATE_GENERATION',key:'PRIVATE_DB_KEY',unknown:'PRIVATE_UNKNOWN'}),result=TicketFiles.metadata(input);
  assert.equal(result.tripId,'removed-trip');assert.equal(result.stopId,'removed-stop');assert(!('generation'in result));assert(!('key'in result));assert(!('unknown'in result));assert(!('base64'in result));
 });
 await test('Malformed metadata is rejected before constructing restored blobs',async()=>{
  const good=await record();for(const changed of [{id:'../bad'},{tripId:''},{stopId:''},{name:''},{type:'text/html'},{size:-1},{size:TicketFiles.LIMITS.fileBytes+1},{sha256:'bad'},{addedAt:'not a date'}])assert.throws(()=>TicketFiles.metadata({...good,...changed}),/invalid saved metadata/);
 });
 await test('Version 1 backups remain readable and carry no ticket generation pointer',async()=>{
  const result=await TicketFiles.validateBackup({format:'travel-itinerary-backup',version:1,storage:{...storage,[TicketFiles.GENERATION_KEY]:'NONPORTABLE'}},validateStorage);assert.equal(result.version,1);assert.deepEqual(result.tickets,[]);assert.deepEqual(result.storage,storage);
 });
 await test('Version 2 validates exact ticket bytes and keeps original localStorage strings',async()=>{
  const input=await backup(),before=JSON.stringify(input),result=await TicketFiles.validateBackup(input,validateStorage);assert.equal(JSON.stringify(input),before);assert.deepEqual(result.storage,storage);assert.equal(result.tickets.length,1);assert.deepEqual(new Uint8Array(await result.tickets[0].blob.arrayBuffer()),png);assert.equal(result.tickets[0].stopId,'occurrence-one');
 });
 await test('A portable backup cannot select an existing device database generation',async()=>{const input=await backup();input.storage[TicketFiles.GENERATION_KEY]='PRIVATE_GENERATION';input.tickets[0].generation='PRIVATE_GENERATION';input.tickets[0].key='PRIVATE_DB_KEY';const result=await TicketFiles.validateBackup(input,validateStorage);assert(!JSON.stringify({...result,tickets:result.tickets.map(TicketFiles.metadata)}).includes('PRIVATE_'));});
 await test('Checksum mismatch and declared-size mismatch reject the entire restore',async()=>{
  const input=await backup();input.tickets[0].sha256='0'.repeat(64);await assert.rejects(TicketFiles.validateBackup(input,validateStorage),/checksum/);const size=await backup();size.tickets[0].size++;await assert.rejects(TicketFiles.validateBackup(size,validateStorage),/saved file data/);
 });
 await test('Duplicate IDs, unsupported backup versions and invalid ticket lists fail',async()=>{
  const input=await backup();input.tickets.push({...input.tickets[0]});await assert.rejects(TicketFiles.validateBackup(input,validateStorage),/duplicate/);
  for(const changed of [{version:3},{tickets:{}},{tickets:new Array(501).fill(null)}])await assert.rejects(TicketFiles.validateBackup(await backup(changed),validateStorage),/backup|tickets/);
  await assert.rejects(TicketFiles.validateBackup({format:'travel-itinerary-backup',version:1,storage,tickets:[]},validateStorage),/unsupported ticket format/);
 });
 await test('Aggregate restored ticket limit is enforced before decoding excess data',async()=>{
  const input=await backup();input.tickets=Array.from({length:6},(_,index)=>({...input.tickets[0],id:'ticket-'+index,size:TicketFiles.LIMITS.fileBytes,base64:'AAAA'}));
  await assert.rejects(TicketFiles.validateBackup(input,validateStorage),/50 MiB/);
 });
 await test('Legacy no-ticket listing and backup work without IndexedDB',async()=>{const x=withoutIDB(storage);assert.equal((await x.api.list()).length,0);const result=await x.api.exportBackup({store:{trips:{fictional:trip}}});assert.equal(result.version,2);assert.equal(result.tickets.length,0);assert.equal(result.storage.trips_v1,storage.trips_v1);assert(!Object.hasOwn(result.storage,TicketFiles.GENERATION_KEY));});
 await test('Legacy no-ticket restore works without IndexedDB and preserves checklist/expense strings',async()=>{const x=withoutIDB();const result=await x.api.restoreBackup({format:'travel-itinerary-backup',version:1,storage});assert.equal(result.ticketCount,0);assert.equal(x.values.expenses_fictional,storage.expenses_fictional);assert.equal(x.values.chk_fictional_0,'[0]');assert.equal(x.values.prep_fictional_passport,'true');assert(!Object.hasOwn(x.values,TicketFiles.GENERATION_KEY));assert.equal(x.commits.length,1);});
 await test('Prepared backups are frozen and reusable without decoding twice',async()=>{const x=withoutIDB();const prepared=await x.api.validateBackup({format:'travel-itinerary-backup',version:1,storage});assert(Object.isFrozen(prepared));assert(Object.isFrozen(prepared.storage));assert(Object.isFrozen(prepared.tickets));assert.equal(await x.api.validateBackup(prepared),prepared);const result=await x.api.restoreBackup(prepared);assert.equal(result.ticketCount,0);assert.equal(x.values.trips_v1,storage.trips_v1);});
 await test('Busy includes pending and queued work and resets after failure',async()=>{
  const x=withoutIDB(storage),app={store:{trips:{fictional:JSON.parse(JSON.stringify(trip))}}};let release;
  const delayed={size:png.length,type:'image/png',name:'gate.png',arrayBuffer:()=>new Promise(resolve=>{release=()=>resolve(png.slice().buffer);})};
  const adding=x.api.add(app,'fictional',0,0,delayed);assert(x.api.busy());const exporting=x.api.exportBackup(app);assert(x.api.busy());
  for(let tick=0;tick<10&&!release;tick++)await Promise.resolve();assert(release);release();await assert.rejects(adding,/storage is unavailable/);await exporting;assert.equal(x.api.busy(),false);
  const restoring=x.api.restoreBackup('invalid');assert(x.api.busy());await assert.rejects(restoring,/valid itinerary backup/);assert.equal(x.api.busy(),false);
  const fileExport=x.api.exportFile('missing');assert(x.api.busy());await assert.rejects(fileExport,/Ticket not found/);assert.equal(x.api.busy(),false);
 });
 await test('Export rejects a changed relevant storage snapshot instead of returning mixed data',async()=>{
  const x=withoutIDB(storage),original=x.AppData.snapshot;let reads=0;x.AppData.snapshot=()=>{const value=original();if(++reads===2)value.trips_v1='{}';return value;};
  await assert.rejects(x.api.exportBackup({store:{trips:{fictional:trip}}}),/changed while preparing the backup/);assert.equal(x.api.busy(),false);
 });
 await test('Ticket read fails intelligibly without creating a missing database record',async()=>{const x=withoutIDB();await assert.rejects(x.api.createObjectURL('missing'),/Ticket not found/);assert.equal(x.commits.length,0);});
 const failed=results.filter(result=>result.status==='failed');results.forEach(result=>console.log((result.status==='passed'?'PASS':'FAIL')+' '+result.name+(result.message?'\n'+result.message:'')));console.log('\n'+(results.length-failed.length)+' passed, '+failed.length+' failed');if(failed.length)process.exitCode=1;
})();
