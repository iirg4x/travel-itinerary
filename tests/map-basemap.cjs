'use strict';
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { runInNewContext } = require('node:vm');
const { moduleBody } = require('./helpers/source.cjs');
const manifest = readFileSync('service-worker.js','utf8');
assert.match(manifest, /'\.\/assets\/atlas\/overview\.json'/);

function harness({fails=false}={}){
  const changes=[],layers=[],mounted=[];
  const connect=runInNewContext(moduleBody('map-basemap.js')+'\nconnectBasemap',{
    setTimeout,clearTimeout,queueMicrotask,
    loadAtlas:()=>fails?Promise.reject(new Error('no atlas')):Promise.resolve({land:[]}),
    mountAtlas:(_L,_map,data)=>{mounted.push(data);return ()=>mounted.splice(0);}
  });
  const L={tileLayer(){
    const events={};
    const tile={on(name,fn){events[name]=fn;},addTo(){return this;},remove(){this.removed=true;},emit(name){events[name]?.();}};
    layers.push(tile);return tile;
  }};
  const link=connect(L,{},change=>changes.push(change));
  return {link,changes,layers,mounted,last:()=>changes.at(-1)};
}
const tick=()=>new Promise(resolve=>setImmediate(resolve));
(async()=>{
  let h=harness();
  h.link.setOnline(false);
  await tick();
  assert.equal(h.layers.length,0,'offline requests no remote tiles');
  assert.equal(h.mounted.length,1);
  assert.equal(h.last().local,true);
  assert.equal(h.last().live,false);

  h.link.setOnline(true);
  let tile=h.layers.at(-1);
  tile.emit('tileerror');tile.emit('load');
  await tick();
  assert.equal(tile.removed,true);
  assert.equal(h.last().local,true);
  assert.equal(h.last().retry,true);
  assert.equal(h.last().failed,false);

  h.link.setOnline(true);
  tile=h.layers.at(-1);
  tile.emit('tileload');
  assert.equal(h.last().live,true);
  assert.equal(h.last().local,true);
  tile.emit('loading');tile.emit('tileerror');tile.emit('load');
  assert.equal(h.last().partial,true);
  tile.emit('loading');tile.emit('load');
  assert.equal(h.last().partial,false);
  h.link.setOnline(false);
  assert.equal(tile.removed,true);
  assert.equal(h.last().local,true);
  assert.equal(h.last().live,false);
  h.link.dispose();
  assert.equal(h.mounted.length,0,'atlas listeners disconnect before Leaflet removal');
  const changes=h.changes.length;
  tile.emit('tileload');assert.equal(h.changes.length,changes,'stale callbacks do not reach a disposed map');

  h=harness({fails:true});
  h.link.setOnline(false);
  await tick();
  assert.equal(h.last().failed,true,'last-resort schematic when neither base is available');
  h.link.dispose();
  console.log('PASS Offline geography, first-batch failure, retry, partial recovery, disposal and last resort');
})().catch(error=>{console.error(error);process.exitCode=1;});
