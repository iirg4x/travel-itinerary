import { aliases, entries } from './swiss-places-data.js';

/* Locally indexed official place names. Deliberately no fuzzy ranking,
   network geocoder, or matching arbitrary words against settlement names. */
let index;
function named(key,kind){
  if(!index){
    index=new Map();
    for(const [name,category,lat,lon] of entries){
      if(!index.has(name))index.set(name,[]);
      index.get(name).push({kind:category,point:[lat,lon]});
    }
  }
  return (index.get(key)||[]).filter(entry=>!kind||entry.kind===kind);
}
function near(a,b,km){
  return Math.hypot((a[0]-b[0])*111,(a[1]-b[1])*77)<km;
}
function unique(points){
  const start=points[0]?.point;
  return start&&points.every(item=>near(item.point,start,.65))?start:null;
}
function swissPlace(key){
  if(!key)return null;
  const matches=[];
  for(const [name,keys,lat,lon] of aliases){
    for(const alias of keys){
      const contextualSuffix=key.startsWith(alias+' ')?key.slice(alias.length+1):'';
      const anchored=contextualSuffix&&named(contextualSuffix,'town').some(town=>near(town.point,[lat,lon],24));
      if(key===alias||anchored||alias.includes(' ')&&(' '+key+' ').includes(' '+alias+' ')){
        matches.push({name,point:[lat,lon],weight:alias.split(' ').length});
      }
    }
  }
  if(matches.length){
    const weight=Math.max(...matches.map(match=>match.weight)),top=matches.filter(match=>match.weight===weight);
    return top.every(match=>match.name===top[0].name)?top[0]:null;
  }
  // Official railway stop names often prefix their own station qualifier.
  const station=key.match(/^(.+?) (?:railway station|train station|gare|bahnhof)$/);
  const village=key.match(/^(.+?) (?:village|medieval village|old town)$/);
  let point=station?unique(named(station[1],'rail')):village?unique(named(village[1],'town')):unique(named(key));
  if(point)return {name:key,point};
  const words=key.split(' ');
  // A place followed by an independently known town can safely resolve a
  // same-named landmark only when the landmark actually sits near that town.
  for(let i=words.length-1;i>0;i--){
    const prefix=words.slice(0,i).join(' '),suffix=words.slice(i).join(' ');
    const towns=named(suffix,'town');
    if(!towns.length)continue;
    const places=named(prefix).filter(entry=>entry.kind!=='town'&&towns.some(town=>near(town.point,entry.point,24)));
    point=unique(places);
    if(point)return {name:prefix,point};
  }
  return null;
}
export { swissPlace };
