/* Data is embedded by scripts/build.mjs. No maps API or runtime dependency. */
const resorts=DATA.resorts,byId=new Map(resorts.map(r=>[r.id,r]));
const $=s=>document.querySelector(s),$$=s=>[...document.querySelectorAll(s)];
const macroColors={'北海道':'#286c80','東北':'#416f65','關東':'#286553','甲信越':'#5f678e','北陸':'#8c635a','東海':'#9a7041','關西':'#7c638b','中國':'#426f86','四國':'#738248','九州':'#b05d3e'};
const state={macro:'',pref:'',collection:'all',destination:'',kind:'',equipment:'',grade:'',query:'',sort:'region',selected:'gala',page:1,fullMap:false,compare:[]};
const yen=n=>'¥'+Math.round(n).toLocaleString('en-US');
const money=a=>!a?'請查官方售價':a[0]===a[1]?yen(a[0]):yen(a[0])+'–'+Math.round(a[1]).toLocaleString('en-US');
const escape=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const prefName=p=>p==='北海道'?p:p==='京都'||p==='大阪'?p+'府':p==='東京'?p+'都':p+'縣';
const number=r=>resorts.indexOf(r)+1;
const timeLabel=r=>{const a=r.access.minutes;return a[0]===a[1]?`${a[0]}分`:`${a[0]}–${a[1]}分`};
const serviceLabels={frequent:'較頻繁公共交通',scheduled:'依時刻表運行',reserved:'季節／預約交通',limited:'少班次・需配合',unknown:'新季交通待核',none:'無可確認一般公共交通'};
const lastLabels={rail:'車站直結／可步行',bus:'路線巴士可達',shuttle:'需雪場接駁',taxi:'末段需計程車',car:'自駕／專車為主'};
function traffic(r){
 const a=r.access;if(a.service==='unknown')return {stars:0,score:null,label:'待核',parts:[]};
 const avg=(a.minutes[0]+a.minutes[1])/2;
 const t=avg<=90?30:avg<=150?24:avg<=210?18:avg<=300?10:5;
 const change=a.lastMile==='car'?0:a.transfers===0?25:a.transfers===1?20:a.transfers===2?12:5;
 const last={rail:25,bus:20,shuttle:15,taxi:5,car:0}[a.lastMile];
 const freq={frequent:20,scheduled:15,reserved:10,limited:5,none:0}[a.service];
 const score=t+change+last+freq,stars=score>=85?5:score>=70?4:score>=55?3:score>=40?2:1;
 return {stars,score,label:['','接送／自駕優先','轉乘與時段要安排','配合班次可行','交通方便','交通很方便'][stars],parts:[['機場至雪場時間',t,30],['轉乘次數',change,25],['最後一段',last,25],['班次與預約條件',freq,20]]};
}
function rating(r,compact=false){const t=traffic(r);return `<span class="rating grade-${t.stars}" aria-label="交通方便度${t.stars?t.stars+'星，'+t.score+'分':'待核'}"><b>${t.stars?'★'.repeat(t.stars)+'<i>'+'☆'.repeat(5-t.stars)+'</i>':'待核'}</b>${compact?'':`<span>${t.label}${t.score===null?'':' · '+t.score+'/100'}</span>`}</span>`}
function eligibleDestinations(){
 const q=state.query.trim().normalize('NFKC').toLowerCase();
 return resorts.filter(r=>(!state.macro||r.macro===state.macro)&&(!state.pref||r.pref===state.pref)&&
  (state.collection!=='tokyo'||r.legacyTokyo)&&(!state.kind||r.kind.includes(state.kind))&&
  (state.equipment!=='snowboard'||!r.skiOnly)&&(!q||(r.name+' '+r.jp+' '+r.pref+' '+r.macro+' '+r.area+' '+(r.aliases||'')).normalize('NFKC').toLowerCase().includes(q))&&
  (!state.grade||(state.grade==='unknown'?traffic(r).stars===0:traffic(r).stars>=Number(state.grade))));
}
function filtered(){return eligibleDestinations().filter(r=>!state.destination||r.id===state.destination)}
function sorted(f){
 const a=[...f];
 if(state.sort==='traffic')a.sort((a,b)=>(traffic(b).score??-1)-(traffic(a).score??-1));
 if(state.sort==='time')a.sort((a,b)=>(a.access.minutes[0]+a.access.minutes[1])-(b.access.minutes[0]+b.access.minutes[1]));
 if(state.sort==='name')a.sort((a,b)=>a.name.localeCompare(b.name,'zh-Hant'));
 if(state.sort==='region')a.sort((a,b)=>DATA.regions.indexOf(a.macro)-DATA.regions.indexOf(b.macro)||a.pref.localeCompare(b.pref,'zh-Hant')||number(a)-number(b));
 return a;
}
function photo(r,mode='card'){
 if(!r.photo?.local)return `<div class="photo-missing"><b>${escape(r.name)}</b><span>官方照片整理中</span><a href="${escape(r.officialUrl)}" target="_blank" rel="noopener">到官方網站看照片</a></div>`;
 return `<img src="${escape(r.photo.local)}" alt="${escape(r.photo.alt||r.name+'官方雪場照片')}" ${mode==='detail'?'fetchpriority="high"':'loading="lazy"'} decoding="async" width="1120" height="700">`;
}
function sourceLink(label,url,cls=''){return `<a class="${cls}" href="${escape(url)}" ${url.startsWith('#')?'':'target="_blank" rel="noopener"'}>${escape(label)}</a>`}
function openPhoto(id){
 const r=byId.get(id);if(!r?.photo)return;
 const dialog=$('#photoDialog');dialog.innerHTML=`<div class="photo-dialog-head"><strong>${escape(r.name)} · 官方參考照片</strong><button id="closePhoto" aria-label="關閉放大照片">關閉</button></div><img src="${escape(r.photo.local)}" alt="${escape(r.photo.alt)}"><div class="photo-dialog-caption">${sourceLink('查看官方出處',r.photo.source)}${sourceLink('開啟官方原始圖片',r.photo.url)}<span>歷年／官方參考影像，非即時雪況。</span></div>`;
 $('#closePhoto').onclick=()=>dialog.close();dialog.showModal();
}
function syncControls(){
 const collectionResorts=resorts.filter(r=>state.collection!=='tokyo'||r.legacyTokyo);
 const availableMacros=DATA.regions.filter(m=>collectionResorts.some(r=>r.macro===m));
 if(state.macro&&!availableMacros.includes(state.macro))state.macro='';
 $('#macro').innerHTML='<option value="">所有滑雪地區</option>'+availableMacros.map(m=>`<option>${m}</option>`).join('');
 $('#macro').value=state.macro;$('#collection').value=state.collection;$('#kind').value=state.kind;$('#equipment').value=state.equipment;$('#grade').value=state.grade;$('#sort').value=state.sort;
 const eligible=resorts.filter(r=>(!state.macro||r.macro===state.macro)&&(state.collection!=='tokyo'||r.legacyTokyo));
 const prefs=[...new Set(eligible.map(r=>r.pref))].sort((a,b)=>a.localeCompare(b,'zh-Hant'));
 if(state.pref&&!prefs.includes(state.pref))state.pref='';
 $('#pref').innerHTML='<option value="">所有都道府縣</option>'+prefs.map(p=>`<option value="${escape(p)}">${prefName(p)} · ${eligible.filter(r=>r.pref===p).length}</option>`).join('');$('#pref').value=state.pref;
 const available=sorted(eligibleDestinations());
 if(state.destination&&!available.some(r=>r.id===state.destination))state.destination='';
 $('#destination').innerHTML='<option value="">全部符合條件的目的地</option>'+available.map(r=>`<option value="${r.id}">${escape(r.name)} · ${prefName(r.pref)}</option>`).join('');$('#destination').value=state.destination;
 $$('#quickFilters button').forEach(b=>b.setAttribute('aria-pressed',b.dataset.quick==='tokyo'?state.collection==='tokyo':b.dataset.quick==='easy'?state.grade==='4':!state.macro&&!state.pref&&state.collection==='all'&&!state.grade));
 $('#regionChips').innerHTML=DATA.regions.map(m=>{const count=collectionResorts.filter(r=>r.macro===m).length;return `<button data-macro="${m}" class="region-chip ${state.macro===m?'active':''}" style="--region:${macroColors[m]}" aria-pressed="${state.macro===m}" ${count?'':'disabled'}>${m}<b>${count}</b></button>`}).join('');
 $$('#regionChips button').forEach(b=>b.onclick=()=>{state.macro=state.macro===b.dataset.macro?'':b.dataset.macro;state.pref='';state.destination='';state.page=1;state.fullMap=false;render();revealResults()});
}
function revealResults(){
 $('#resultStatus').scrollIntoView({behavior:'instant',block:'start'});
}
function choose(id,scroll=true){
 if(!byId.has(id))return;
 if(!eligibleDestinations().some(r=>r.id===id)){const r=byId.get(id);Object.assign(state,{collection:'all',macro:r.macro,pref:r.pref,kind:'',equipment:'',grade:'',query:''});$('#search').value=''}
 state.selected=id;state.destination=id;state.page=1;state.fullMap=false;render();
 if(scroll){$('#detail').scrollIntoView({behavior:'instant',block:'start'});$('#detail').focus({preventScroll:true})}
}
function legacyTransit(r,ap){const o=r.legacy;if(o.special)return ap==='HND'?o.transH:o.transN;const a=DATA.airports[ap].cost,t=DATA.trunks[o.trunk].cost,l=o.lastCost;return [0,1].map(i=>a[i]+t[i]+l[i])}
function legacyBudget(r,ap,d=1){const o=r.legacy,t=legacyTransit(r,ap);return [0,1].map(i=>t[i]*2+o.lift[i]*d+o.rent[i]*d+(d===1?[1500,2500][i]:[5000,8000][i])+(d===2?o.hotel[i]:0))}
function renderDetail(){
 const r=byId.get(state.selected);if(!r)return;
 const t=traffic(r),p=r.photo;
 $('#detail').innerHTML=`<figure class="detail-photo">${photo(r,'detail')}<figcaption>${p?sourceLink('照片出處：官方頁面',p.source)+'<button data-photo="'+r.id+'">放大官方照片</button>':''}<span>官方參考影像・非即時雪況</span></figcaption></figure>
 <div class="detail-body"><p class="location" style="--region:${macroColors[r.macro]}">${escape(r.macro)} · ${escape(prefName(r.pref))} · ${escape(r.area)}</p><div class="detail-title"><div><h2>${escape(r.name)}</h2><p class="japanese">${escape(r.jp)}</p></div><button class="compare-toggle ${state.compare.includes(r.id)?'chosen':''}" data-compare="${r.id}">${state.compare.includes(r.id)?'已加入比較':'加入比較'}</button></div>
 <div class="tags">${r.kind.map(k=>`<span>${escape(k)}</span>`).join('')}${r.skiOnly?'<span class="important">僅雙板 Ski</span>':''}${r.indoor?'<span class="important">室內人工雪</span>':''}${r.legacyTokyo?'<span>原東京近郊名單</span>':''}</div>
 <p class="verdict">${escape(r.verdict)}</p><div class="access-rating"><div><small>交通方便度</small>${rating(r)}</div>${sourceLink('雪場官方網站',r.officialUrl,'official-button')}</div>
 <h3>從哪裡開始比較？</h3><div class="gateway"><b>${escape(r.airport.name)} ${escape(r.airport.code)}</b><span>${r.access.lastMile==='car'?'含自駕／專車的規劃':'從機場車站出發，不含入境與國際航程'}</span></div><p class="route">${escape(r.access.route)}</p>
 <div class="access-facts"><div><small>${r.access.lastMile==='car'?'自駕／專車時間估算':'機場至雪場時間估算'}</small><b>${timeLabel(r)}</b></div><div><small>公共交通換乘</small><b>${r.access.lastMile==='car'?'自駕／專車':r.access.transfers+' 次'}</b></div><div><small>最後一段</small><b>${lastLabels[r.access.lastMile]}</b></div><div><small>班次條件</small><b>${serviceLabels[r.access.service]}</b></div></div><p class="access-note">${escape(r.access.note)}</p>
 <details class="score-explain"><summary>${t.stars?'查看'+t.stars+'星的計算依據':'為什麼暫不給星等？'}</summary>${t.stars?t.parts.map(([n,v,max])=>`<div><span>${n}</span><b>${v} / ${max}</b><meter min="0" max="${max}" value="${v}">${v}</meter></div>`).join(''):'<p>官方冬季路線或接駁條件尚未完整核實。待核不等於不能前往，也不等於零分；請先向營運商確認，再排行程。</p>'}<p>時間分採區間中點；規劃估算與編輯評級，不是官方服務評鑑。${sourceLink('完整評分方式','#method')}</p></details>
 <h3>票價與預算</h3>${r.lift?`<div class="ticket-price"><b>${money(r.lift)}</b><span>成人1日日票 · ${escape(r.liftStatus)}</span></div><p class="price-note">${escape(r.priceNote)}</p>`:'<p class="price-note">此雪場尚未整理可核實的當季售價；請查官方票價、租借與課程套裝，再完成預算。</p>'}
 ${r.legacyTokyo?`<details class="legacy-budget"><summary>保留原東京版：羽田／成田交通與預算</summary><div class="table-scroll"><table><thead><tr><th>原版出發地</th><th>單程估時</th><th>單程交通</th><th>滑1天</th><th>滑2天住1晚</th></tr></thead><tbody>${['HND','NRT'].map(ap=>`<tr><th>${DATA.airports[ap].name}</th><td>${(ap==='HND'?r.legacy.h:r.legacy.n).map(x=>x.toFixed(1)).join('–')}小時</td><td>${money(legacyTransit(r,ap))}</td><td>${money(legacyBudget(r,ap))}</td><td>${money(legacyBudget(r,ap,2))}</td></tr>`).join('')}</tbody></table></div><p>原版資料日期 ${escape(r.checked)}。日預算含機場往返、日票、器材＋雪服與餐費，2天加一晚住宿。均為成人一人的規劃估算；不含教練、機票、小物與押金，並非即時報價。</p></details>`:''}
 <h3>選這座雪場之前</h3><ul class="watch">${r.watch.map(x=>`<li>${escape(x)}</li>`).join('')}</ul>${r.snow?`<p class="fine">雪況判讀：${escape(r.snow)}</p>`:''}
 <h3>官方來源 <small>資料日期 ${escape(r.checked)}</small></h3><div class="source-links">${r.sources.map(([n,u])=>sourceLink(n,u)).join('')}${p?sourceLink('官方照片原始出處',p.source):''}</div></div>`;
 bindCompare($('#detail'));
 $$('#detail [data-photo]').forEach(b=>b.onclick=()=>openPhoto(b.dataset.photo));
}
function renderGallery(f){
 const a=sorted(f),size=12,pages=Math.max(1,Math.ceil(a.length/size));state.page=Math.max(1,Math.min(state.page,pages));
 const page=a.slice((state.page-1)*size,state.page*size);
 $('#galleryCount').textContent=`${f.length}個目的地 · 第${state.page} / ${pages}頁`;
 $('#galleryGrid').innerHTML=page.length?page.map(r=>`<article class="resort-card ${state.selected===r.id?'selected':''}" data-card="${r.id}"><button class="card-image" data-open="${r.id}" aria-label="查看${escape(r.name)}的官方照片與交通">${photo(r)}<span>${escape(r.macro)} · ${escape(prefName(r.pref))}</span></button><div class="card-content"><div class="card-title"><h3><button data-open="${r.id}">${escape(r.name)}</button></h3><span class="index">${String(number(r)).padStart(2,'0')}</span></div><p class="card-jp">${escape(r.jp)}</p>${rating(r)}<p class="card-gateway">${escape(r.airport.name)} ${r.airport.code}<b>${timeLabel(r)}</b></p><p class="card-note">${escape(lastLabels[r.access.lastMile])} · ${escape(serviceLabels[r.access.service])}</p><div class="tags">${r.kind.slice(0,3).map(k=>`<span>${escape(k)}</span>`).join('')}${r.skiOnly?'<span class="important">僅雙板</span>':''}${r.indoor?'<span class="important">室內</span>':''}</div><div class="card-actions"><button class="text-button" data-open="${r.id}">看照片與交通</button><button class="compare-toggle ${state.compare.includes(r.id)?'chosen':''}" data-compare="${r.id}" aria-pressed="${state.compare.includes(r.id)}">${state.compare.includes(r.id)?'已加入':'加入比較'}</button></div><p class="photo-credit">${r.photo?sourceLink('官方照片來源',r.photo.source):sourceLink('雪場官方網站',r.officialUrl)}</p></div></article>`).join(''):'<div class="empty"><h3>沒有符合條件的雪場</h3><p>試著放寬交通星等或清除地區與關鍵字。</p><button class="primary" data-reset>重設篩選</button></div>';
 $$('#galleryGrid [data-open]').forEach(b=>b.onclick=()=>choose(b.dataset.open,true));
 $$('#galleryGrid [data-reset]').forEach(b=>b.onclick=reset);
 bindCompare($('#galleryGrid'));
 $('#pagination').innerHTML=pages>1?`<button id="prevPage" ${state.page===1?'disabled':''}>上一頁</button><span>${state.page} / ${pages}</span><button id="nextPage" ${state.page===pages?'disabled':''}>下一頁</button>`:'';
 if(pages>1){$('#prevPage').onclick=()=>{state.page--;renderGallery(filtered());$('#gallery').scrollIntoView({behavior:'smooth'})};$('#nextPage').onclick=()=>{state.page++;renderGallery(filtered());$('#gallery').scrollIntoView({behavior:'smooth'})}}
}
function bindCompare(root){root.querySelectorAll('[data-compare]').forEach(b=>b.onclick=()=>toggleCompare(b.dataset.compare))}
function toggleCompare(id){
 if(state.compare.includes(id))state.compare=state.compare.filter(x=>x!==id);
 else if(state.compare.length<4)state.compare.push(id);
 else{$('#compareStatus').textContent='最多比較4處；請先移除一處再加入。';$('#selectionNotice').hidden=false;return}
 $('#selectionNotice').hidden=true;
 $('#compareStatus').textContent=state.compare.length?`已選${state.compare.length}處，可跨地區比較。`:'';
 renderCompare();renderGallery(filtered());renderDetail();
}
function renderCompare(){
 $('#compareCount').textContent=state.compare.length;$('#compareDock').hidden=!state.compare.length;
 const a=state.compare.map(id=>byId.get(id)).filter(Boolean);
 $('#compareGrid').innerHTML=a.length?a.map(r=>`<article class="comparison-card"><div class="compare-image">${photo(r)}</div><div><p class="location">${prefName(r.pref)} · ${r.area}</p><h3>${escape(r.name)}</h3>${rating(r)}<dl><dt>比較起點</dt><dd>${escape(r.airport.name)} ${r.airport.code}</dd><dt>機場至雪場估時</dt><dd>${timeLabel(r)}</dd><dt>轉乘／最後一段</dt><dd>${r.access.lastMile==='car'?'自駕／專車':r.access.transfers+'次'} · ${lastLabels[r.access.lastMile]}</dd><dt>班次限制</dt><dd>${serviceLabels[r.access.service]}</dd><dt>成人日票</dt><dd>${money(r.lift)}${r.lift?`<small>${escape(r.liftStatus)}</small>`:''}</dd><dt>適合需求</dt><dd>${r.kind.map(escape).join('、')}${r.skiOnly?'；僅雙板':''}</dd></dl><p class="compare-note">${escape(r.access.note)}</p><div class="compare-actions"><button data-open="${r.id}" class="text-button">看完整詳情</button><button data-remove="${r.id}" class="subtle-button">移除</button></div>${r.photo?sourceLink('官方照片來源',r.photo.source,'photo-credit'):''}</div></article>`).join(''):'<div class="empty"><h3>把想去的雪場放在一起想。</h3><p>在照片卡片或詳情按「加入比較」，最多可並排看4處。更換地區篩選會保留已選項目。</p></div>';
 $$('#compareGrid [data-open]').forEach(b=>b.onclick=()=>choose(b.dataset.open,true));
 $$('#compareGrid [data-remove]').forEach(b=>b.onclick=()=>toggleCompare(b.dataset.remove));
}
function geoPath(project){return GEO.features.map(f=>{const g=f.geometry,ps=g.type==='MultiPolygon'?g.coordinates:[g.coordinates];return ps.map(p=>p.map(r=>r.map((c,i)=>{const q=project(c);return(i?'L':'M')+q.map(v=>v.toFixed(1)).join(',')}).join('')+'Z').join('')).join('')}).join('')}
function mapTextWidth(s){return [...s].reduce((w,c)=>w+(/[^\u0000-\u00ff]/.test(c)?15:8),0)}
function mapNameLines(name){
 const lines=[''];for(const c of [...name]){const i=lines.length-1;if(mapTextWidth(lines[i]+c)>152&&lines[i])lines.push(c);else lines[i]+=c}
 return lines.map(s=>s.trim());
}
function placeMapLabels(nodes,w,h){
 const placed=[];let availableHeight=h;
 for(const n of [...nodes].sort((a,b)=>a.p[1]-b.p[1]||a.p[0]-b.p[0])){
  const minX=n.width/2+12,maxX=w-n.width/2-12,minY=n.height/2+42,maxY=availableHeight-n.height/2-12;
  const ax=Math.max(minX,Math.min(maxX,n.p[0])),ay=Math.max(minY,Math.min(maxY,n.p[1]));
  let best=null,bestDistance=Infinity;
  const offer=(x,y)=>{const d=(x-ax)**2+(y-ay)**2;if(d>=bestDistance)return;if(placed.some(a=>Math.abs(a.x-x)<(a.width+n.width)/2+7&&Math.abs(a.y-y)<(a.height+n.height)/2+7))return;best={x,y};bestDistance=d};
  offer(ax,ay);
  for(let y=minY;y<=maxY;y+=12)for(let x=minX;x<=maxX;x+=12)offer(x,y);
  if(!best){availableHeight+=n.height+20;best={x:ax,y:availableHeight-n.height/2-12}}
  Object.assign(n,best);placed.push(n);
 }
 return nodes;
}
function renderMap(f){
 const regionMode=(!state.macro&&!state.pref&&f.length>25)||state.fullMap;
 let bounds=[128.7,146.4,30.7,46.3];
 if(!regionMode&&f.length){const xs=f.map(r=>r.coord[0]),ys=f.map(r=>r.coord[1]),cx=(Math.min(...xs)+Math.max(...xs))/2,cy=(Math.min(...ys)+Math.max(...ys))/2;const dx=Math.max(1.1,Math.max(...xs)-Math.min(...xs)+.6),dy=Math.max(.85,Math.max(...ys)-Math.min(...ys)+.5);bounds=[cx-dx/2,cx+dx/2,cy-dy/2,cy+dy/2]}
 const w=Math.max(320,Math.round($('#map').parentElement.clientWidth)),count=regionMode?DATA.regions.filter(m=>f.some(r=>r.macro===m)).length:f.length;
 const h=Math.max(480,Math.ceil(count*185*60/(w*.75))),scale=Math.min((w-90)/((bounds[1]-bounds[0])*.8),(h-130)/(bounds[3]-bounds[2]));
 $('#map').setAttribute('viewBox',`0 0 ${w} ${h}`);
 $('#map').style.height=h+'px';
 const ox=(w-(bounds[1]-bounds[0])*.8*scale)/2,oy=(h-(bounds[3]-bounds[2])*scale)/2;
 const pr=([lon,lat])=>[ox+(lon-bounds[0])*.8*scale,oy+(bounds[3]-lat)*scale];
 $('#land').innerHTML=`<path d="${geoPath(pr)}"/>`;
 let nodes=regionMode?DATA.regions.map(m=>{const a=f.filter(r=>r.macro===m);if(!a.length)return null;const p=pr([a.reduce((n,r)=>n+r.coord[0],0)/a.length,a.reduce((n,r)=>n+r.coord[1],0)/a.length]);return {id:m,macro:m,count:a.length,p,lines:[m,a.length+'處雪場']}}).filter(Boolean):f.map(r=>({id:r.id,r,p:pr(r.coord),lines:mapNameLines(r.name)}));
 nodes.forEach(n=>{n.width=Math.max(92,...n.lines.map(s=>mapTextWidth(s)+24));n.height=n.lines.length*20+18});
 placeMapLabels(nodes,w,h);
 const visibleHeight=Math.max(h,...nodes.map(n=>n.y+n.height/2+12));
 $('#map').setAttribute('viewBox',`0 0 ${w} ${visibleHeight}`);$('#map').style.height=visibleHeight+'px';
 const guides=nodes.map(n=>`<g class="map-guide" style="--region:${macroColors[n.macro||n.r.macro]}"><line x1="${n.p[0]}" y1="${n.p[1]}" x2="${n.x}" y2="${n.y}"/><circle cx="${n.p[0]}" cy="${n.p[1]}" r="4"/></g>`).join('');
 $('#markers').innerHTML=guides+nodes.map(n=>{const selected=n.r?.id===state.selected,c=macroColors[n.macro||n.r.macro];return `<g role="button" tabindex="0" aria-pressed="${selected}" class="map-marker ${selected?'selected':''}" data-${regionMode?'macro':'resort'}="${n.id}" aria-label="${regionMode?'篩選'+n.macro+'地區'+n.count+'處雪場':'查看'+escape(n.r.name)}" style="--region:${c}"><title>${escape(n.r?.name||n.macro)}</title><rect class="map-name-box" x="${n.x-n.width/2}" y="${n.y-n.height/2}" width="${n.width}" height="${n.height}" rx="5"/><text class="map-name" x="${n.x}" y="${n.y-(n.lines.length-1)*10+1}">${n.lines.map((s,i)=>`<tspan x="${n.x}" dy="${i?20:0}"${regionMode&&i?' class="map-count"':''}>${escape(s)}</tspan>`).join('')}</text></g>`}).join('');
 $$('#markers [data-macro]').forEach(b=>b.onclick=()=>{state.macro=b.dataset.macro;state.pref='';state.destination='';state.page=1;state.fullMap=false;render();revealResults()});
 $$('#markers [data-resort]').forEach(b=>b.onclick=()=>choose(b.dataset.resort));
 $$('#markers [role="button"]').forEach(b=>b.onkeydown=e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();b.onclick()}});
 $('#mapMode').textContent=regionMode?'全國總覽 · 點地區看雪場名稱':'直接點雪場名稱，查看照片與交通';
 $('#mapZoom').textContent=state.fullMap?'放大篩選結果':'全國總覽';
 $('#mapLegend').innerHTML=[...new Set(f.map(r=>r.macro))].map(m=>`<span><i style="background:${macroColors[m]}"></i>${m}</span>`).join('');
 $('#mapList').innerHTML=f.length?sorted(f).map(r=>`<button data-id="${r.id}" aria-pressed="${state.selected===r.id}" class="${state.selected===r.id?'active':''}"><i class="resort-dot" style="background:${macroColors[r.macro]}"></i><strong>${escape(r.name)}<small>${prefName(r.pref)} · ${r.airport.code}</small></strong><b>${traffic(r).stars?traffic(r).stars+'星':'待核'}</b></button>`).join(''):'<p class="empty">沒有符合條件的目的地。</p>';
 $$('#mapList button').forEach(b=>b.onclick=()=>choose(b.dataset.id));
}
function renderSources(f){
 $('#sourceCount').textContent=`目前篩選${f.length}處 · 官方網站、交通與照片來源`;
 $('#sourcesGrid').innerHTML=f.map(r=>`<details><summary>${escape(r.name)}<span>${escape(prefName(r.pref))} · ${r.checked}</span></summary>${r.sources.map(([n,u])=>sourceLink(n,u)).join('')}${r.photo?sourceLink('官方照片出處',r.photo.source):''}</details>`).join('');
}
function render(){
 syncControls();const f=filtered();
 if(f.length&&!f.some(r=>r.id===state.selected))state.selected=f[0].id;
 const filters=[state.collection==='tokyo'?'原東京近郊34處':state.macro||'全日本',state.pref?prefName(state.pref):'',state.destination?byId.get(state.destination).name:'',state.grade?(state.grade==='unknown'?'交通待核':state.grade+'星以上'):'',state.query?'搜尋「'+state.query+'」':''].filter(Boolean);
 $('#resultStatus').textContent=`${filters.join(' · ')} · ${f.length} / ${resorts.length}處符合條件`;
 $('#resultStatus').classList.toggle('empty-status',!f.length);
 $('#clearDestination').hidden=!state.destination;
 $('#emptyDetailNotice').hidden=f.length>0;
 if(f.length)renderDetail();
 renderMap(f);renderGallery(f);renderSources(f);
}
function reset(){Object.assign(state,{macro:'',pref:'',collection:'all',destination:'',kind:'',equipment:'',grade:'',query:'',sort:'region',page:1,fullMap:false});$('#search').value='';render()}
function init(){
 $('#totalResorts').textContent=resorts.length;$('#totalPrefs').textContent=new Set(resorts.map(r=>r.pref)).size;$('#totalPhotos').textContent=resorts.filter(r=>r.photo?.local).length;
 $('#macro').innerHTML='<option value="">所有滑雪地區</option>'+DATA.regions.map(m=>`<option>${m}</option>`).join('');
 for(const [id,key] of [['macro','macro'],['pref','pref'],['collection','collection'],['destination','destination'],['kind','kind'],['equipment','equipment'],['grade','grade'],['sort','sort']])$('#'+id).onchange=e=>{state[key]=e.target.value;if(key!=='destination'&&key!=='sort')state.destination='';if(key==='macro')state.pref='';if(key==='collection'){state.macro='';state.pref=''}state.page=1;state.fullMap=false;render();if(key==='sort')$('#galleryCount').scrollIntoView({behavior:'instant',block:'start'});else revealResults()};
 $('#search').oninput=e=>{state.query=e.target.value;state.destination='';state.page=1;render()};
 $('#search').onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();revealResults()}};
 $('#resetFilters').onclick=reset;$('#mapZoom').onclick=()=>{state.fullMap=!state.fullMap;renderMap(filtered())};
 $('#clearDestination').onclick=()=>{state.destination='';render();revealResults()};
 $$('#quickFilters button').forEach(b=>b.onclick=()=>{reset();if(b.dataset.quick==='tokyo')state.collection='tokyo';if(b.dataset.quick==='easy')state.grade='4';render();revealResults()});
 $('#clearCompare').onclick=()=>{state.compare=[];$('#compareStatus').textContent='';renderCompare();renderGallery(filtered());renderDetail()};
 $('#openCompare').onclick=()=>$('#compare').scrollIntoView({behavior:'smooth'});
 $('#print').onclick=()=>window.print();
 $('#dismissNotice').onclick=()=>$('#selectionNotice').hidden=true;
 let mapWidth=0;new ResizeObserver(entries=>{const width=Math.round(entries[0].contentRect.width);if(width!==mapWidth){mapWidth=width;renderMap(filtered())}}).observe($('#map').parentElement);
 render();renderCompare();
}
init();
