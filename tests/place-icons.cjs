const assert=require('node:assert/strict');
const {optionalStop,placeChoices,placeIconFor,placeIconSVG,stopDisplayLabel,validPlaceIcon}=require('../assets/place-icons.js');
const sample=require('../assets/examples/japan-example.json');
assert.deepEqual(sample.days[2].timeline.map(placeIconFor),['bus','station','park','cable','bus','hotel']);
assert.equal(placeIconFor({label:'Park',placeIcon:'landmark'}),'landmark');
assert.equal(placeIconFor({label:'Unclassified thing',placeQuery:'Example Restaurant',placeIcon:'constructor'}),'food');
assert.equal(placeIconFor({label:'Unclassified thing'}),'pin');
assert.equal(placeChoices.length,37,'all 36 supplied symbols plus the fallback pin');
for(const [label,id] of [['Lake Geneva','lake'],['Mountain trail','mountain'],['Town waterfall','waterfall'],['Shuttle terminal','bus'],['Airport terminal','airport'],['Café','cafe'],['City supermarket','groceries'],['Hotel return','hotel'],['Car park','parking'],['Castle','castle'],['Shrine','temple'],['Hot spring','hot-spring'],['Mosque','mosque'],['Fuel stop','fuel']]){
 assert.equal(placeIconFor({label}),id);
 assert.match(placeIconSVG(id),/fill-rule="evenodd"/);
}
assert.equal(validPlaceIcon('__proto__'),false);
assert.equal(new Set(placeChoices.map(x=>placeIconSVG(x.id))).size,placeChoices.length);
assert.equal(placeIconSVG('<script>'),placeIconSVG('pin'));
assert.equal(optionalStop({label:'Ropeway (optional)'}),true);
assert.equal(optionalStop({label:'Ropeway (optional)',optional:false}),false);
assert.equal(optionalStop({label:'Optional rental available',optional:'true'}),false);
assert.equal(optionalStop(sample.days[2].timeline[3]),true);
assert.equal(stopDisplayLabel({label:'Ropeway (optional)'}),'Ropeway');
assert.equal(stopDisplayLabel({label:'Ropeway (optional rental)'}),'Ropeway (optional rental)');
console.log('PASS Place icon catalog, appearance inference, safe fallback and optional metadata');
