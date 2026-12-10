import {mkdir,readFile,writeFile} from "node:fs/promises";
import {reconcileBerlin} from "./berlin-identity.mjs";
const IDENTITIES="data/berlin-identities.json";
const SOURCE="https://www.berlin.de/polizei/service/versammlungsbehoerde/versammlungen-aufzuege/index.php/index/all.json?q=";
const target="data/events.json";
const STATUS="data/berlin-source.json";
async function report(status,count,error=""){
 const value={source_url:SOURCE,status,checked_on:new Date().toISOString().slice(0,10),count,
  scope:"Official Berlin state assembly JSON; not a federal protest feed"};
 if(error)value.error=String(error).slice(0,150);
 let old={};try{old=JSON.parse(await readFile(STATUS,"utf8"))}catch{}
 if(JSON.stringify(old)!==JSON.stringify(value))await writeFile(STATUS,JSON.stringify(value,null,2)+"\n");
}
const controller=new AbortController();const timer=setTimeout(()=>controller.abort(),25000);
let response;try{response=await fetch(SOURCE,{signal:controller.signal,headers:{"User-Agent":"DemoRadar/0.1 (public source attribution; research project)","Accept":"application/json"}})}catch(error){await report("unavailable",null,error);let saved;try{saved=JSON.parse(await readFile(target,"utf8"))}catch{}if(Array.isArray(saved?.events)&&saved.events.length>0){console.warn("Berlin source temporarily unreachable; preserving",saved.events.length,"stored events:",String(error));process.exit(0)}throw error}finally{clearTimeout(timer)}
if(!response.ok){await report("unavailable",null,"HTTP "+response.status);let saved;try{saved=JSON.parse(await readFile(target,"utf8"))}catch{}
 if(Array.isArray(saved?.events)&&saved.events.length){console.warn("Berlin source HTTP",response.status,"; preserving verified events");process.exit(0)}
 throw Error("Source HTTP "+response.status)}
let payload;
try{payload=await response.json()}catch(error){
 await report("unavailable",null,"Invalid JSON: "+error);let saved;try{saved=JSON.parse(await readFile(target,"utf8"))}catch{}
 if(Array.isArray(saved?.events)&&saved.events.length){console.warn("Berlin returned invalid JSON; preserving verified events");process.exit(0)}
 throw error
}
if(!Array.isArray(payload.index)||payload.index.length===0||payload.index.length>10000){
 await report("unavailable",null,"Unexpected or empty index");let saved;try{saved=JSON.parse(await readFile(target,"utf8"))}catch{}
 if(Array.isArray(saved?.events)&&saved.events.length){console.warn("Berlin returned invalid index; preserving verified events");process.exit(0)}
 throw Error("Unexpected index / refusing empty overwrite")
}
const parseDate=s=>{const m=/^(\d{2})\.(\d{2})\.(\d{4})$/.exec(String(s||""));if(!m)return null;const iso=m[3]+"-"+m[2]+"-"+m[1];const parsed=new Date(iso+"T12:00:00Z");return Number.isFinite(parsed.getTime())&&parsed.toISOString().slice(0,10)===iso?iso:null};
const usable=payload.index.filter(item=>item&&typeof item==="object"&&item.id!==null&&item.id!==undefined&&String(item.id).trim()&&parseDate(item.datum)&&String(item.thema||"").trim());
if(usable.length===0||usable.length<payload.index.length*0.9){
 await report("unavailable",null,"Unexpected event field format: "+usable.length+"/"+payload.index.length+" valid rows");
 let old;try{old=JSON.parse(await readFile(target,"utf8"))}catch{}
 if(Array.isArray(old?.events)&&old.events.length){console.warn("Berlin format drift: preserving last verified events");process.exit(0)}
 throw Error("Berlin official JSON schema drift without usable existing events");
}
const incoming=usable.map(item=>({id:"",country:"DE",state:"Berlin",city:"Berlin",date:parseDate(item.datum),start:String(item.von||""),end:String(item.bis||""),title:String(item.thema||"").replace(/\s+/g," ").trim(),postal_code:String(item.plz||""),location:String(item.strasse_nr||"").replace(/\s+/g," ").trim(),route:String(item.aufzugsstrecke||"").replace(/\s+/g," ").trim(),source:"Polizei Berlin – Versammlungsbehörde",source_url:SOURCE,source_status:"behördlich angezeigt"})).filter(e=>e.date&&e.title);
if(incoming.length===0)throw Error("No valid dated items");
let old;try{old=JSON.parse(await readFile(target,"utf8"))}catch(error){if(error.code!=="ENOENT")throw error}
let registry={version:1,identities:{}};
let events;
try{
 try{registry=JSON.parse(await readFile(IDENTITIES,"utf8"))}catch(error){if(error.code!=="ENOENT")throw error}
 if(registry.version!==1||!registry.identities||typeof registry.identities!=="object"||Array.isArray(registry.identities))throw Error("Invalid Berlin identity registry");
 const previous=(old?.events||[]).filter(e=>String(e.id||"").startsWith("berlin-"));
 if(previous.some(e=>String(e.id).startsWith("berlin-v2-")&&!Object.hasOwn(registry.identities,e.id)))throw Error("Missing stable Berlin identity history");
 const prior=JSON.stringify(registry);
 events=reconcileBerlin(previous,incoming,registry.identities);
 if(prior!==JSON.stringify(registry)){await mkdir("data",{recursive:true});await writeFile(IDENTITIES,JSON.stringify(registry)+"\n")}
}catch(error){
 await report("unavailable",null,"Berlin identity reconciliation: "+error);
 if(Array.isArray(old?.events)&&old.events.length){console.warn("Berlin identity error; preserving verified events:",String(error));process.exit(0)}
 throw error
}
await report("ok",events.length);
events.sort((a,b)=>a.date.localeCompare(b.date)||a.start.localeCompare(b.start)||a.id.localeCompare(b.id));
const previousOther=(old?.events||[]).filter(e=>e.country==="DE"&&!String(e.id||"").startsWith("berlin-"));
const combined=[...events,...previousOther].sort((a,b)=>a.date.localeCompare(b.date)||a.start.localeCompare(b.start)||a.id.localeCompare(b.id));
const snapshot={source_url:SOURCE,source_name:"Polizei Berlin – Versammlungsbehörde",license_note:"Lizenzbedingungen der Originalquelle prüfen; keine CC-Freigabe behaupten",updated_at:new Date().toISOString(),count:combined.length,events:combined};
if(old&&JSON.stringify(old.events)===JSON.stringify(combined)){console.log("No changes");process.exit(0)}
await mkdir("data",{recursive:true});await writeFile(target,JSON.stringify(snapshot,null,2)+"\n");
console.log("Saved "+events.length+" event records");
