import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
const root=path.dirname(fileURLToPath(import.meta.url));
const data=JSON.parse(fs.readFileSync(path.join(root,'src/data.json'),'utf8'));
const geo=JSON.parse(fs.readFileSync(path.join(root,'src/geo.json'),'utf8'));
const airportData=JSON.parse(fs.readFileSync(path.join(root,'src/map-airports.json'),'utf8'));
const css=fs.readFileSync(path.join(root,'src/styles.css'),'utf8');
const app=fs.readFileSync(path.join(root,'src/app.js'),'utf8');
const map=fs.readFileSync(path.join(root,'src/map.js'),'utf8');
const leaflet=fs.readFileSync(path.join(root,'vendor/leaflet/leaflet.js'),'utf8').replace(/\/\/# sourceMappingURL=.*$/gm,'');
const leafletCss=fs.readFileSync(path.join(root,'vendor/leaflet/leaflet.css'),'utf8');
const template=fs.readFileSync(path.join(root,'src/template.html'),'utf8');
const safeJson=v=>JSON.stringify(v).replace(/</g,'\\u003c');
function htmlFor(payload){return template.replace('/* STYLES */',()=>leafletCss+'\n'+css).replace('/* DATA */',()=>`const DATA=${safeJson(payload)};const GEO=${safeJson(geo)};const AIRPORT_DATA=${safeJson(airportData)};`).replace('/* LEAFLET */',()=>leaflet).replace('/* MAP */',()=>map).replace('/* APP */',()=>app).replaceAll(/\r\n/g,'\n')}
const exportAt=process.argv.indexOf('--export');
const out=exportAt>=0?path.resolve(process.argv[exportAt+1]):null;
if(out)fs.mkdirSync(out,{recursive:true});
const html=htmlFor(data);
fs.writeFileSync(path.join(root,'index.html'),html);
if(out)fs.writeFileSync(path.join(out,'Japan-Ski-Map-2027.html'),html);
// Photos and the map runtime are embedded; live geographic tiles still need a network.
const standalone=structuredClone(data);
for(const r of standalone.resorts)if(r.photo?.local){const file=path.join(root,r.photo.local);if(fs.existsSync(file))r.photo.local='data:image/jpeg;base64,'+fs.readFileSync(file).toString('base64')}
let local=htmlFor(standalone);
const hero=standalone.resorts.find(r=>r.id==='gala')?.photo?.local;
if(hero)local=local.replace('src="assets/resorts/gala.jpg"',`src="${hero}"`);
if(out)fs.writeFileSync(path.join(out,'Japan-Ski-Map-2027-offline.html'),local);
console.log(JSON.stringify({destinations:data.resorts.length,photos:data.resorts.filter(r=>r.photo?.local).length,webBytes:Buffer.byteLength(html),offlineBytes:Buffer.byteLength(local)}));
