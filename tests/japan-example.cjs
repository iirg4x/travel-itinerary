'use strict';
const assert=require('node:assert/strict');
const sample=require('../assets/examples/japan-example.json');
const {ItineraryModel}=require('../assets/itinerary-model.js');
const {resolveMapLocations,googleStopURL}=require('../assets/map-locations.js');
assert.equal(sample.days.length,7);
assert.equal(sample.startDate,sample.days[0].date);
assert.equal(sample.endDate,sample.days.at(-1).date);
assert.equal(sample.timeZone,'Asia/Tokyo');
assert.equal(sample.baseCurrency,'JPY');
assert.equal(sample.homeCurrency,'AED');
for(const [index,day] of sample.days.entries()){
 assert.equal(Date.parse(day.date)-Date.parse(sample.startDate),index*86_400_000);
 assert.ok(day.timeline.length>=2&&day.timeline.length<=5);
 assert.ok(day.timeline.every((stop,i)=>!i||stop.time>day.timeline[i-1].time));
 const groups=ItineraryModel.groupDay(day,sample);
 assert.deepEqual(groups.flatMap(group=>group.entries.map(entry=>entry.stop)),day.timeline);
 const {pins}=resolveMapLocations(day,sample);
 assert.ok(pins.every(({point,source})=>source==='saved'&&point[0]>=34&&point[0]<36&&point[1]>=135&&point[1]<141));
 assert.ok(day.timeline.every((stop,i)=>googleStopURL(stop,pins[i]).startsWith('https://www.google.com/maps/')));
}
assert.ok(ItineraryModel.groupDay(sample.days[2],sample).some(group=>group.subgroups.length>=3));
assert.equal(ItineraryModel.incomingLeg(sample.days[3],sample,1)?.leaveBy?.time,'09:10');
assert.deepEqual(resolveMapLocations(sample.days[2],sample).pins[1].point,resolveMapLocations(sample.days[2],sample).pins[4].point);
console.log('PASS Japan example dates, concise timelines, groups, pins, station reuse, and transfer estimate');
