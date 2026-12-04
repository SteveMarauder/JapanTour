import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import assert from 'node:assert/strict';
import {fileURLToPath} from 'node:url';
const root=path.dirname(fileURLToPath(import.meta.url));
const DATA=JSON.parse(fs.readFileSync(path.join(root,'src/data.json'),'utf8'));
const app=fs.readFileSync(path.join(root,'src/app.js'),'utf8');
const context=vm.createContext({DATA});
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
// Dense labels must remain readable, clickable, separated and inside the map.
for(const width of [320,390,580,800])for(const group of [DATA.resorts.filter(r=>r.legacyTokyo),...DATA.regions.map(m=>DATA.resorts.filter(r=>r.macro===m))]){
 const height=Math.max(480,Math.ceil(group.length*185*60/(width*.75)));
 const nodes=group.map(r=>{const lines=run('mapNameLines('+JSON.stringify(r.name)+')');return {id:r.id,p:[width/2,height/2],lines,width:Math.max(92,...lines.map(s=>run('mapTextWidth('+JSON.stringify(s)+')')+24)),height:lines.length*20+18}});
 context.labelInput=nodes;context.labelWidth=width;context.labelHeight=height;
 let placed;try{placed=run('placeMapLabels(labelInput,labelWidth,labelHeight)')}catch(e){throw new Error('Label layout '+width+'px, '+group.length+' resorts, '+group[0]?.macro+': '+e.message)}
 for(let i=0;i<placed.length;i++){
  const visibleHeight=Math.max(height,...placed.map(n=>n.y+n.height/2+12));
  const a=placed[i];assert.ok(a.x-a.width/2>=0&&a.x+a.width/2<=width&&a.y-a.height/2>=0&&a.y+a.height/2<=visibleHeight,a.id+' label clipped');
  assert.equal(a.lines.join('').replace(/\s/g,''),group.find(r=>r.id===a.id).name.replace(/\s/g,''),a.id+' full name');
  for(const b of placed.slice(i+1))assert.ok(Math.abs(a.x-b.x)>=(a.width+b.width)/2||Math.abs(a.y-b.y)>=(a.height+b.height)/2,a.id+' overlaps '+b.id);
 }
}
const markup=html.replace(/<script>[\s\S]*?<\/script>/g,'');
const ids=[...markup.matchAll(/(?<![-\w])id="([^"]+)"/g)].map(m=>m[1]);
assert.equal(ids.length,new Set(ids).size,'unique DOM IDs');
for(const a of markup.matchAll(/href="#([^"]+)"/g))assert.ok(ids.includes(a[1]),'missing anchor '+a[1]);
const scripts=[...html.matchAll(/<script>([\s\S]*?)<\/script>/g)];for(const s of scripts)new vm.Script(s[1]);
console.log('PASS: 100 destinations; original 34 retained; region, prefecture and destination filters; Nekoma aliases; separated full-name map labels at 320–800px; uncertainty ratings; budgets; script syntax; unique IDs'+(process.argv.includes('--photos')?'; 100 official photo assets.':'.'));
