// The same finite set drives timeline glyphs, inference, and the stop editor.
const places = Object.freeze({
 pin: ['Place','<path d="M20 9c0 5-8 12-8 12s-8-7-8-12a8 8 0 1 1 16 0Z"/><circle cx="12" cy="9" r="2.5"/>'],
 park: ['Park / nature','<path fill="currentColor" stroke="none" d="M11 22v-5c-1.5 1.3-3.3 1.3-4.5.3A4.4 4.4 0 0 1 3 9a4.4 4.4 0 0 1 4.7-4A4.7 4.7 0 0 1 12 2a4.8 4.8 0 0 1 4.4 3A4.4 4.4 0 0 1 21 9a4.4 4.4 0 0 1-3.5 8.3c-1.2 1-3 1-4.5-.3v5h2v1H9v-1Zm1-6 4-3-.9-1.2-3.1 2.3-3.1-2.3L8 13Z"/>'],
 bus: ['Bus / coach','<rect x="4" y="3" width="16" height="16" rx="4"/><path d="M4 12h16M8 5.5h8M6 19v2m12-2v2"/><circle cx="8" cy="15.5" r=".8"/><circle cx="16" cy="15.5" r=".8"/>'],
 station: ['Station','<path d="M2 10 12 3l10 7M4 11v8m16-8v8M2 20h20m-12 0v-7h4v7M7 14v2m10-2v2"/><circle cx="12" cy="8" r="1"/>'],
 train: ['Train','<rect x="5" y="3" width="14" height="15" rx="4"/><path d="M5 11h14M9 18l-3 3m9-3 3 3"/><circle cx="9" cy="14.5" r=".7"/><circle cx="15" cy="14.5" r=".7"/>'],
 cable: ['Cable car / ropeway','<path d="m2 7 20-5M12 5v6m0 0h3.5a4 4 0 0 1 4 4v2.5a4 4 0 0 1-4 4h-7a4 4 0 0 1-4-4V15a4 4 0 0 1 4-4H12Zm0 0v7m-7.5 0h15"/>'],
 airport: ['Airport / flight','<path d="M21 15v-2l-8-5V4a1 1 0 0 0-2 0v4l-8 5v2l8-2v5l-2 1v2l3-1 3 1v-2l-2-1v-5Z"/>'],
 hotel: ['Hotel / stay','<path d="M3 19V6m0 11h18v2m-18-2v-5h8m0 5v-7h7a3 3 0 0 1 3 3v4"/><circle cx="7" cy="10" r="2"/>'],
 food: ['Food / café','<path d="M4 3v5a3 3 0 0 0 6 0V3M7 3v18m10 0v-8h-3V8a5 5 0 0 1 5-5v18"/>'],
 landmark: ['Landmark / culture','<path d="M2 9 12 3l10 6ZM3 20h18M5 17h14M6 9v8m6-8v8m6-8v8"/>'],
 scenic: ['Viewpoint / mountain','<path d="m2 20 7-13 4 7 3-4 6 10ZM7 11l2 2 2-2"/><circle cx="17" cy="5" r="2"/>'],
 walk: ['Walk / trail','<circle cx="13" cy="4" r="2"/><path d="m5 12 4-1 2-4 4 2 2 4h3m-9-5-1 7-4 6m4-7 5 3 1 4"/>'],
 car: ['Car / parking','<path d="m5 10 2-5h10l2 5m-14 0h14a2 2 0 0 1 2 2v5H3v-5a2 2 0 0 1 2-2Zm0 7v3m14-3v3M7 13h1m8 0h1"/>'],
 shop: ['Shopping','<path d="M5 8h14l2 13H3Zm4 1V6a3 3 0 0 1 6 0v3"/>'],
 boat: ['Boat / ferry','<path d="M12 3v13M5 13l7-9 7 9ZM2 17h20l-4 4H6Z"/>']
});
const placeChoices=Object.freeze(Object.entries(places).map(([id,[label]])=>Object.freeze({id,label})));
const validPlaceIcon=id=>typeof id==='string'&&Object.hasOwn(places,id);
const optionalSuffix=/\s*\(optional\)\s*$/i;
const optionalStop=stop=>typeof stop?.optional==='boolean'?stop.optional:optionalSuffix.test(stop?.label||'');
const stopDisplayLabel=stop=>String(stop?.label||'').replace(optionalSuffix,'').trim()||String(stop?.label||'').trim()||'Stop';
const indicators=[
 ['cable',/\b(?:ropeway|cable[ -]?car|gondola|funicular|chairlift|telepherique)\b/],
 ['bus',/\b(?:coach|bus|shuttle)\b/],
 ['train',/\b(?:train|shinkansen|railway ride|rail ride|metro)\b/],
 ['boat',/\b(?:boat|ferry|cruise)\b/],
 ['airport',/\b(?:airport|flight|customs|terminal\s*\d+)\b/],
 ['hotel',/\b(?:hotel|hostel|lodging|resort|check[ -](?:in|out))\b/],
 ['station',/\bstation\b/],
 ['car',/\b(?:parking|rental car|car rental|drive|car pickup)\b/],
 ['food',/\b(?:breakfast|lunch|dinner|meal|picnic|cafe|coffee|restaurant|bakery)\b/],
 ['park',/\b(?:park|garden|grove|forest|arboretum|botanical)\b/],
 ['landmark',/\b(?:temple|shrine|castle|church|mosque|museum|palace|lighthouse|monument|chateau)\b/],
 ['shop',/\b(?:shopping|market|souvenirs|mall)\b/],
 ['scenic',/\b(?:viewpoint|lookout|panorama|summit|waterfall|mountain|falls)\b/],
 ['walk',/\b(?:walk|trail|stroll|hike|crossing)\b/]
];
function placeIconFor(stop={}){
 if(validPlaceIcon(stop.placeIcon))return stop.placeIcon;
 if(stop.kind==='sleep')return 'hotel';
 for(const value of [stop.label,stop.placeQuery]){
  if(typeof value!=='string')continue;
  const normalized=value.normalize('NFKD').replace(/\p{M}+/gu,'').toLowerCase();
  const match=indicators.find(([,pattern])=>pattern.test(normalized));
  if(match)return match[0];
 }
 return stop.kind==='food'||stop.kind==='meal'?'food':'pin';
}
function placeIconSVG(id){
 const [,body]=places[validPlaceIcon(id)?id:'pin'];
 return '<svg class="place-glyph" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">'+body+'</svg>';
}
export { optionalStop, placeChoices, placeIconFor, placeIconSVG, stopDisplayLabel, validPlaceIcon };
