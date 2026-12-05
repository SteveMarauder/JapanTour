/* Leaflet 1.9.4 is bundled locally. GSI tiles are requested only for the visible map. */
const MAP_CREDIT='<a href="https://maps.gsi.go.jp/development/ichiran.html" target="_blank" rel="noopener">國土地理院・地理院圖磚</a>';
const MAP_TILE_ROOT='https://cyberjapandata.gsi.go.jp/xyz/';
let atlasMap,atlasMarkers,atlasAirports,atlasBase,atlasFallback;
let lastMapFilter=null,mapTileSuccess=0,mapTileErrors=0;
function resortLatLng(r){return [r.coord[1],r.coord[0]]}
function mapAirportsFor(items){
 const codes=new Set(items.map(r=>r.airport.code));
 if(items.some(r=>r.legacyTokyo))codes.add('NRT');
 return AIRPORT_DATA.airports.filter(a=>codes.has(a.code));
}
function airportMapCount(a,items){return items.filter(r=>r.airport.code===a.code||(a.code==='NRT'&&r.legacyTokyo)).length}
function airportLabelLayout(airports,project,width,height,compact,blocked=[]){
 const occupied=[...blocked],placed=[];
 for(const a of airports){
  const p=project(a.coord);if(p.x<0||p.y<0||p.x>width||p.y>height)continue;
  const label=a.name.replace('機場',''),w=compact?72:Math.min(190,Math.max(110,[...label].length*14+60)),h=compact?30:36;
  const target={x:Math.max(w/2+8,Math.min(width-w/2-8,p.x)),y:Math.max(h/2+8,Math.min(height-h/2-8,p.y-30))};
  let best=null,score=Infinity;
  const offer=(x,y)=>{const distance=(x-target.x)**2+(y-target.y)**2;if(distance>=score)return;if(occupied.some(b=>Math.abs(b.x-x)<(b.w+w)/2+5&&Math.abs(b.y-y)<(b.h+h)/2+5))return;best={x,y};score=distance};
  offer(target.x,target.y);
  for(let y=h/2+8;y<=height-h/2-8;y+=12)for(let x=w/2+8;x<=width-w/2-8;x+=12)offer(x,y);
  const point=best||target;const node={airport:a,p,...point,w,h,compact};placed.push(node);occupied.push(node);
 }
 return placed;
}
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
 atlasMap.createPane('airports');atlasMap.getPane('airports').style.zIndex='620';
 atlasFallback=L.geoJSON(GEO,{pane:'fallback',interactive:false,style:{color:'#b2beb7',weight:1,fillColor:'#f5f7f3',fillOpacity:1}}).addTo(atlasMap);
 // GSI blank tiles provide geographic coastlines and administrative lines without relief.
 atlasBase=watchMapTiles(L.tileLayer(MAP_TILE_ROOT+'blank/{z}/{x}/{y}.png',{minZoom:3,maxZoom:18,minNativeZoom:5,maxNativeZoom:14,noWrap:true,bounds:[[24,122],[46.5,150]],attribution:MAP_CREDIT,keepBuffer:1,updateWhenIdle:true})).addTo(atlasMap);
 atlasMap.attributionControl.addAttribution('<a href="https://ourairports.com/data/" target="_blank" rel="noopener">機場：OurAirports</a>');
 atlasMarkers=L.layerGroup().addTo(atlasMap);atlasAirports=L.layerGroup().addTo(atlasMap);
 atlasMap.on('zoomend moveend',()=>drawMapMarkers(filtered()));
 atlasMap.on('zoomend',()=>{$('#mapZoomLevel').textContent='縮放 '+atlasMap.getZoom()});
 $('#showAirports').onchange=()=>{fitMapToResults(filtered());drawMapAirports(filtered())};
 $('#mapFit').onclick=()=>fitMapToResults(filtered());
 $('#mapZoom').onclick=()=>fitMapToResults(resorts);
 window.addEventListener('offline',showMapTileNotice);
 window.addEventListener('online',()=>{mapTileErrors=0;mapTileSuccess=0;atlasBase.redraw()});
}
function fitMapToResults(items){
 if(!atlasMap)return;
 const targets=items.length?items:resorts;
 const points=targets.map(resortLatLng),airports=$('#showAirports').checked?mapAirportsFor(targets):[];
 points.push(...airports.map(resortLatLng));
 if(points.length===1)atlasMap.setView(points[0],13,{animate:false});
 else atlasMap.fitBounds(L.latLngBounds(points),{padding:[85,85],maxZoom:11,animate:false});
}
function expandMapGroup(group){
 const bounds=L.latLngBounds(group.members.map(resortLatLng)),zoom=atlasMap.getZoom();
 const fit=atlasMap.getBoundsZoom(bounds,false,L.point(100,120));
 if(fit<=zoom)atlasMap.setView([group.coord[1],group.coord[0]],Math.min(18,zoom+1),{animate:false});
 else atlasMap.fitBounds(bounds,{padding:[60,65],maxZoom:Math.min(14,zoom+3),animate:false});
}
function bindMapMarkerActivation(marker,action){
 marker.on('click',action);
 marker.on('add',()=>{marker.getElement().onkeydown=e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();e.stopPropagation();action()}}});
}
function drawMapMarkers(f){
 if(!atlasMap||!Number.isFinite(atlasMap.getZoom()))return;
 atlasMarkers.clearLayers();
 const groups=clusterMapResorts(f,atlasMap.getZoom(),coord=>{const p=atlasMap.latLngToLayerPoint([coord[1],coord[0]]);return [p.x,p.y]});
 groups.forEach(group=>{
  const r=group.members[0],cluster=group.members.length>1,selected=!cluster&&r.id===state.selected,c=macroColors[r.macro],name=mapGroupName(group);
  const icon=L.divIcon({className:'atlas-pin '+(cluster?'atlas-cluster':'')+(selected?' atlas-selected':''),iconSize:[164,58],iconAnchor:[82,58],html:`<span class="atlas-chip" style="--region:${c}"><strong>${escape(name)}</strong>${cluster?`<small>${group.members.length}處 · 放大查看</small>`:''}</span><i class="atlas-dot" style="--region:${c}"></i>`});
  const marker=L.marker([group.coord[1],group.coord[0]],{icon,title:cluster?name+'，'+group.members.length+'處，放大查看':r.name,keyboard:true,riseOnHover:true,zIndexOffset:selected?500:cluster?100:0});
  marker.on('add',()=>{const el=marker.getElement();el.setAttribute('aria-label',cluster?'查看'+name+'，'+group.members.length+'處雪場':'查看'+r.name+'地圖卡片');el.setAttribute('aria-pressed',String(selected));if(!cluster)el.dataset.resort=r.id;else el.dataset.cluster=group.members.map(r=>r.id).join(',')});
  bindMapMarkerActivation(marker,()=>cluster?openMapGroup(group):choose(r.id));
  marker.addTo(atlasMarkers);
 });
 $('#mapMode').textContent=f.length?f.length+'處符合篩選 · 點名稱開卡片，點雪區選目的地':'沒有符合條件的雪場';
 $('#mapZoomLevel').textContent='縮放 '+atlasMap.getZoom();
 drawMapAirports(f);
}
function drawMapAirports(items){
 if(!atlasAirports||!Number.isFinite(atlasMap.getZoom()))return;
 atlasAirports.clearLayers();const airports=mapAirportsFor(items),show=$('#showAirports').checked;
 $('#mapAirportStatus').textContent=show?'相關機場 '+airports.length+'座':'機場已隱藏';
 if(!show)return;
 const size=atlasMap.getSize(),container=atlasMap.getContainer().getBoundingClientRect();
 const blocked=[...atlasMap.getContainer().querySelectorAll('.atlas-chip,.leaflet-control')].map(el=>{const b=el.getBoundingClientRect();return {x:b.left-container.left+b.width/2,y:b.top-container.top+b.height/2,w:b.width,h:b.height}});
 const compact=atlasMap.getZoom()<=5,major=new Set(['CTS','HND','NRT','NGO','KIX','FUK']);
 const named=compact?airports.filter(a=>major.has(a.code)):airports;
 const layout=airportLabelLayout(named,c=>atlasMap.latLngToContainerPoint([c[1],c[0]]),size.x,size.y,compact,blocked);
 airports.forEach(a=>{
  const icon=L.divIcon({className:'airport-site',iconSize:[20,20],iconAnchor:[10,10],html:'<span aria-hidden="true">✈</span>'});
  const marker=L.marker(resortLatLng(a),{pane:'airports',icon,title:a.name+' '+a.code,keyboard:true,zIndexOffset:900});
  marker.on('add',()=>{const el=marker.getElement();el.dataset.airport=a.code;el.setAttribute('aria-label','查看'+a.name+' '+a.code)});
  bindMapMarkerActivation(marker,()=>openAirportInfo(a,items));marker.addTo(atlasAirports);
 });
 layout.forEach(n=>{
  const a=n.airport,latlng=resortLatLng(a),offset=[n.x-n.p.x,n.y-n.p.y];
  L.polyline([latlng,atlasMap.containerPointToLatLng([n.x,n.y])],{pane:'airports',color:'#5d83a5',weight:1,opacity:.7,interactive:false}).addTo(atlasAirports);
  const name=a.name.replace('機場','');
  const icon=L.divIcon({className:'airport-pin',iconSize:[n.w,n.h],iconAnchor:[n.w/2-offset[0],n.h/2-offset[1]],html:`<span class="airport-chip"><b aria-hidden="true">✈</b><strong>${n.compact?'':escape(name)+' '}<span>${a.code}</span></strong></span>`});
  const marker=L.marker(latlng,{pane:'airports',icon,title:a.name+' '+a.code,keyboard:false,zIndexOffset:800});
  marker.on('add',()=>{const el=marker.getElement();el.dataset.airportLabel=a.code;el.setAttribute('aria-hidden','true')});
  marker.on('click',()=>openAirportInfo(a,items));
  marker.addTo(atlasAirports);
 });
}
function openAirportInfo(a,items){
 const count=airportMapCount(a,items),note=a.code==='NRT'?'原東京近郊名單保留成田出發交通與預算，請展開雪場詳情查看。':`目前篩選中有${count}處目的地以此機場作交通評級起點。`;
 const content=`<div class="airport-popup"><p class="airport-popup-code">✈ ${a.code} · ${a.icao}</p><h3>${escape(a.name)}</h3><p>${note}</p><p>估時從機場出發計算，接駁條件見各雪場的官方來源。</p><div>${/^https:\/\//.test(a.officialUrl||'')?sourceLink('機場官方網站',a.officialUrl):''}${sourceLink('機場位置資料',a.source)}</div></div>`;
 L.popup({maxWidth:275,autoPanPadding:[35,35]}).setLatLng(resortLatLng(a)).setContent(content).openOn(atlasMap);
}
function openResortInfo(r){
 const content=document.createElement('div');content.className='resort-popup';content.dataset.mapCard=r.id;
 content.innerHTML=`<div class="resort-popup-photo">${photo(r)}</div><div class="resort-popup-body"><p class="location">${escape(r.macro)} · ${escape(prefName(r.pref))}</p><h3>${escape(r.name)}</h3>${rating(r,true)}<p class="resort-popup-access">${escape(r.airport.name)} ${escape(r.airport.code)} · ${timeLabel(r)}<br>${escape(lastLabels[r.access.lastMile])}</p><div class="resort-popup-actions"><button class="primary" data-map-detail>完整交通與預算</button><button class="text-button" data-map-photo>放大照片</button></div><p class="resort-popup-credit">${sourceLink('官方照片來源',r.photo?.source||r.officialUrl)} · 非即時雪況</p></div>`;
 content.querySelector('[data-map-detail]').onclick=showResortDetail;
 content.querySelector('[data-map-photo]').onclick=()=>openPhoto(r.id);
 // A standalone popup survives the marker redraw caused by zooming and auto-pan.
 const popup=L.popup({className:'resort-map-popup',minWidth:200,maxWidth:280,offset:[0,-12],autoPanPadding:[24,24]}).setLatLng(resortLatLng(r)).setContent(content).openOn(atlasMap);
 popup.getElement().setAttribute('role','dialog');popup.getElement().setAttribute('aria-label',r.name+'地圖資訊卡');
 content.querySelector('[data-map-detail]').focus({preventScroll:true});
}
function openMapGroup(group){
 expandMapGroup(group);
 const content=document.createElement('div');content.className='map-group-popup';
 content.innerHTML=`<h3>${escape(mapGroupName(group))}</h3><p>選一座雪場，在地圖開啟照片與交通。</p><div class="map-group-choices">${sorted(group.members).map(r=>`<button data-map-resort="${r.id}"><strong>${escape(r.name)}</strong><span>${escape(prefName(r.pref))} · ${traffic(r).stars?traffic(r).stars+'星':'交通待核'}</span></button>`).join('')}</div>`;
 content.querySelectorAll('[data-map-resort]').forEach(b=>b.onclick=()=>choose(b.dataset.mapResort));
 const popup=L.popup({minWidth:200,maxWidth:280,autoPanPadding:[24,24]}).setLatLng([group.coord[1],group.coord[0]]).setContent(content).openOn(atlasMap);
 popup.getElement().setAttribute('role','dialog');popup.getElement().setAttribute('aria-label',mapGroupName(group)+'目的地清單');
 content.querySelector('button').focus({preventScroll:true});
}
function renderMap(f){
 ensureMap();
 if(atlasMap){
  const key=f.map(r=>r.id).join(',');
  if(key!==lastMapFilter){atlasMap.closePopup();lastMapFilter=key;fitMapToResults(f)}
  drawMapMarkers(f);
 }
 $('#mapLegend').innerHTML='<span class="airport-legend">✈ 機場</span>'+[...new Set(f.map(r=>r.macro))].map(m=>`<span><i style="background:${macroColors[m]}"></i>${m}</span>`).join('');
 $('#mapList').innerHTML=f.length?sorted(f).map(r=>`<button data-id="${r.id}" aria-pressed="${state.selected===r.id}" class="${state.selected===r.id?'active':''}"><i class="resort-dot" style="background:${macroColors[r.macro]}"></i><strong>${escape(r.name)}<small>${prefName(r.pref)} · ${r.airport.code}</small></strong><b>${traffic(r).stars?traffic(r).stars+'星':'待核'}</b></button>`).join(''):'<p class="empty">沒有符合條件的目的地。</p>';
 $$('#mapList button').forEach(b=>b.onclick=()=>choose(b.dataset.id));
}
