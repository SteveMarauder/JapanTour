import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import assert from 'node:assert/strict';
import {fileURLToPath} from 'node:url';
const root=path.dirname(fileURLToPath(import.meta.url));
const DATA=JSON.parse(fs.readFileSync(path.join(root,'src/data.json'),'utf8'));
const app=fs.readFileSync(path.join(root,'src/app.js'),'utf8');
const AIRPORT_DATA=JSON.parse(fs.readFileSync(path.join(root,'src/map-airports.json'),'utf8'));
const context=vm.createContext({DATA,AIRPORT_DATA});
vm.runInContext(fs.readFileSync(path.join(root,'src/map.js'),'utf8'),context);
vm.runInContext(app.replace(/\ninit\(\);\s*$/,''),context);
const run=s=>vm.runInContext(s,context);
assert.equal(DATA.resorts.length,100);
assert.equal(new Set(DATA.resorts.map(r=>r.id)).size,100);
const original=['norn','hodaigi','minakami','okutone','mtt','tambara','kawaba','iwakura','ogna','katashina','tokura','marunuma','kusatsu','manza','palcall','hunter','edelweiss','nikko','sayama','gala','nakazato','iwappara','maiko','kagura','naeba','karuizawa','goryu','happo','tsugaike','nozawa','shiga','fujiten','sunmeadows','yeti'];
assert.deepEqual(DATA.resorts.filter(r=>r.legacyTokyo).map(r=>r.id).sort(),original.sort(),'original Tokyo collection must remain complete');
assert.equal(run('filtered().length'),100);
run("state.destination='nekoma'");assert.equal(run('filtered().length'),1);assert.equal(run('filtered()[0].id'),'nekoma');
run("state.destination=''");assert.equal(run('filtered().length'),100);
run("state.collection='tokyo'");assert.equal(run('filtered().length'),34);
run("state.pref='新潟'");assert.equal(run('filtered().length'),6);
run("state.collection='all'");assert.equal(run('filtered().length'),13);
run("state.pref='';state.macro='北海道'");assert.equal(run('filtered().length'),9);
run("state.macro='';state.equipment='snowboard'");assert.equal(run("filtered().some(r=>r.id==='katashina')"),false);
run("state.equipment='';state.query='GALA'");assert.equal(run('filtered()[0].id'),'gala');
run("state.query='湯沢中里'");assert.equal(run('filtered()[0].id'),'nakazato');
for(const alias of ['貓魔','猫魔','磐梯山','盤梯山','盤梯山貓魔','Alts Bandai']){run('state.query='+JSON.stringify(alias));assert.ok(run("filtered().some(r=>r.id==='nekoma')"),'Nekoma alias '+alias)}
run("state.query='';state.grade='4'");assert.ok(run('filtered().length')>0);assert.ok(run('filtered().every(r=>traffic(r).stars>=4)'));
run("state.grade='unknown'");assert.ok(run('filtered().length')>0);assert.ok(run('filtered().every(r=>traffic(r).score===null)'));
run("state.grade='';state.query='this-is-not-a-resort'");assert.equal(run('filtered().length'),0);
run("state.query=''");
for(const r of DATA.resorts){
 assert.ok(DATA.regions.includes(r.macro),r.id+' macro');
 assert.ok(r.airport?.code&&r.airport.name,r.id+' airport');
 assert.ok(r.access.minutes.length===2&&r.access.minutes.every(Number.isFinite)&&r.access.minutes[0]<=r.access.minutes[1],r.id+' time');
 const t=run('traffic(byId.get('+JSON.stringify(r.id)+'))');
 assert.ok(t.stars>=0&&t.stars<=5,r.id+' stars');
 assert.ok(t.score===null||Number.isFinite(t.score)&&t.score>=0&&t.score<=100,r.id+' score');
 if(r.access.service==='unknown')assert.equal(t.score,null,r.id+' uncertainty must not be assigned a score');
 if(r.access.lastMile==='car')assert.ok(t.stars<=2,r.id+' car-only must not receive easy-public-transport rating');
 assert.ok(r.sources.length&&r.sources.every(([name,url])=>name&&/^https?:\/\//.test(url)),r.id+' official sources');
 if(r.legacyTokyo){const b=run('legacyBudget(byId.get('+JSON.stringify(r.id)+'),"HND",2)');assert.ok(b.every(Number.isFinite)&&b[0]<=b[1],r.id+' retained budget');}
 if(process.argv.includes('--photos')){
  assert.ok(r.photo?.local,r.id+' missing official photo');
  assert.ok(fs.existsSync(path.join(root,r.photo.local)),r.id+' photo file');
  assert.ok(/^https:\/\//.test(r.photo.source)&&/^https:\/\//.test(r.photo.url),r.id+' photo provenance');
 }
}
const html=fs.readFileSync(path.join(root,'index.html'),'utf8');
// Geographic coordinates must not be swapped, and zoom grouping must preserve every resort.
for(const r of DATA.resorts){const ll=run('resortLatLng(byId.get('+JSON.stringify(r.id)+'))');assert.equal(ll[0],r.coord[1]);assert.equal(ll[1],r.coord[0]);assert.ok(ll[0]>24&&ll[0]<46&&ll[1]>122&&ll[1]<150,r.id+' Japan coordinates')}
const clustered=run('clusterMapResorts(resorts,6,c=>[c[0]*40,c[1]*40])');
assert.deepEqual(clustered.flatMap(g=>Array.from(g.members,r=>r.id)).sort(),DATA.resorts.map(r=>r.id).sort());
assert.ok(clustered.length<100);
assert.ok(run('clusterMapResorts(resorts,6,c=>[c[0]*40,c[1]*40]).every(g=>/[^0-9]/.test(mapGroupName(g)))'));
const closeCount=run("clusterMapResorts(resorts.filter(r=>['gala','naeba'].includes(r.id)),8,()=>[0,0]).length");
assert.equal(closeCount,1,'nearby resorts group at overview zoom');
assert.equal(run('clusterMapResorts(resorts,14,()=>[0,0]).length'),100,'zooming in restores every individual named marker');
assert.ok(fs.existsSync(path.join(root,'vendor/leaflet/LICENSE')),'Leaflet license retained');
assert.equal(AIRPORT_DATA.airports.length,25);
assert.equal(new Set(AIRPORT_DATA.airports.map(a=>a.code)).size,25);
for(const a of AIRPORT_DATA.airports)assert.ok(a.coord[0]>122&&a.coord[0]<150&&a.coord[1]>24&&a.coord[1]<46&&a.source.startsWith('https://ourairports.com/airports/'),a.code+' airport coordinates and source');
assert.deepEqual(run("mapAirportsFor(resorts.filter(r=>r.id==='gala')).map(a=>a.code)").sort(),['HND','NRT']);
assert.deepEqual(run("mapAirportsFor(resorts.filter(r=>r.id==='nekoma')).map(a=>a.code)"),['FKS']);
assert.deepEqual(run("mapAirportsFor(resorts.filter(r=>r.macro==='北海道')).map(a=>a.code)").sort(),['AKJ','CTS']);
assert.equal(run('mapAirportsFor([]).length'),0);
const labels=run('airportLabelLayout(AIRPORT_DATA.airports,()=>({x:160,y:250}),320,510,true)');
assert.equal(labels.length,25);
for(let i=0;i<labels.length;i++){const a=labels[i];assert.ok(a.x-a.w/2>=0&&a.x+a.w/2<=320&&a.y-a.h/2>=0&&a.y+a.h/2<=510,a.airport.code+' airport label bounds');for(const b of labels.slice(i+1))assert.ok(Math.abs(a.x-b.x)>=(a.w+b.w)/2||Math.abs(a.y-b.y)>=(a.h+b.h)/2,'airport labels overlap')}
assert.ok(html.includes('blank/{z}/{x}/{y}.png')&&!html.includes('hillshademap/{z}/{x}/{y}.png'),'simple line map replaces terrain shading');
assert.ok(html.includes('cyberjapandata.gsi.go.jp/xyz/')&&html.includes('zoomInTitle:')&&html.includes('國土地理院'),'real map, zoom controls and source credit bundled');
const markup=html.replace(/<script>[\s\S]*?<\/script>/g,'');
const ids=[...markup.matchAll(/(?<![-\w])id="([^"]+)"/g)].map(m=>m[1]);
assert.equal(ids.length,new Set(ids).size,'unique DOM IDs');
for(const a of markup.matchAll(/href="#([^"]+)"/g))assert.ok(ids.includes(a[1]),'missing anchor '+a[1]);
const scripts=[...html.matchAll(/<script>([\s\S]*?)<\/script>/g)];for(const s of scripts)new vm.Script(s[1]);
console.log('PASS: 100 destinations and original 34; linked filters; Nekoma aliases; coordinates and named zoom groups; 25 sourced airports including HND/NRT; regional airport selection; separated mobile airport labels; simple line map; uncertainty ratings; budgets; script syntax; unique IDs'+(process.argv.includes('--photos')?'; 100 official photos.':'.'));
