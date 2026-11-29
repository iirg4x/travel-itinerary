import { attachMapCardSwipe } from './map-card-swipe.js';
import { ItineraryModel } from './itinerary-model.js';
import { resolveMapLocations } from './map-locations.js';
import { connectBasemap } from './map-basemap.js';
import { AppMotion } from './motion.js';
import { View } from './router.js';
import { cIcon, centerTripDay, companionURL, tripDaySelector, tripPath } from './trip-presenters.js';
import { esc, svg } from './ui-primitives.js';

const directionIcon='<svg class="ic" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M20.17 3.25a.9.9 0 0 1 1.14 1.14l-5.85 16.08a.9.9 0 0 1-1.72-.05l-2.08-7.03-7.03-2.08a.9.9 0 0 1-.05-1.72Z"/></svg>';
const recenterIcon='<svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" aria-hidden="true"><path d="M3 8V6a3 3 0 0 1 3-3h2m8 0h2a3 3 0 0 1 3 3v2m0 8v2a3 3 0 0 1-3 3h-2m-8 0H6a3 3 0 0 1-3-3v-2"/><circle cx="12" cy="12" r="2.5"/></svg>';
const pinText=group=>group.records.length>3
  ? group.records[0].number+' +'+(group.records.length-1)
  : group.records.map(r=>r.number).join(' · ');
const pinLabel=group=>group.records.map(r=>r.number+'. '+(r.stop.label||'Stop')).join('; ');
function schematicPath(points,legs){
  const byKey=new Map(points.map(point=>[point.key,point]));
  return legs.map(([a,b])=>{
    const from=byKey.get(a),to=byKey.get(b);
    return 'M'+from.x+' '+from.y+'L'+to.x+' '+to.y;
  }).join(' ');
}

class MapView extends View {
  constructor(app,p){
    super(app,p);
    this.trip=app.store.get(p.id);this.tab='map';this.companion=true;
    const count=this.trip?.days.length||0,previous=app.lastDay(p.id)||0;
    this.focus=Math.max(0,Math.min(Math.max(0,count-1),p.n!=null?(parseInt(p.n,10)||1)-1:previous));
    this.title='Map';this.back=tripPath(p.id,'day/'+(this.focus+1));
    if(count)app.setLastDay(p.id,this.focus);
    this._markers=new Map();this._mappedByKey=new Map();this._mounted=false;this.selected=0;
  }
  build(){const el=super.build();el.classList.add('map-route','companion-view');if(this.trip)this._paintSelection();return el;}
  _records(){
    const day=this.trip?.days[this.focus];
    const places=ItineraryModel.projectDay(day,this.trip);
    const locations=resolveMapLocations(day,this.trip);
    this.center=locations.center;
    return (day?.timeline||[]).map((stop,index)=>{
      const {point,source:pinSource,placeName}=locations.pins[index];
      return {stop,dayIndex:this.focus,index,key:this.focus+':'+index,number:index+1,...places[index],point,pinSource,placeName};
    });
  }
  // Use the shortest continuous longitude interval for both tile and offline
  // views; wrapped coordinates are display-only, never persisted or navigated.
  static groups(records){
    const mapped=records.filter(r=>r.point);if(!mapped.length)return [];
    const longitude=p=>(p[1]+360)%360;
    const raw=[...new Set(mapped.map(r=>longitude(r.point)))].sort((a,b)=>a-b);
    let cut=raw[0],gap=-1;
    raw.forEach((value,i)=>{
      const next=raw[(i+1)%raw.length]+(i===raw.length-1?360:0);
      if(next-value>gap){gap=next-value;cut=next%360;}
    });
    const origin=cut>180?cut-360:cut,groups=new Map();
    mapped.forEach(r=>{
      const point=[r.point[0],origin+((longitude(r.point)-cut+360)%360)];
      const key=point.join(',');
      if(!groups.has(key))groups.set(key,{key,point,records:[]});
      groups.get(key).records.push(r);
    });
    return [...groups.values()];
  }
  static project(groups,width,height){
    if(!groups.length)return [];
    const latitudes=groups.map(g=>g.point[0]),middle=(Math.min(...latitudes)+Math.max(...latitudes))/2;
    const cos=Math.max(.000001,Math.cos(middle*Math.PI/180));
    const xs=groups.map(g=>g.point[1]*cos),minX=Math.min(...xs),maxX=Math.max(...xs);
    const minY=Math.min(...latitudes),maxY=Math.max(...latitudes);
    const scale=Math.min(maxX===minX?Infinity:Math.max(1,width-80)/(maxX-minX),maxY===minY?Infinity:Math.max(1,height-80)/(maxY-minY));
    const factor=Number.isFinite(scale)?scale:1;
    return groups.map((group,i)=>({...group,x:width/2+(xs[i]-(minX+maxX)/2)*factor,y:height/2-(group.point[0]-(minY+maxY)/2)*factor}));
  }
  static schematic(records,width=400,height=280){return MapView.project(MapView.groups(records),width,height);}
  // Connect consecutive known stops only. A missing position breaks the
  // preview; coincident stops contribute a marker, not a zero-length leg.
  static legs(records,groups){
    const byKey=new Map(groups.flatMap(g=>g.records.map(r=>[r.key,g.key])));
    const legs=[];let previous;
    records.forEach(record=>{
      const current=byKey.get(record.key);
      if(previous&&current&&previous!==current)legs.push([previous,current]);
      previous=current;
    });
    return legs;
  }
  static directions(record){
    const s=record.stop,explicit=companionURL(s.directionsUrl)||companionURL(s.mapUrl);
    if(explicit)return explicit;
    const query=typeof s.placeQuery==='string'?s.placeQuery.trim():'';
    const destination=record.pinSource==='recognized'?(query||record.placeName+' Switzerland'):(record.point?.join(',')||query);
    const link='https://www.google.com/maps/dir/?api=1&destination='+encodeURIComponent(destination);
    return destination&&link.length<=2048?link:'';
  }
  _schematicHTML(){
    const points=MapView.project(this.groups,400,280);
    return '<div class="map-schematic"><div class="schematic-plot" aria-label="Saved stop positions">'+
      '<svg aria-hidden="true" class="schematic-lines" viewBox="0 0 400 280" preserveAspectRatio="none"><path d="'+schematicPath(points,this.legs)+'"/></svg>'+
      points.map((group,i)=>'<button type="button" class="schematic-pin" style="left:'+group.x/4+'%;top:'+group.y/2.8+'%" data-pin="'+i+'" aria-label="'+esc(pinLabel(group))+'"><span class="map-pin-number">'+pinText(group)+'</span></button>').join('')+
      '</div></div>';
  }
  _card(){
    const r=this.records[this.selected];
    if(!r)return '<div class="map-card map-card-empty">No stops for this day</div>';
    return '<div class="map-card"><button type="button" class="map-card-stop" id="mapStopDetails" aria-haspopup="dialog"><span class="map-card-time"></span><strong></strong><span class="map-card-place"></span></button>'+
      '<div class="map-card-actions"><a class="map-map-button map-directions" id="mapDirections" target="_blank" rel="noopener" hidden>'+directionIcon+'</a>'+
      '<div class="map-stepper"><button type="button" id="mapPrev" aria-label="Previous activity">'+cIcon('chevron')+'</button><span id="mapNumber"></span>'+
      '<button type="button" id="mapNext" aria-label="Next activity">'+cIcon('chevron')+'</button></div></div><span class="map-announcement" id="mapAnnouncement" aria-live="polite"></span></div>';
  }
  render(){
    const t=this.trip;if(!t)return this.app.notFound();
    this.records=this._records();this.groups=MapView.groups(this.records);
    this.legs=MapView.legs(this.records,this.groups);
    const savedRoute=companionURL(t.days[this.focus]?.routeMapUrl);
    const label=t.days.length?'Day '+(this.focus+1)+' of '+t.days.length:'';
    return '<div class="map-view"><div class="map-day-picker">'+(label?tripDaySelector(t,this.focus)+'<div class="day-caption">'+(savedRoute?'<button type="button" id="mapDayInfo" class="day-counter" aria-label="Day information: '+label+'" aria-haspopup="dialog">'+label+'</button>':'<span class="day-counter">'+label+'</span>')+'</div>':'')+'</div>'+
      '<div class="map-stage"><div class="map-plot">'+
      ((this.groups.length||this.center)?'<div id="mapEl" class="map-canvas" role="region" aria-label="Map of itinerary stops">'+this._schematicHTML()+'</div>':
      '<div class="map-no-locations">'+svg('map')+'<p>No saved stop locations for this day</p>'+(this.records.length?'<button type="button" class="map-add-pin" id="mapAddPin">Add a pin</button>':'')+'</div>')+
      '<button type="button" class="map-map-button map-recenter" id="mapRecenter" aria-label="Recenter day route" hidden>'+recenterIcon+'</button></div>'+
      '<div class="map-feedback"><span id="mapStatus" role="status">'+(this.legs.length?'Stop order · not roads':'')+'</span><button type="button" id="mapRetry" hidden>Retry map</button><span class="map-credits">'+(this.records.some(record=>record.pinSource==='recognized')?'<a href="https://www.swisstopo.admin.ch/en/landscape-model-swissnames3d" target="_blank" rel="noopener">© swisstopo</a>':'')+'<a id="mapAtlasCredits" href="https://www.naturalearthdata.com/about/terms-of-use/" target="_blank" rel="noopener" hidden>Natural Earth</a><a id="mapCredits" href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener" hidden>© OpenStreetMap</a></span></div>'+
      '<div class="map-card-area">'+this._card()+'</div></div></div>';
  }
  mount(){
    if(!this.trip)return;
    this._mounted=true;
    this.el.querySelectorAll('[data-day]').forEach(button=>button.onclick=()=>{
      const i=Number(button.dataset.day);
      if(i!==this.focus)this.app.router.go(tripPath(this.trip.id,'map/'+(i+1)),{mapDay:true,resetScroll:true});
    });
    centerTripDay(this.el);
    const dayInfo=this.el.querySelector('#mapDayInfo');
    if(dayInfo)dayInfo.onclick=()=>this.app.openDayInformation(this.trip,this.focus);
    const details=this.el.querySelector('#mapStopDetails');
    if(details){
      details.onclick=()=>{const r=this.records[this.selected];this.app.openStopDetails(this.trip,r.dayIndex,r.index);};
      this.el.querySelector('#mapPrev').onclick=()=>this._select(this.selected-1,true);
      this.el.querySelector('#mapNext').onclick=()=>this._select(this.selected+1,true);
      this._disposeCardSwipe=attachMapCardSwipe(details.closest('.map-card'),details,{
        beforeDrag:()=>this._cardMotion?.cancel(),
        canStep:direction=>this.selected+direction>=0&&this.selected+direction<this.records.length,
        step:direction=>this._select(this.selected+direction,true,{fade:false})
      });
    }
    const addPin=this.el.querySelector('#mapAddPin');
    if(addPin)addPin.onclick=()=>{
      const r=this.records[this.selected];
      this.app.openStopForm(this.trip,r.dayIndex,r.index,()=>this.app.router.resolve({instant:true,keepScroll:true}),{showPlace:true});
    };
    this.el.querySelector('#mapRetry').onclick=()=>this._loadMap();
    this.el.querySelector('#mapRecenter').onclick=()=>this._fit(true);
    this._onOnline=()=>this._loadMap();this._onOffline=()=>this._basemap?.setOnline(false);
    window.addEventListener('online',this._onOnline);window.addEventListener('offline',this._onOffline);
    this._bindSchematic();this._paintSelection();this._loadMap();
  }
  _alive(){return this._mounted&&this.el?.isConnected&&this.app.router.current===this;}
  _status(message='',retry=false){
    if(!this._alive())return;
    this.el.querySelector('#mapStatus').textContent=[message,this.legs.length?'Stop order · not roads':''].filter(Boolean).join(' · ');
    this.el.querySelector('#mapRetry').hidden=!retry;
  }
  _chooseGroup(group){
    const position=group.records.findIndex(r=>r.index===this.selected);
    this._select(group.records[(position+1)%group.records.length].index,false);
  }
  _bindSchematic(){
    this._schematicResize?.disconnect();
    const plot=this.el.querySelector('.schematic-plot');
    if(!plot)return;
    const nodes=[...plot.querySelectorAll('[data-pin]')],path=plot.querySelector('path');
    const layout=()=>{
      if(!plot.isConnected)return;
      const {width,height}=plot.getBoundingClientRect(),points=MapView.project(this.groups,width,height);
      plot.querySelector('svg').setAttribute('viewBox','0 0 '+width+' '+height);
      points.forEach((p,i)=>{nodes[i].style.left=p.x+'px';nodes[i].style.top=p.y+'px';});
      path.setAttribute('d',schematicPath(points,this.legs));
    };
    nodes.forEach((button,i)=>button.onclick=()=>this._chooseGroup(this.groups[i]));
    layout();
    this._schematicResize=typeof ResizeObserver==='function'?new ResizeObserver(layout):null;
    this._schematicResize?.observe(plot);
  }
  _disposeMap(){
    this._basemap?.dispose();this._basemap=null;this._resize?.disconnect();this._resize=null;
    const map=this._map;this._map=null;map?.remove();this._markers.clear();this._mappedByKey.clear();
  }
  _showSchematic(reason){
    if(!this._alive())return;
    const el=this.el.querySelector('#mapEl');if(!el)return;
    const restoreFocus=el.contains(document.activeElement)||document.activeElement===this.el.querySelector('#mapRecenter')||document.activeElement===this.el.querySelector('#mapRetry');
    this._mapAttempt=(this._mapAttempt||0)+1;clearTimeout(this._loadTimer);this._loading=false;this._disposeMap();
    el.innerHTML=this._schematicHTML();
    this.el.querySelector('#mapCredits').hidden=true;this.el.querySelector('#mapAtlasCredits').hidden=true;
    this.el.querySelector('#mapRecenter').hidden=true;
    this._bindSchematic();this._paintSelection();
    this._status(reason,navigator.onLine!==false);
    if(restoreFocus)(el.querySelector('.selected')||el.querySelector('button'))?.focus({preventScroll:true});
  }
  _loadMap(){
    const el=this.el.querySelector('#mapEl');
    if(!el||this._loading)return;
    if(this._basemap){this._basemap.setOnline(navigator.onLine!==false);return;}
    if(this._map)return;
    this._loading=true;const attempt=this._mapAttempt=(this._mapAttempt||0)+1;
    this._status(navigator.onLine===false?'Loading offline map':'Loading map');
    this._loadTimer=setTimeout(()=>{if(this._alive()&&attempt===this._mapAttempt)this._showSchematic('Map unavailable');},5000);
    this.app.loadLeaflet().then(L=>{
      if(!this._alive()||attempt!==this._mapAttempt)return;
      clearTimeout(this._loadTimer);this._mountMap(L,el);
    }).catch(()=>{if(this._alive()&&attempt===this._mapAttempt)this._showSchematic('Map unavailable');}).finally(()=>{if(attempt===this._mapAttempt)this._loading=false;});
  }
  _fit(userInitiated=false){
    const map=this._map;if(!map)return;
    const animate=userInitiated&&!AppMotion.reduced();
    if(userInitiated)map.stop();
    if(!this.groups.length&&this.center)map.setView(this.center,12,{animate});
    else if(this.groups.length===1)map.setView(this.groups[0].point,14,{animate});
    else map.fitBounds(this.groups.map(g=>g.point),{padding:[45,36],maxZoom:15,animate});
  }
  _mountMap(L,el){
    if(!this.groups.length&&!this.center)return;
    const canvas=document.createElement('div');canvas.className='online-map-canvas';el.append(canvas);
    const map=L.map(canvas,{scrollWheelZoom:true,doubleClickZoom:false,zoomControl:false,attributionControl:false,minZoom:2,maxZoom:18,zoomSnap:.25,zoomDelta:.5,
      zoomAnimation:!AppMotion.reduced(),fadeAnimation:false,markerZoomAnimation:true});this._map=map;
    this._fit();
    const byKey=new Map(this.groups.map(g=>[g.key,g]));
    const paths=this.legs.map(([a,b])=>[byKey.get(a).point,byKey.get(b).point]);
    if(paths.length)L.polyline(paths,{className:'map-order-line',weight:3,dashArray:'6 6',interactive:false}).addTo(map);
    for(const group of this.groups){
      const icon=L.divIcon({className:'itinerary-map-marker',html:'<span class="map-pin-number">'+pinText(group)+'</span>',iconSize:[44,44],iconAnchor:[22,22]});
      const marker=L.marker(group.point,{icon,keyboard:true,autoPanOnFocus:false}).addTo(map);
      const node=marker.getElement();
      node.setAttribute('aria-label',pinLabel(group));
      node.addEventListener('keydown',event=>{
        if(event.key==='Enter'||event.key===' '){event.preventDefault();event.stopPropagation();this._chooseGroup(group);}
      });
      marker.on('click',()=>this._chooseGroup(group));
      this._markers.set(group.key,marker);
      group.records.forEach(r=>this._mappedByKey.set(r.key,marker));
    }
    this._paintSelection();
    const current=()=>this._alive()&&this._map===map;
    this._basemap=connectBasemap(L,map,({live,local,partial,message,retry,failed})=>{
      if(!current())return;
      if(failed){queueMicrotask(()=>{if(current())this._showSchematic(message);});return;}
      if(live||local){
        const old=el.querySelector('.map-schematic'),restoreFocus=old?.contains(document.activeElement);
        this._schematicResize?.disconnect();
        canvas.classList.add('ready');old?.remove();
        this.el.querySelector('#mapRecenter').hidden=false;
        if(restoreFocus)(this._markerForSelected()||this._markers.values().next().value)?.getElement()?.focus({preventScroll:true});
      }
      canvas.dataset.coverage=live?(partial?'partial':'live'):local?'atlas':'pending';
      this.el.querySelector('#mapCredits').hidden=!live;
      this.el.querySelector('#mapAtlasCredits').hidden=!local||(live&&!partial);
      this._status(message,retry);
    });
    this._basemap.setOnline(navigator.onLine!==false);
    this._resize=typeof ResizeObserver==='function'?new ResizeObserver(()=>{
      if(current())map.invalidateSize({animate:false,pan:false});
    }):null;
    this._resize?.observe(el);
  }
  _markerForSelected(){return this._mappedByKey.get(this.records[this.selected]?.key);}
  _paintSelection(){
    const record=this.records[this.selected];if(!record)return;
    const label=record.stop.label||'Stop',details=this.el.querySelector('#mapStopDetails');
    const context=[record.area,record.subarea].filter((label,i,items)=>label&&items.indexOf(label)===i).join(' · ');
    const place=context||ItineraryModel.locationLabel(record.stop,record);
    details.querySelector('strong').textContent=label;
    details.querySelector('.map-card-time').textContent=record.stop.time||'';
    details.querySelector('.map-card-place').textContent=[place,record.point?(record.pinSource==='recognized'?'Recognized place':''):'No saved pin'].filter(Boolean).join(' · ');
    const target=this.el.querySelector('#mapDirections'),url=MapView.directions(record);
    if(url){
      target.href=url;target.setAttribute('aria-label','Directions to '+label);
    }else target.removeAttribute('href');
    target.hidden=!url;
    this.el.querySelector('#mapNumber').textContent=record.number;
    this.el.querySelector('#mapPrev').setAttribute('aria-disabled',String(this.selected===0));
    this.el.querySelector('#mapNext').setAttribute('aria-disabled',String(this.selected===this.records.length-1));
    this.el.querySelector('#mapAnnouncement').textContent='Stop '+record.number+' of '+this.records.length+': '+label;
    this.el.querySelectorAll('[data-pin]').forEach(node=>{
      const on=this.groups[Number(node.dataset.pin)].records.includes(record);
      node.classList.toggle('selected',on);node.setAttribute('aria-pressed',String(on));
    });
    const active=this._markerForSelected();
    for(const marker of this._markers.values()){
      const on=active===marker,node=marker.getElement();
      node?.classList.toggle('selected',on);node?.setAttribute('aria-pressed',String(on));marker.setZIndexOffset(on?1000:0);
    }
  }
  _select(index,follow,{fade=true}={}){
    if(!this._alive()||index<0||index>=this.records.length||index===this.selected)return;
    this.selected=index;this._paintSelection();
    const marker=this._markerForSelected();
    if(follow&&marker){
      this._map.stop();this._map.panInside(marker.getLatLng(),{padding:[40,40],animate:!AppMotion.reduced(),duration:.22});
    }
    this._cardMotion?.cancel();
    if(fade&&!AppMotion.reduced()){
      const label=this.el.querySelector('#mapStopDetails');
      this._cardMotion=label.animate?.([{opacity:.35},{opacity:1}],{duration:AppMotion.duration,easing:AppMotion.easing});
    }
  }
  unmount(){
    this._mounted=false;this._mapAttempt=(this._mapAttempt||0)+1;clearTimeout(this._loadTimer);this._loading=false;
    window.removeEventListener('online',this._onOnline);window.removeEventListener('offline',this._onOffline);
    this._disposeCardSwipe?.();this._cardMotion?.cancel();this._schematicResize?.disconnect();this._disposeMap();
  }
}
export { MapView };
