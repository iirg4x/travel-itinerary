import { loadAtlas, mountAtlas } from './map-atlas.js';

/* The bundled atlas is independent of the provider. A tile failure never
   removes the map, pins, recenter control, viewport, or selected activity. */
function connectBasemap(L,map,onChange){
  let disposed=false,atlas='loading',provider='idle',tiles=null,timer,detachAtlas;
  const paint=()=>{
    if(disposed)return;
    const live=provider==='live'||provider==='partial',local=atlas==='ready';
    const message=provider==='live'?''
      : provider==='partial'?'Some live tiles unavailable'
      : provider==='offline'?(local?'Offline map · limited detail':'Offline')
      : provider==='unavailable'?(local?'Overview map · live tiles unavailable':'Map tiles unavailable')
      : local?'Overview map':'Loading map';
    onChange({live,local,partial:provider==='partial',message,
      retry:provider==='unavailable',failed:atlas==='failed'&&!live&&['unavailable','offline'].includes(provider)});
  };
  const dropTiles=()=>{
    clearTimeout(timer);
    const layer=tiles;tiles=null;
    layer?.remove();
  };
  function setOnline(online){
    if(disposed)return;
    if(!online){dropTiles();provider='offline';paint();return;}
    if(tiles)return;
    provider='loading';
    const layer=L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png',{
      maxZoom:18,referrerPolicy:'strict-origin-when-cross-origin'
    });
    tiles=layer;
    let painted=false,failed=false;
    const current=()=>tiles===layer&&!disposed;
    const unavailable=()=>{
      if(!current()||painted)return;
      dropTiles();provider='unavailable';paint();
    };
    layer.on('loading',()=>{failed=false;});
    layer.on('tileerror',()=>{
      if(!current())return;
      failed=true;
      if(painted){provider='partial';paint();}
    });
    layer.on('tileload',()=>{
      if(!current()||painted)return;
      painted=true;clearTimeout(timer);
      provider=failed?'partial':'live';paint();
    });
    layer.on('load',()=>{
      if(!current())return;
      if(!painted)queueMicrotask(unavailable);
      else{provider=failed?'partial':'live';paint();}
    });
    timer=setTimeout(unavailable,6500);
    layer.addTo(map);paint();
  }
  loadAtlas().then(data=>{
    if(disposed)return;
    detachAtlas=mountAtlas(L,map,data);atlas='ready';paint();
  }).catch(()=>{
    if(disposed)return;
    atlas='failed';paint();
  });
  return {setOnline,dispose(){disposed=true;detachAtlas?.();dropTiles();}};
}
export { connectBasemap };
