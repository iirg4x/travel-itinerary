'use strict';
const assert=require('node:assert/strict');
(async()=>{
  const {coordinatePair,coordinatesInLink,prepareMapLocations,resolveMapLocations}=await import('../assets/map-locations.js');
  assert.deepEqual(coordinatePair(' 46.2 ','+6.1'),[46.2,6.1]);
  assert.equal(coordinatePair(null,null),null);
  assert.equal(coordinatePair('',false),null);
  assert.equal(coordinatePair('0x1','12'),null);
  assert.equal(coordinatePair(90.1,6),null);
  assert.deepEqual(coordinatesInLink('https://www.google.com/maps/search/?api=1&query=46.2%2C6.1'),[46.2,6.1]);
  assert.deepEqual(coordinatesInLink('https://maps.apple.com/?daddr=46.2,6.1'),[46.2,6.1]);
  assert.equal(coordinatesInLink('https://www.google.com/maps/@46.2,6.1,14z'),null,'viewport coordinates are not a pin');
  assert.equal(coordinatesInLink('https://www.google.com.evil.test/maps/search/?query=46.2,6.1'),null);
  const trip={name:'Switzerland vacation'};
  const day={town:'Vevey',timeline:[{label:'Geneva Airport — arrivals'},{placeQuery:'Chillon Castle Veytaux'},
    {placeQuery:'Geneva Airport, France'},{label:'Unspecified dinner'},{placeQuery:'Geneva Airport',lat:47,lon:8}]};
  assert.equal(prepareMapLocations({timeline:[{label:'Hotel'}]},{name:'Japan'}),undefined);
  await prepareMapLocations(day,trip);
  const snapshot=JSON.stringify(day),resolved=resolveMapLocations(day,trip);
  assert(resolved.center&&Math.abs(resolved.center[0]-46.46)<.04);
  assert.deepEqual(resolved.pins.map(p=>p.source),['recognized','recognized',null,null,'saved']);
  assert(Math.abs(resolved.pins[0].point[0]-46.23)<.02);
  assert.deepEqual(resolved.pins[4].point,[47,8]);
  assert.equal(JSON.stringify(day),snapshot,'view-only restoration');
  assert.equal(resolveMapLocations({timeline:[{placeQuery:'Geneva Airport'}]},{name:'USA'}).pins[0].point,null);
  const repeated=resolveMapLocations({timeline:[
    {placeQuery:'Fictional station',lat:1,lon:2},{placeQuery:'Fictional station'},
    {placeQuery:'Explicit pin',directionsUrl:'https://www.google.com/maps/dir/?api=1&destination=3%2C4'}]});
  assert.equal(repeated.pins[1].source,'same-place');
  assert.deepEqual(repeated.pins[1].point,[1,2]);
  assert.deepEqual(repeated.pins[2].point,[3,4]);
  const conflict=resolveMapLocations({timeline:[
    {placeQuery:'Fictional station',lat:1,lon:2},{placeQuery:'Fictional station'},
    {placeQuery:'Fictional station',lat:2,lon:3}]});
  assert.equal(conflict.pins[1].point,null,'conflicting matches stay unpinned');
  console.log('PASS Legacy pins, exact public place names, bounded map links, ambiguity and read-only storage');
})().catch(error=>{console.error(error);process.exitCode=1;});
