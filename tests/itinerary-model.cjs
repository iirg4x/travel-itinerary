'use strict';
const assert = require('node:assert/strict');
const model = require('../assets/itinerary-model.js');
const results=[];
function test(name,fn){try{fn();results.push({name,status:'passed'});}catch(e){results.push({name,status:'failed',message:e.stack});}}
const stop=(label,area='',subarea='')=>({label,area,subarea});
test('Grouping preserves chronology, every original occurrence and object identity',()=>{
 const timeline=[stop('Arrival','Port district'),stop('Pickup','Port district'),stop('Lookout','Ridge'),stop('Museum','Old quarter','East side'),stop('Garden','Old quarter','East side'),stop('Harbour walk','Old quarter','Waterfront'),stop('Return','Port district')];
 const before=JSON.stringify(timeline),groups=model.groupDay({timeline});
 assert.deepEqual(groups.map(g=>g.area),['Port district','Ridge','Old quarter','Port district']);
 assert.deepEqual(groups[2].subgroups.map(g=>g.subarea),['East side','Waterfront']);
 assert.deepEqual(groups.flatMap(g=>g.entries.map(e=>e.index)),[0,1,2,3,4,5,6]);
 groups.flatMap(g=>g.entries).forEach(e=>assert.equal(e.stop,timeline[e.index]));
 assert.equal(JSON.stringify(timeline),before);
});
test('Legacy location, map query, day town and coordinates do not invent area metadata',()=>{
 const groups=model.groupDay({town:'Fictional town',timeline:[{label:'Arrival',location:'Port',placeQuery:'Port, Fictional town',lat:10,lon:20},{label:'Pickup',location:'Port',lat:10,lon:20}]});
 assert.equal(groups.length,1);assert.equal(groups[0].area,'');assert.equal(groups[0].subgroups[0].subarea,'');
});
test('Unknown area values are ignored without mutation; whitespace and case reuse one contiguous heading',()=>{
 const timeline=[stop('One','  Garden   district '),stop('Two','garden district'),{label:'Three',area:{private:'keep'},subarea:12}];
 const groups=model.groupDay({timeline});assert.equal(groups.length,2);assert.equal(groups[0].area,'Garden district');assert.equal(groups[1].area,'');assert.deepEqual(timeline[2].area,{private:'keep'});
});
test('Repeated subareas are separate contiguous groups, never reordered',()=>{
 const groups=model.groupDay({timeline:[stop('One','City','East'),stop('Two','City','West'),stop('Three','City','East')]});assert.deepEqual(groups[0].subgroups.map(g=>g.subarea),['East','West','East']);
});
test('Subarea may be named without fabricating a main area',()=>{const groups=model.groupDay({timeline:[stop('One','','East'),stop('Two','','East')]});assert.equal(groups[0].area,'');assert.equal(groups[0].subgroups[0].subarea,'East');});
test('Redundant label, area and subarea subtitles are suppressed',()=>{
 assert.equal(model.locationLabel({label:'East gate',placeQuery:' East gate '}),'');assert.equal(model.locationLabel({label:'East gate',placeQuery:'Fictional Bellora east gate'}),'');assert.equal(model.locationLabel({label:'East gate',location:'Garden district'},{area:'Garden district'}),'');assert.equal(model.locationLabel({label:'East gate',location:'Garden district'},{subarea:'Garden district'}),'');assert.equal(model.locationLabel({label:'East gate',location:'Entrance on Lane 2'}),'Entrance on Lane 2');
 assert.equal(model.heading('East gate',[{stop:{label:'East gate'}}]),'');assert.equal(model.heading('District',[{stop:{label:'One'}},{stop:{label:'Two'}}]),'District');assert.equal(model.heading('East',[], 'East'),'');
});
test('Coordinate checks reject absent, coerced, nonfinite and out-of-range points',()=>{
 for(const value of [{},{lat:null,lon:null},{lat:'10',lon:'20'},{lat:91,lon:1},{lat:0,lon:181},{lat:NaN,lon:1},{lat:Infinity,lon:1}])assert.equal(model.coordinates(value),null);
 assert.deepEqual(model.coordinates({lat:0,lon:0}),[0,0]);assert.deepEqual(model.coordinates({lat:-90,lon:180}),[-90,180]);
});
test('Directions prefer safe explicit links, then alias, query and verified coordinates',()=>{
 assert.equal(model.directions({directionsUrl:'https://example.com/route',mapUrl:'https://example.com/old',placeQuery:'Garden'}),'https://example.com/route');
 assert.equal(model.directions({directionsUrl:'javascript:alert(1)',mapUrl:'https://example.com/old'}),'https://example.com/old');
 assert.equal(model.directions({placeQuery:'Garden East',lat:10,lon:20}),'https://www.google.com/maps/search/Garden%20East');assert.equal(model.directions({lat:10,lon:20}),'https://www.google.com/maps/search/10%2C20');assert.equal(model.directions({directionsUrl:'data:text/html,test',lat:null,lon:null}),'');
});
test('Same coordinates and repeated places remain separate occurrences across days',()=>{
 const first={timeline:[{label:'Arrival',area:'Port',lat:10,lon:20},{label:'Pickup',area:'Port',lat:10,lon:20}]},second={timeline:[{label:'Return',area:'Port',lat:10,lon:20}]};
 const a=model.groupDay(first)[0].entries,b=model.groupDay(second)[0].entries;assert.equal(a.length,2);assert.equal(b.length,1);assert.notEqual(a[0].stop,a[1].stop);assert.notEqual(a[0].stop,b[0].stop);assert.deepEqual(a.map(e=>e.index),[0,1]);
});
test('Empty or missing day timelines return an empty group list',()=>{assert.deepEqual(model.groupDay(null),[]);assert.deepEqual(model.groupDay({timeline:[]}),[]);});
console.log(JSON.stringify({tests:results.length,passed:results.filter(x=>x.status==='passed').length,results},null,2));
if(results.some(x=>x.status==='failed'))process.exitCode=1;
