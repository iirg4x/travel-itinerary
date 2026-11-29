/* Public-domain Natural Earth 5.1.2 overview, packaged with the offline shell.
   scripts/build-atlas.py documents its reproducible source and encoding. */
let pending;
function unpack(encoded){
  let shift=0,value=0,index=0,lon=0,lat=0;
  const points=[];
  for(const character of encoded){
    const n=character.charCodeAt(0)-63;
    value|=(n&31)<<shift;
    if(n&32){shift+=5;continue;}
    const delta=value&1?-(value>>>1)-1:value>>>1;
    if(index++%2){lat+=delta;points.push([lon/1000,lat/1000]);}
    else lon+=delta;
    shift=0;value=0;
  }
  return points;
}
function loadAtlas(){
  if(!pending)pending=fetch(new URL('./atlas/overview.json',import.meta.url)).then(response=>{
    if(!response.ok)throw new Error('Geographic overview unavailable');
    return response.json();
  }).then(data=>({
    land:data.land.map(polygon=>polygon.map(unpack)),
    lakes:data.lakes.map(polygon=>polygon.map(unpack)),
    places:data.places
  })).catch(error=>{pending=null;throw error;});
  return pending;
}

function mountAtlas(L,map,atlas){
  const pane=map.createPane('atlas');pane.style.zIndex=180;pane.style.pointerEvents='none';
  const labelPane=map.createPane('atlasLabels');labelPane.style.zIndex=190;labelPane.style.pointerEvents='none';
  const worlds=new Map();
  const labels=L.layerGroup().addTo(map);
  const labelIcon=name=>{
    const element=document.createElement('span');element.textContent=name;
    return L.divIcon({className:'atlas-label',html:element,iconSize:[0,0],iconAnchor:[0,0]});
  };
  const update=()=>{
    const bounds=map.getBounds(),west=bounds.getWest(),east=bounds.getEast();
    const worldsVisible=new Set([0,360,-360].filter(shift=>west<180+shift&&east>-180+shift));
    worlds.forEach((layer,shift)=>{
      if(worldsVisible.has(shift))return;
      layer.remove();worlds.delete(shift);
    });
    for(const shift of worldsVisible){
      if(worlds.has(shift))continue;
      const group=L.layerGroup().addTo(map);
      worlds.set(shift,group);
      for(const [key,className] of [['land','atlas-land'],['lakes','atlas-water']]){
        L.geoJSON({type:'MultiPolygon',coordinates:atlas[key]},{
          pane:'atlas',interactive:false,weight:1,fillOpacity:1,smoothFactor:1.4,className,
          coordsToLatLng:([lon,lat])=>L.latLng(lat,lon+shift)
        }).addTo(group);
      }
    }
    labels.clearLayers();
    const size=map.getSize(),zoom=map.getZoom(),center=map.getCenter().lng,locations=[];
    for(const [lon,lat,name,rank] of atlas.places){
      if(locations.length>=9)break;
      if(rank>3&&zoom<6)continue;
      const wrapped=lon+360*Math.round((center-lon)/360);
      const pos=L.latLng(lat,wrapped);
      if(!bounds.contains(pos))continue;
      const pixel=map.latLngToContainerPoint(pos);
      if(pixel.x<48||pixel.x>size.x-48||pixel.y<26||pixel.y>size.y-26)continue;
      if(locations.some(p=>Math.abs(p.x-pixel.x)<82&&Math.abs(p.y-pixel.y)<32))continue;
      locations.push(pixel);
      L.marker(pos,{pane:'atlasLabels',icon:labelIcon(name),interactive:false,keyboard:false}).addTo(labels);
    }
  };
  map.on('moveend resize',update);
  update();
  return ()=>map.off('moveend resize',update);
}
export { loadAtlas, mountAtlas };
