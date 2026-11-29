import { ItineraryModel } from './itinerary-model.js';
import { View } from './router.js';
import { cIcon, companionURL, tripPath } from './trip-presenters.js';
import { esc, svg } from './ui-primitives.js';

class MapView extends View {
  constructor(app,p){
    super(app,p); this.trip=app.store.get(p.id); this.tab='map'; this.showBack=false; this.companion=true;
    const count=this.trip?.days.length||0;
    this.focus=p.n!=null?Math.max(0,Math.min(Math.max(0,count-1),(parseInt(p.n,10)||1)-1)):null;
    this.title=this.focus!=null?'Day '+(this.focus+1)+' · Map':'Trip map';
    const previous=Math.max(0,Math.min(Math.max(0,count-1),app.lastDay(p.id)||0));
    this.back=tripPath(p.id,'day/'+((this.focus??previous)+1));
    if(this.trip&&this.focus!=null)app.setLastDay(p.id,this.focus);
    this._markers=new Map(); this._mounted=false;
  }
  build(){const el=super.build();el.classList.add('map-route','companion-view');return el;}
  // Keep every occurrence, including unlocated stops. Pin numbers are itinerary
  // positions, never the index of a filtered set of coordinates.
  _records(){
    const records=[];let number=0;
    (this.trip?.days||[]).forEach((day,dayIndex)=>{
      const places=ItineraryModel.projectDay(day,this.trip);
      (day.timeline||[]).forEach((stop,index)=>{
        number++;
        if(this.focus!=null&&dayIndex!==this.focus)return;
        records.push({stop,dayIndex,index,key:dayIndex+':'+index,number:this.focus==null?number:index+1,
          point:ItineraryModel.coordinates(stop),...places[index]});
      });
    });return records;
  }
  // A coordinate schematic, not route geometry. Unwrap the longitude interval
  // at its largest empty gap so a dateline crossing does not span the world.
  static schematic(records,width=400,height=280){
    const mapped=records.filter(r=>r.point);if(!mapped.length)return [];
    const longitude=p=>(p[1]%360+360)%360,sorted=[...new Set(mapped.map(r=>longitude(r.point)))].sort((a,b)=>a-b);
    let cut=sorted[0],gap=-1;
    sorted.forEach((value,i)=>{const next=sorted[(i+1)%sorted.length]+(i===sorted.length-1?360:0);if(next-value>gap){gap=next-value;cut=next%360;}});
    const latitudes=mapped.map(r=>r.point[0]),middle=(Math.min(...latitudes)+Math.max(...latitudes))/2,cos=Math.max(.000001,Math.cos(middle*Math.PI/180));
    const groups=new Map();mapped.forEach(r=>{const key=r.point.join(',');if(!groups.has(key))groups.set(key,{point:r.point,records:[],x:((longitude(r.point)-cut+360)%360)*cos,y:r.point[0]});groups.get(key).records.push(r);});
    const points=[...groups.values()],xs=points.map(p=>p.x),ys=points.map(p=>p.y),minX=Math.min(...xs),maxX=Math.max(...xs),minY=Math.min(...ys),maxY=Math.max(...ys);
    const scale=Math.min(maxX===minX?Infinity:Math.max(1,width-64)/(maxX-minX),maxY===minY?Infinity:Math.max(1,height-64)/(maxY-minY)),factor=Number.isFinite(scale)?scale:1;
    return points.map(p=>({...p,x:width/2+(p.x-(minX+maxX)/2)*factor,y:height/2-(p.y-(minY+maxY)/2)*factor}));
  }
  _schematicHTML(){
    const pins=MapView.schematic(this.records).map(group=>{
      const numbers=group.records.length>3?group.records[0].number+' +'+(group.records.length-1):group.records.map(r=>r.number).join(' / '),names=group.records.map(r=>r.number+'. '+(r.stop.label||'Stop')).join('; ');
      return '<button class="schematic-pin" data-schematic-keys="'+esc(group.records.map(r=>r.key).join(' '))+'" style="left:'+group.x/4+'%;top:'+group.y/2.8+'%" aria-label="'+esc(names)+'"><span>'+numbers+'</span></button>';
    }).join('');
    return '<div class="map-schematic"><div class="schematic-heading"><span>Coordinate schematic</span><span aria-label="North is up">N ↑</span></div><div class="schematic-plot" aria-label="Saved stop positions, not roads">'+pins+'</div><p class="schematic-caption" id="schematicSelection" aria-live="polite">Saved coordinates · not roads</p></div>';
  }
  render(){
    const t=this.trip;if(!t)return this.app.notFound();
    this.records=this._records();const mapped=this.records.filter(r=>r.point),f=this.focus;
    const chips=t.days.map((day,i)=>'<a class="map-chip'+(i===f?' on':'')+'" href="#'+esc(tripPath(t.id,'map/'+(i+1)))+'"'+(i===f?' aria-current="page"':'')+'>Day '+(i+1)+'</a>').join('');
    const title=f==null?t.name:t.days[f]?.title;
    const route=f!=null?companionURL(t.days[f]?.routeMapUrl):'';
    let currentDay=-1;
    const rows=this.records.map(r=>{
      const s=r.stop,context=[r.area,r.subarea].filter((x,i,a)=>x&&a.indexOf(x)===i).join(' · ');
      const location=ItineraryModel.locationLabel(s,r),details=[s.time,context,location].filter(Boolean).join(' · '),parking=typeof s.stopInfo?.parking==='string'?s.stopInfo.parking.trim():'';
      const heading=this.focus==null&&r.dayIndex!==currentDay?'<li class="map-day-heading"><h2>Day '+(r.dayIndex+1)+(t.days[r.dayIndex].title?' · '+esc(t.days[r.dayIndex].title):'')+'</h2></li>':'';
      currentDay=r.dayIndex;
      const directions=ItineraryModel.directions(s);
      const title=r.point?'<button class="map-stop-name" data-map-select="'+r.key+'" aria-label="Show '+r.number+'. '+esc(s.label||'Stop')+' on map">'+esc(s.label||'Stop')+'</button>':'<strong class="map-stop-name">'+esc(s.label||'Stop')+'</strong>';
      return heading+'<li class="map-stop" data-map-row="'+r.key+'"><span class="map-stop-number" aria-hidden="true">'+r.number+'</span><div class="map-stop-content">'+title+(details?'<p>'+esc(details)+'</p>':'')+(parking?'<p>Parking · '+esc(parking)+'</p>':'')+(!r.point?'<p class="map-unlocated">Location not saved</p>':'')+'<div class="map-stop-actions">'+(directions?'<a href="'+esc(directions)+'" target="_blank" rel="noopener">Directions '+cIcon('arrow')+'</a>':'')+'<button data-map-details="'+r.key+'">Details '+cIcon('down')+'</button></div></div></li>';
    }).join('');
    return '<div class="map-view"><nav class="map-chips" aria-label="Map day"><a class="map-chip'+(f==null?' on':'')+'" href="#'+esc(tripPath(t.id,'map'))+'"'+(f==null?' aria-current="page"':'')+'>Whole trip</a>'+chips+'</nav>'+(title?'<h1 class="map-heading">'+esc(title)+'</h1>':'')+
      '<div class="map-layout"><section class="map-panel" aria-label="Stop map">'+(mapped.length?'<div id="mapEl" class="map-canvas" role="region" aria-label="Map of itinerary stops">'+this._schematicHTML()+'</div>':'<div class="map-no-locations">'+svg('map')+'<p>No saved stop locations'+(f==null?' for this trip':' for this day')+'.</p></div>')+
      '<div class="map-legend"><p id="mapStatus" role="status">'+(mapped.length?mapped.length+' of '+this.records.length+' stops mapped · Online map':'Your stops and saved directions are below.')+'</p><button id="mapRetry" hidden>Retry map</button>'+(route?'<a class="map-route-link" href="'+esc(route)+'" target="_blank" rel="noopener">Open route in Maps '+cIcon('arrow')+'</a>':'')+'</div></section>'+
      '<section class="map-stop-list" aria-label="Stops in itinerary order"><ol>'+rows+'</ol>'+(!rows?'<p class="map-empty-list">No stops for this day.</p>':'')+'</section></div></div>';
  }
  mount(){
    if(!this.trip)return;this._mounted=true;
    this.el.querySelectorAll('[data-map-select]').forEach(button=>button.onclick=()=>this._select(button.dataset.mapSelect,true));
    this.el.querySelectorAll('[data-map-details]').forEach(button=>button.onclick=()=>{const r=this.records.find(row=>row.key===button.dataset.mapDetails);if(r)this.app.openStopDetails(this.trip,r.dayIndex,r.index);});
    this.el.querySelector('#mapRetry').onclick=()=>this._loadMap();
    this._onOnline=()=>this._loadMap();
    this._onOffline=()=>this._showSchematic('Offline');
    window.addEventListener('online',this._onOnline);window.addEventListener('offline',this._onOffline);
    const strip=this.el.querySelector('.map-chips'),current=strip?.querySelector('.map-chip.on');if(strip&&current)strip.scrollLeft=Math.max(0,current.offsetLeft-strip.offsetLeft-(strip.clientWidth-current.offsetWidth)/2);
    this._bindSchematic();this._loadMap();
  }
  _alive(){return this._mounted&&this.el?.isConnected&&this.app.router.current===this;}
  _status(message,retry=false){if(!this._alive())return;this.el.querySelector('#mapStatus').textContent=message;this.el.querySelector('#mapRetry').hidden=!retry;}
  _bindSchematic(){
    this._schematicResize?.disconnect();
    const plot=this.el.querySelector('.schematic-plot');
    const layout=()=>{if(!plot?.isConnected)return;const rect=plot.getBoundingClientRect(),points=MapView.schematic(this.records,rect.width,rect.height);plot.querySelectorAll('[data-schematic-keys]').forEach((node,i)=>{node.style.left=points[i].x+'px';node.style.top=points[i].y+'px';});};
    layout();this._schematicResize=plot&&typeof ResizeObserver==='function'?new ResizeObserver(layout):null;this._schematicResize?.observe(plot);
    this.el.querySelectorAll('[data-schematic-keys]').forEach(button=>button.onclick=()=>{
      const keys=button.dataset.schematicKeys.split(' '),key=keys.includes(this._selectedKey)?this._selectedKey:keys[0];this._select(key,false);
      const row=this.el.querySelector('[data-map-row="'+key+'"]');row?.scrollIntoView({block:'nearest',behavior:window.matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth'});
    });
    if(this._selectedKey)this._paintSelection(this._selectedKey);
  }
  _disposeMap(){
    clearTimeout(this._tilesTimer);this._resize?.disconnect();this._resize=null;
    const map=this._map;this._map=null;map?.remove();this._tilesLayer=null;this._markers.clear();
  }
  _showSchematic(reason){
    if(!this._alive())return;const el=this.el.querySelector('#mapEl');if(!el)return;
    this._mapAttempt=(this._mapAttempt||0)+1;clearTimeout(this._loadTimer);this._loading=false;this._disposeMap();
    el.innerHTML=this._schematicHTML();this._bindSchematic();
    this._status(reason+' · '+this.records.filter(r=>r.point).length+' of '+this.records.length+' stops have saved coordinates',navigator.onLine!==false);
  }
  _loadMap(){
    const el=this.el.querySelector('#mapEl');if(!el||this._loading||this._map)return;
    if(navigator.onLine===false){this._showSchematic('Offline');return;}
    this._loading=true;const attempt=this._mapAttempt=(this._mapAttempt||0)+1;
    this._status('Loading online map · saved coordinates shown');
    // The local view remains usable while the map library loads or on error.
    this._loadTimer=setTimeout(()=>{if(this._alive()&&attempt===this._mapAttempt)this._showSchematic('Online map unavailable');},5000);
    this.app.loadLeaflet().then(L=>{
      if(!this._alive()||attempt!==this._mapAttempt)return;
      if(navigator.onLine===false){this._showSchematic('Offline');return;}
      clearTimeout(this._loadTimer);this._mountMap(L,el);
    }).catch(()=>{if(this._alive()&&attempt===this._mapAttempt)this._showSchematic('Online map unavailable');}).finally(()=>{if(attempt===this._mapAttempt)this._loading=false;});
  }
  _mountMap(L,el){
    const mapped=this.records.filter(r=>r.point);if(!mapped.length)return;
    const canvas=document.createElement('div');canvas.className='online-map-canvas';el.append(canvas);
    const reduced=window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const map=L.map(canvas,{scrollWheelZoom:false,doubleClickZoom:false,zoomAnimation:!reduced,fadeAnimation:false,markerZoomAnimation:false});this._map=map;
    // No route geometry is stored. The online view and local fallback both
    // show supplied positions without suggesting a road route between them.
    const points=mapped.map(r=>r.point);
    if(points.every(p=>p[0]===points[0][0]&&p[1]===points[0][1]))map.setView(points[0],13,{animate:false});
    else map.fitBounds(points,{padding:[36,36],maxZoom:15,animate:false});
    this._tilesLayer=L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png',{maxZoom:18,attribution:'© OpenStreetMap'});
    let painted=false, failed=false, partial=null;
    const current=()=>this._alive()&&this._map===map;
    const paintStatus=()=>{
      if(!painted||partial===failed)return;
      partial=failed;
      this._status(mapped.length+' of '+this.records.length+' stops mapped · '+(failed?'Some map tiles unavailable':'Online map'));
    };
    this._tilesLayer.on('loading',()=>{if(current())failed=false;});
    this._tilesLayer.on('tileerror',()=>{if(current()){failed=true;paintStatus();}});
    this._tilesLayer.on('tileload',()=>{
      if(!current()||painted)return;
      painted=true;
      clearTimeout(this._tilesTimer);
      this._schematicResize?.disconnect();
      el.querySelector('.map-schematic')?.remove();
      canvas.classList.add('ready');
      paintStatus();
    });
    this._tilesLayer.on('load',()=>{
      if(!current())return;
      // Leaflet's load event also fires when all requests failed.
      if(!painted){
        // Leaflet still accesses its map after dispatching load; do not tear it
        // down while that callback stack is still running.
        queueMicrotask(()=>{if(current()&&!painted)this._showSchematic('Map tiles unavailable');});
      }else paintStatus();
    });
    this._tilesTimer=setTimeout(()=>{if(current()&&!painted)this._showSchematic('Map tiles unavailable');},5000);
    this._tilesLayer.addTo(map);if(this._map!==map)return;
    mapped.forEach(r=>{
      const s=r.stop,meta=[this.focus==null?'Day '+(r.dayIndex+1):'',s.time,r.area,r.subarea].filter(Boolean).join(' · ');
      const icon=L.divIcon({className:'itinerary-map-marker',html:'<span class="map-pin-number">'+r.number+'</span>',iconSize:[44,44],iconAnchor:[22,22],popupAnchor:[0,-18]});
      const marker=L.marker(r.point,{icon,title:r.number+'. '+(s.label||'Stop'),alt:r.number+'. '+(s.label||'Stop'),keyboard:true,riseOnHover:true}).addTo(map);
      marker.bindPopup('<strong>'+r.number+'. '+esc(s.label||'Stop')+'</strong>'+(meta?'<p>'+esc(meta)+'</p>':''),{autoPan:false});
      marker.on('click',()=>this._select(r.key,false));this._markers.set(r.key,marker);
    });
    if(this._selectedKey)this._select(this._selectedKey,false);
    this._resize=typeof ResizeObserver==='function'?new ResizeObserver(()=>{if(this._alive())map.invalidateSize({animate:false,pan:false});}):null;
    this._resize?.observe(el);
  }
  _paintSelection(key){
    const row=this.el.querySelector('[data-map-row="'+key+'"]');
    this.el.querySelectorAll('[data-map-row]').forEach(node=>node.classList.toggle('selected',node===row));
    this.el.querySelectorAll('[data-schematic-keys]').forEach(node=>{const on=node.dataset.schematicKeys.split(' ').includes(key);node.classList.toggle('selected',on);node.setAttribute('aria-pressed',String(on));});
    const caption=this.el.querySelector('#schematicSelection'),record=this.records.find(r=>r.key===key);
    if(caption&&record)caption.textContent=record.number+'. '+(record.stop.label||'Stop')+(record.stop.time?' · '+record.stop.time:'');
  }
  _select(key,fromList){
    if(!this._alive())return;this._selectedKey=key;this._paintSelection(key);
    const marker=this._markers.get(key),reduced=window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    for(const [id,pin]of this._markers){pin.getElement()?.classList.toggle('selected',id===key);pin.setZIndexOffset(id===key?1000:0);}
    if(fromList)this.el.querySelector('.map-panel').scrollIntoView({block:'nearest',behavior:reduced?'instant':'smooth'});
    if(!marker)return;
    if(fromList)this._map.panTo(marker.getLatLng(),{animate:!reduced,duration:.15});
    marker.openPopup();
  }
  unmount(){
    this._mounted=false;this._mapAttempt=(this._mapAttempt||0)+1;clearTimeout(this._loadTimer);this._loading=false;
    window.removeEventListener('online',this._onOnline);window.removeEventListener('offline',this._onOffline);this._schematicResize?.disconnect();this._disposeMap();
  }
}

/* Currency converter */

export { MapView };
