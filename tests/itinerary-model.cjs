'use strict';
const assert = require('node:assert/strict');
const model = require('../assets/itinerary-model.js').default;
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
test('Explicit geographic fields project without altering their source representation',()=>{
 const timeline=[{label:'Gate',region:'Garden quarter',city:'Eastbank'},{label:'Gallery',location:{region:'Garden quarter',town:'Eastbank',address:'18 River Lane'}},{label:'Dock',mainArea:'Harbour',subArea:'South pier'}];
 const before=JSON.stringify(timeline),p=model.projectDay({timeline});
 assert.deepEqual(p.map(x=>[x.area,x.subarea]),[['Garden quarter','Eastbank'],['Garden quarter','Eastbank'],['Harbour','South pier']]);
 assert.equal(model.locationLabel(timeline[1]),'18 River Lane');assert.equal(JSON.stringify(timeline),before);
});
test('Explicit blank grouping disables automatic grouping and individual blank subarea wins',()=>{
 const day={town:'Vevey',title:'Example day',timeline:[{label:'Visit',placeQuery:'Montreux Switzerland',area:'',subarea:''},{label:'Visit',placeQuery:'Montreux Switzerland',subarea:''}]};
 const p=model.projectDay(day);assert.deepEqual([p[0].area,p[0].subarea],['','']);assert.deepEqual([p[1].area,p[1].subarea],['Swiss Riviera','']);
});
test('Public region aliases require source geography and respect contradictory coordinates',()=>{
 assert.equal(model.metadata({label:'Montreux cafe'}).area,'');
 assert.equal(model.metadata({label:'Montreux cafe',lat:25,lon:55,placeQuery:'Montreux Switzerland'},{trip:{country:'Switzerland'}}).area,'');
 assert.deepEqual(model.metadata({label:'Visit',placeQuery:'Chexbres Switzerland'}),{area:'Lavaux',subarea:'Chexbres',source:'place'});
 assert.deepEqual(model.metadata({label:'Visit',placeQuery:'Château de Chillon Veytaux Switzerland'}),{area:'Swiss Riviera',subarea:'Veytaux',source:'place'});
});
test('A saved concrete place takes precedence over a destination mentioned in an activity title',()=>{
 const p=model.metadata({label:'Leave Montreux for Chexbres',placeQuery:'Montreux Switzerland'});assert.equal(p.area,'Swiss Riviera');assert.equal(p.subarea,'Montreux');
 const day={title:'Pine Valley — a day outdoors',timeline:[{label:'Leave hotel for Pine Valley',placeQuery:'Bluewater Hotel'},{label:'Pine Valley lookout',placeQuery:'Pine Valley lookout'},{label:'Pine Valley lake',placeQuery:'Pine Valley lake'}]};
 const q=model.projectDay(day);assert.equal(q[0].area,'');assert.equal(q[1].area,'Pine Valley');assert.equal(q[2].area,'Pine Valley');
});
test('Several source-named towns can share a verified region without assigning one town',()=>{
 const p=model.metadata({label:'Meal in Vevey / Montreux'},{trip:{country:'Switzerland'}});assert.equal(p.area,'Swiss Riviera');assert.equal(p.subarea,'');
 const q=model.metadata({label:'Choose Chexbres or Montreux'},{trip:{country:'Switzerland'}});assert.equal(q.area,'');assert.equal(q.subarea,'');
});
test('Adjacent saved places can share a source prefix while an unlocated meal breaks the run',()=>{
 const day={timeline:[{label:'Lookout',placeQuery:'Pine Valley north lookout'},{label:'Boat',placeQuery:'Pine Valley boat dock'},{label:'Meal'},{label:'Return',placeQuery:'Pine Valley north lookout'}]};
 const groups=model.groupDay(day);assert.deepEqual(groups.map(g=>[g.area,g.entries.length]),[['Pine Valley',2],['',2]]);assert.deepEqual(groups.flatMap(g=>g.entries.map(x=>x.index)),[0,1,2,3]);
 const generic=model.groupDay({timeline:[{label:'One',placeQuery:'National Park entrance'},{label:'Two',placeQuery:'National Park lunch'}]});assert.equal(generic[0].area,'');
});
test('A day source name groups only consecutive matching places and explicitly named meals',()=>{
 const day={title:'Cedar Heights — cloud road',town:'Unrelated base',timeline:[{label:'View',placeQuery:'Cedar Heights viewpoint'},{label:'Lunch in Cedar Heights'},{label:'Refuel'},{label:'Later visit',placeQuery:'Cedar Heights viewpoint'}]};
 const p=model.projectDay(day);assert.deepEqual(p.map(x=>x.area),['Cedar Heights','Cedar Heights','','']);
});
test('Airport pickup context is narrow and does not assign a new location or coordinates',()=>{
 const arrival={label:'Land and clear customs',placeQuery:'Rivergate Airport'};
 const pickup={label:'Pick up rental car — head east toward the coast',note:'',kind:'normal'};
 const before=JSON.stringify([arrival,pickup]);const p=model.projectDay({timeline:[arrival,pickup]});assert.equal(p[1].area,'Rivergate Airport');assert.equal(p[1].subarea,'');assert.equal(JSON.stringify([arrival,pickup]),before);assert.equal(model.coordinates(pickup),null);
 for(const changed of [{...pickup,label:'Pick up rental car at the city desk — head east'},{...pickup,placeQuery:'City rental desk'},{...pickup,location:{name:'City rental desk'}},{...pickup,directionsUrl:'https://example.com/city-desk'},{...pickup,area:''},{label:'Lunch'},{label:'Drive east'}])assert.equal(model.projectDay({timeline:[arrival,changed]})[1].area,'');
 assert.equal(model.projectDay({timeline:[{label:'Airport shopping',placeQuery:'Rivergate Airport'},pickup]})[1].area,'');
});
test('Duplicate query copy is suppressed despite punctuation and translations, while addresses remain',()=>{
 assert.equal(model.locationLabel({label:'Vineyard — east viewpoint',placeQuery:'Vineyard East Viewpoint Switzerland'}),'');
 assert.equal(model.locationLabel({label:'Harbour promenade walk',placeQuery:'Harbour Promenade Oman'}),'');
 assert.equal(model.locationLabel({label:'Chillon Castle — exterior photos',placeQuery:'Chateau de Chillon Veytaux Switzerland'},{area:'Swiss Riviera',subarea:'Veytaux'}),'');
 assert.equal(model.locationLabel({label:'East gate',placeQuery:'East gate, 18 River Road'}),'East gate, 18 River Road');
 assert.equal(model.locationLabel({label:'Garden visit',placeQuery:'Garden west entrance'}),'Garden west entrance');
});
test('Frozen untagged inputs remain unchanged, occurrence identity survives repeat projection',()=>{
 const day=Object.freeze({title:'Pine Valley — explore',timeline:Object.freeze([Object.freeze({label:'View',placeQuery:'Pine Valley lookout',_visitId:'one',unknown:{keep:true}}),Object.freeze({label:'Lake',placeQuery:'Pine Valley lake',_visitId:'two'})])});
 const before=JSON.stringify(day);for(let i=0;i<3;i++){const groups=model.groupDay(day);assert.equal(groups[0].entries[0].stop,day.timeline[0]);assert.equal(groups[0].entries[1].stop,day.timeline[1]);}assert.equal(JSON.stringify(day),before);
});
test('Hyphenated shared names preserve exact source prefix rather than borrowing a POI suffix',()=>{
 const groups=model.groupDay({timeline:[{label:'Waterfront',placeQuery:'Saint-Marlow waterfront'},{label:'Museum',placeQuery:'Saint-Marlow museum'}]});assert.equal(groups[0].area,'Saint-Marlow');assert.equal(groups[0].entries.length,2);
});
test('Unknown or cross-region alternatives stay unresolved, even beside a known town',()=>{
 for(const label of ['Meal in Vevey / Bern','Meal in Vevey or an unknown town','Choose Chexbres / Montreux'])assert.equal(model.metadata({label},{trip:{country:'Switzerland'}}).area,'');
 const p=model.metadata({label:'Meal in Vevey / Montreux'},{trip:{country:'Switzerland'}});assert.equal(p.area,'Swiss Riviera');assert.equal(p.subarea,'');
});
test('Subtitles preserve entrance, access and address information beyond the stop name',()=>{
 for(const query of ['Museum north entrance','Museum parking','Museum reception desk','Museum West Street'])assert.equal(model.locationLabel({label:'Museum',placeQuery:query}),query);
 assert.equal(model.locationLabel({label:'Museum north entrance',placeQuery:'Museum North Entrance Switzerland'}),'');
});
test('Unknown route endpoints and conjunction choices do not collapse into the recognized town',()=>{
 for(const label of ['Drive from Vevey to Bern','Meal in Vevey & Bern','Vevey and Bern','Train from Bern to Vevey','Vevey → Bern'])assert.equal(model.metadata({label},{trip:{country:'Switzerland'}}).area,'');
 const concrete=model.metadata({label:'Drive from Vevey to Bern',placeQuery:'Vevey Switzerland'});assert.equal(concrete.area,'Swiss Riviera');assert.equal(concrete.subarea,'Vevey');
});
test('An explicit non-Swiss stop or day country overrides a broader Swiss trip context',()=>{
 for(const country of ['Oman','France','United Arab Emirates'])assert.equal(model.metadata({label:'Vevey cafe',country},{trip:{country:'Switzerland'}}).area,'');
 assert.equal(model.metadata({label:'Vevey cafe',location:{country:'France'}},{trip:{country:'Switzerland'}}).area,'');
 assert.equal(model.metadata({label:'Vevey cafe'},{day:{country:'Oman'},trip:{country:'Switzerland'}}).area,'');
 assert.equal(model.metadata({label:'Vevey cafe',country:'CH'}).area,'Swiss Riviera');
 assert.equal(model.metadata({label:'Vevey cafe',country:'Switzerland',lat:25,lon:55}).area,'');
});
test('Area-only edits retain source-derived towns only within the same named region',()=>{
 const context={trip:{country:'Switzerland'}};
 assert.equal(model.metadata({label:'Visit',placeQuery:'Vevey Switzerland',area:'Swiss Riviera'},context).subarea,'Vevey');
 assert.equal(model.metadata({label:'Visit',placeQuery:'Vevey Switzerland',area:'My places'},context).subarea,'');
 assert.equal(model.metadata({label:'Visit',placeQuery:'Vevey Switzerland',area:'Swiss Riviera',subarea:''},context).subarea,'');
 assert.equal(model.metadata({label:'Meal in Vevey / Montreux',area:'Swiss Riviera'},context).subarea,'');
 assert.equal(model.metadata({label:'Visit',placeQuery:'Vevey Switzerland',area:'',subarea:''},context).area,'');
});
test('An explicit foreign country suffix in the saved place beats broader Swiss context',()=>{
 const context={trip:{name:'Switzerland'},day:{country:'Switzerland'}};
 for(const placeQuery of ['Vevey Florida USA','Vevey, United States','Vevey, France','Vevey Oman'])assert.equal(model.metadata({label:'Visit',placeQuery},context).area,'');
 assert.equal(model.metadata({label:'Visit',location:{name:'Vevey',address:'Florida USA'}},context).area,'');
 assert.equal(model.metadata({label:'Visit',placeQuery:'Vevey waterfront'},context).area,'Swiss Riviera');
 assert.equal(model.metadata({label:'Visit',placeQuery:'Vevey, Switzerland'},context).area,'Swiss Riviera');
});
function travelFixture(options={}){
 const {date,time,minutes,zone,origin,destination,day,trip}={date:'2027-06-01',time:'10:00',minutes:35,zone:'Asia/Dubai',origin:{},destination:{},day:{},trip:{},...options};
 const current={date,...day,timeline:[{label:'Sample origin',_visitId:'origin',...origin},{label:'Sample destination',_visitId:'destination',time,incomingTravelMinutes:minutes,...destination}]};
 return {day:current,trip:{timeZone:zone,days:[current],...trip}};
}
test('Next-stop context uses one source item in parking, hours, note, tip and duration priority order',()=>{
 const s={note:'Bring the pass',stopInfo:{parking:'North garage',hours:'09:00–17:00',tip:'Use the west gate',duration:'45 min'}};
 const expected=[['parking','North garage'],['hours','09:00–17:00'],['note','Bring the pass'],['tip','Use the west gate'],['duration','45 min']];
 for(const [field,value]of expected){const result=model.nextContext(s,{baseCurrency:'CHF'});assert.equal(result.value,value);assert.equal(typeof result.label,'string');assert(result.label.length>0);if(field==='note')delete s.note;else delete s.stopInfo[field];}
 assert.equal(model.nextContext(s,{}),null);
});
test('Next-stop context skips blank or unsupported values without inventing advice or rewriting data',()=>{
 const s={label:'Sample museum',note:'  Bring the pass  ',stopInfo:{parking:'  ',hours:{unknown:true},tip:null,duration:[]},unknown:{retain:true}},before=JSON.stringify(s);
 assert.equal(model.nextContext(s,{}).value,'Bring the pass');assert.equal(JSON.stringify(s),before);
 for(const value of [{},null,{stopInfo:{}},{note:false,stopInfo:{parking:12}}])assert.equal(model.nextContext(value,{}),null);
});
test('An entry fee is available as last-resort context, including zero, without becoming a fabricated rate',()=>{
 const free=model.nextContext({stopInfo:{fee:0}},{baseCurrency:'CHF'});assert(free);assert.equal(free.label,'Entry');assert(/0|free/i.test(free.value));
 const paid=model.nextContext({stopInfo:{fee:12}},{baseCurrency:'CHF'});assert(paid);assert.equal(paid.label,'Entry');assert(paid.value.includes('12'));assert(paid.value.includes('CHF'));
 assert.equal(model.nextContext({stopInfo:{fee:{unrecognized:12}}},{baseCurrency:'CHF'}),null);
});
test('A legacy chf fee key keeps the existing trip-base-currency semantics',()=>{
 const s={stopInfo:{fee:{chf:18,note:'Pay at entrance'}},unknown:{retain:true}},before=JSON.stringify(s),context=model.nextContext(s,{baseCurrency:'EUR'});assert.equal(context.label,'Entry');assert.equal(context.value,'EUR 18');assert.equal(JSON.stringify(s),before);
});
test('Incoming travel accepts only explicitly provided finite nonnegative integer minutes',()=>{
 for(const minutes of [undefined,null,'35',-1,1.5,NaN,Infinity,{},true]){const x=travelFixture({minutes});assert.equal(model.incomingLeg(x.day,x.trip,1),null,String(minutes));}
 for(const [minutes,duration]of [[0,'0 min'],[35,'35 min'],[65,'1 h 5 min']]){const x=travelFixture({minutes}),leg=model.incomingLeg(x.day,x.trip,1);assert.equal(leg.minutes,minutes);assert.equal(leg.duration,duration);assert.equal(leg.label,'Est. '+leg.duration);}
 const x=travelFixture();for(const index of [0,-1,2,1.5,NaN])assert.equal(model.incomingLeg(x.day,x.trip,index),null);
});
test('Missing time zones retain the provided duration while withholding a leave-by clock',()=>{
 const x=travelFixture({zone:undefined}),before=JSON.stringify(x),leg=model.incomingLeg(x.day,x.trip,1);assert.equal(leg.minutes,35);assert.equal(leg.duration,'35 min');assert.equal(leg.leaveBy,null);assert.equal(JSON.stringify(x),before);
});
test('A travel binding applies only to its actual immediately preceding occurrence',()=>{
 const x=travelFixture({destination:{incomingTravelFromStopId:'origin'}});assert.equal(model.incomingLeg(x.day,x.trip,1).minutes,35);
 x.day.timeline.unshift({label:'Other source',_visitId:'other'});assert.equal(model.incomingLeg(x.day,x.trip,2).minutes,35);
 x.day.timeline.splice(1,1);const before=JSON.stringify(x);assert.equal(model.incomingLeg(x.day,x.trip,1),null);assert.equal(JSON.stringify(x),before);assert.equal(x.day.timeline[1].incomingTravelFromStopId,'origin');
});
test('Exact H:mm or HH:mm clocks allow leave-by; invalid, ranged and descriptive clocks do not',()=>{
 for(const time of ['9:05','09:05']){const x=travelFixture({time});assert.deepEqual(model.incomingLeg(x.day,x.trip,1).leaveBy,{date:'2027-06-01',time:'08:30',timeZone:'Asia/Dubai'});}
 for(const time of ['',undefined,'9','9:5','24:00','12:60','09:00–10:00','09:00-10:00','9 am','around 09:00']){const x=travelFixture({time}),leg=model.incomingLeg(x.day,x.trip,1);assert.equal(leg.minutes,35);assert.equal(leg.leaveBy,null,String(time));}
});
test('A missing or impossible day date cannot produce a misleading leave-by date',()=>{
 for(const date of [undefined,'','2027-02-29','2027-02-30','2027-13-01','2027-6-01','not a date']){const x=travelFixture({date}),leg=model.incomingLeg(x.day,x.trip,1);assert.equal(leg.minutes,35);assert.equal(leg.leaveBy,null,String(date));}
 const leap=travelFixture({date:'2028-02-29'});assert.equal(model.incomingLeg(leap.day,leap.trip,1).leaveBy.date,'2028-02-29');
});
test('A legacy implicit day date uses its established trip-day index without modifying source dates',()=>{
 const x=travelFixture({date:undefined,trip:{startDate:'2027-06-01'}});x.trip.days.unshift({title:'Earlier day',timeline:[]});const before=JSON.stringify(x);
 assert.deepEqual(model.incomingLeg(x.day,x.trip,1).leaveBy,{date:'2027-06-02',time:'09:25',timeZone:'Asia/Dubai'});assert.equal(JSON.stringify(x),before);
});
test('Departure uses the origin zone while arrival uses destination then day/trip zone precedence',()=>{
 const cross=travelFixture({minutes:60,zone:'UTC',day:{timeZone:'Asia/Dubai'},origin:{timeZone:'Europe/London'},destination:{timeZone:'Europe/Paris'}});
 assert.deepEqual(model.incomingLeg(cross.day,cross.trip,1).leaveBy,{date:'2027-06-01',time:'08:00',timeZone:'Europe/London'});
 delete cross.day.timeline[0].timeZone;assert.deepEqual(model.incomingLeg(cross.day,cross.trip,1).leaveBy,{date:'2027-06-01',time:'11:00',timeZone:'Asia/Dubai'});
 delete cross.day.timeline[1].timeZone;assert.deepEqual(model.incomingLeg(cross.day,cross.trip,1).leaveBy,{date:'2027-06-01',time:'09:00',timeZone:'Asia/Dubai'});
});
test('Explicit invalid effective zones never silently fall back to another clock',()=>{
 for(const fields of [{origin:{timeZone:'Mars/Olympus'}},{destination:{timeZone:'Mars/Olympus'}},{day:{timeZone:'Mars/Olympus'}},{zone:'Mars/Olympus'}]){const x=travelFixture(fields),leg=model.incomingLeg(x.day,x.trip,1);assert.equal(leg.minutes,35);assert.equal(leg.leaveBy,null);}
});
test('Nonexistent spring and ambiguous autumn arrival clocks omit leave-by, retaining travel duration',()=>{
 for(const date of ['2027-03-28','2027-10-31']){const x=travelFixture({date,time:'01:30',zone:'Europe/London'}),leg=model.incomingLeg(x.day,x.trip,1);assert.equal(leg.minutes,35);assert.equal(leg.leaveBy,null,date);}
});
test('DST leave-by subtracts elapsed minutes instead of naive wall-clock minutes',()=>{
 const spring=travelFixture({date:'2027-03-28',time:'02:30',minutes:60,zone:'Europe/London'});assert.deepEqual(model.incomingLeg(spring.day,spring.trip,1).leaveBy,{date:'2027-03-28',time:'00:30',timeZone:'Europe/London'});
 const autumn=travelFixture({date:'2027-10-31',time:'02:30',minutes:120,zone:'Europe/London'});assert.deepEqual(model.incomingLeg(autumn.day,autumn.trip,1).leaveBy,{date:'2027-10-31',time:'01:30',timeZone:'Europe/London'});
});
test('Leave-by carries the previous calendar date across local midnight',()=>{
 const x=travelFixture({date:'2027-06-02',time:'00:15',minutes:30});assert.deepEqual(model.incomingLeg(x.day,x.trip,1).leaveBy,{date:'2027-06-01',time:'23:45',timeZone:'Asia/Dubai'});
});
test('Context and travel projection leave frozen source metadata, IDs and unknown fields untouched',()=>{
 const x=travelFixture({destination:{incomingTravelFromStopId:'origin',fromStopId:'unrelated-source',stopInfo:{parking:'North garage'},unknown:{keep:[1,2]}}}),before=JSON.stringify(x);
 x.day.timeline.forEach(s=>{if(s.stopInfo)Object.freeze(s.stopInfo);Object.freeze(s);});Object.freeze(x.day.timeline);Object.freeze(x.day);Object.freeze(x.trip);
 for(let i=0;i<3;i++){assert.equal(model.nextContext(x.day.timeline[1],x.trip).value,'North garage');assert.equal(model.incomingLeg(x.day,x.trip,1).minutes,35);}assert.equal(JSON.stringify(x),before);
});
console.log(JSON.stringify({tests:results.length,passed:results.filter(x=>x.status==='passed').length,results},null,2));
if(results.some(x=>x.status==='failed'))process.exitCode=1;
