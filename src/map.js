/* Leaflet 1.9.4 is bundled locally. GSI tiles are requested only for the visible map. */
const MAP_CREDIT='<a href="https://maps.gsi.go.jp/development/ichiran.html" target="_blank" rel="noopener">國土地理院・地理院圖磚</a>';
const MAP_TILE_ROOT='https://cyberjapandata.gsi.go.jp/xyz/';
let atlasMap,atlasMarkers,atlasBase,atlasShade,atlasFallback,atlasLayers;
let lastMapFilter=null,mapTileSuccess=0,mapTileErrors=0;
function resortLatLng(r){return [r.coord[1],r.coord[0]]}
function groupCenter(members){return [0,1].map(i=>members.reduce((sum,r)=>sum+r.coord[i],0)/members.length)}
function clusterMapResorts(items,zoom,project){
 const groups=items.map(r=>({members:[r],coord:r.coord}));
 // Nearby names become named snow-area groups; zooming separates them again.
 if(zoom>=14)return groups;
 let merged=true;
 while(merged){merged=false;
  outer:for(let i=0;i<groups.length;i++)for(let j=i+1;j<groups.length;j++){
   const a=project(groups[i].coord),b=project(groups[j].coord);
   if(Math.abs(a[0]-b[0])<164&&Math.abs(a[1]-b[1])<66){
    groups[i].members.push(...groups[j].members);groups[i].coord=groupCenter(groups[i].members);groups.splice(j,1);merged=true;break outer;
   }
  }
 }
 return groups;
}
function mapGroupName(group){
 if(group.members.length===1)return group.members[0].name;
 const same=key=>new Set(group.members.map(r=>r[key])).size===1;
 if(same('area'))return group.members[0].area+'雪區';
 if(same('pref'))return prefName(group.members[0].pref)+'雪場';
 const macros=[...new Set(group.members.map(r=>r.macro))];
 return macros.slice(0,2).join('・')+(macros.length>2?'等':'')+'雪場';
}
function showMapTileNotice(){
 $('#mapTileNotice').hidden=false;
}
function watchMapTiles(layer){
 layer.on('tileload',()=>{mapTileSuccess++;$('#mapTileNotice').hidden=true});
 layer.on('tileerror',()=>{mapTileErrors++;if(!mapTileSuccess&&mapTileErrors>=3)showMapTileNotice()});
 return layer;
}
function ensureMap(){
 if(atlasMap)return;
 if(typeof L==='undefined'){$('#mapTileNotice').hidden=false;return}
 atlasMap=L.map('map',{minZoom:3,maxZoom:18,scrollWheelZoom:true,touchZoom:true,dragging:true,doubleClickZoom:true,zoomControl:false,preferCanvas:true,zoomAnimation:false,fadeAnimation:false,markerZoomAnimation:false,maxBounds:[[18,114],[52,158]],maxBoundsViscosity:.6});
 L.control.zoom({position:'topleft',zoomInTitle:'放大地圖',zoomOutTitle:'縮小地圖'}).addTo(atlasMap);
 L.control.scale({position:'bottomleft',imperial:false,maxWidth:140}).addTo(atlasMap);
 atlasMap.attributionControl.setPrefix('<a href="https://leafletjs.com/" target="_blank" rel="noopener">Leaflet</a>');
 atlasMap.createPane('fallback');atlasMap.getPane('fallback').style.zIndex='100';
 atlasFallback=L.geoJSON(GEO,{pane:'fallback',interactive:false,style:{color:'#8da69b',weight:1,fillColor:'#d9e4d6',fillOpacity:1}}).addTo(atlasMap);
 const tileOptions={minZoom:3,maxZoom:18,maxNativeZoom:18,noWrap:true,attribution:MAP_CREDIT,keepBuffer:1,updateWhenIdle:true};
 atlasLayers={
  roads:watchMapTiles(L.tileLayer(MAP_TILE_ROOT+'std/{z}/{x}/{y}.png',tileOptions)),
  terrain:watchMapTiles(L.tileLayer(MAP_TILE_ROOT+'pale/{z}/{x}/{y}.png',tileOptions))
 };
 atlasShade=watchMapTiles(L.tileLayer(MAP_TILE_ROOT+'hillshademap/{z}/{x}/{y}.png',{...tileOptions,maxNativeZoom:16,opacity:.35}));
 atlasBase=atlasLayers.roads.addTo(atlasMap);atlasMarkers=L.layerGroup().addTo(atlasMap);
 atlasMap.on('zoomend moveend',()=>drawMapMarkers(filtered()));
 atlasMap.on('zoomend',()=>{$('#mapZoomLevel').textContent='縮放 '+atlasMap.getZoom()});
 $('#mapStyle').onchange=()=>{
  atlasMap.removeLayer(atlasBase);if(atlasMap.hasLayer(atlasShade))atlasMap.removeLayer(atlasShade);
  atlasBase=atlasLayers[$('#mapStyle').value].addTo(atlasMap);
  if($('#mapStyle').value==='terrain')atlasShade.addTo(atlasMap);
 };
 $('#mapFit').onclick=()=>fitMapToResults(filtered());
 $('#mapZoom').onclick=()=>fitMapToResults(resorts);
 window.addEventListener('offline',showMapTileNotice);
 window.addEventListener('online',()=>{mapTileErrors=0;mapTileSuccess=0;atlasBase.redraw();if(atlasMap.hasLayer(atlasShade))atlasShade.redraw()});
}
function fitMapToResults(items){
 if(!atlasMap)return;
 const targets=items.length?items:resorts;
 if(targets.length===1)atlasMap.setView(resortLatLng(targets[0]),13,{animate:false});
 else atlasMap.fitBounds(L.latLngBounds(targets.map(resortLatLng)),{padding:[65,70],maxZoom:11,animate:false});
}
function expandMapGroup(group){
 const bounds=L.latLngBounds(group.members.map(resortLatLng)),zoom=atlasMap.getZoom();
 const fit=atlasMap.getBoundsZoom(bounds,false,L.point(100,120));
 if(fit<=zoom)atlasMap.setView([group.coord[1],group.coord[0]],Math.min(18,zoom+1),{animate:false});
 else atlasMap.fitBounds(bounds,{padding:[60,65],maxZoom:Math.min(14,zoom+3),animate:false});
}
function drawMapMarkers(f){
 if(!atlasMap||!Number.isFinite(atlasMap.getZoom()))return;
 atlasMarkers.clearLayers();
 const groups=clusterMapResorts(f,atlasMap.getZoom(),coord=>{const p=atlasMap.latLngToLayerPoint([coord[1],coord[0]]);return [p.x,p.y]});
 groups.forEach(group=>{
  const r=group.members[0],cluster=group.members.length>1,selected=!cluster&&r.id===state.selected,c=macroColors[r.macro],name=mapGroupName(group);
  const icon=L.divIcon({className:'atlas-pin '+(cluster?'atlas-cluster':'')+(selected?' atlas-selected':''),iconSize:[164,58],iconAnchor:[82,58],html:`<span class="atlas-chip" style="--region:${c}"><strong>${escape(name)}</strong>${cluster?`<small>${group.members.length}處 · 放大查看</small>`:''}</span><i class="atlas-dot" style="--region:${c}"></i>`});
  const marker=L.marker([group.coord[1],group.coord[0]],{icon,title:cluster?name+'，'+group.members.length+'處，放大查看':r.name,keyboard:true,riseOnHover:true,zIndexOffset:selected?500:cluster?100:0});
  marker.on('add',()=>{const el=marker.getElement();el.setAttribute('aria-label',cluster?'放大'+name+'，'+group.members.length+'處雪場':'選擇'+r.name);el.setAttribute('aria-pressed',String(selected));if(!cluster)el.dataset.resort=r.id;else el.dataset.cluster=group.members.map(r=>r.id).join(',')});
  marker.on('click',()=>cluster?expandMapGroup(group):choose(r.id));
  marker.addTo(atlasMarkers);
 });
 $('#mapMode').textContent=f.length?f.length+'處符合篩選 · 點名稱選雪場，點雪區放大':'沒有符合條件的雪場';
 $('#mapZoomLevel').textContent='縮放 '+atlasMap.getZoom();
}
function renderMap(f){
 ensureMap();
 if(atlasMap){
  const key=f.map(r=>r.id).join(',');
  if(key!==lastMapFilter){lastMapFilter=key;fitMapToResults(f)}
  drawMapMarkers(f);
 }
 $('#mapLegend').innerHTML=[...new Set(f.map(r=>r.macro))].map(m=>`<span><i style="background:${macroColors[m]}"></i>${m}</span>`).join('');
 $('#mapList').innerHTML=f.length?sorted(f).map(r=>`<button data-id="${r.id}" aria-pressed="${state.selected===r.id}" class="${state.selected===r.id?'active':''}"><i class="resort-dot" style="background:${macroColors[r.macro]}"></i><strong>${escape(r.name)}<small>${prefName(r.pref)} · ${r.airport.code}</small></strong><b>${traffic(r).stars?traffic(r).stars+'星':'待核'}</b></button>`).join(''):'<p class="empty">沒有符合條件的目的地。</p>';
 $$('#mapList button').forEach(b=>b.onclick=()=>choose(b.dataset.id));
}
