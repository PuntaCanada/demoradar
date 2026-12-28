import {selectTodayEntries} from "./scripts/today-selection.mjs";

export const berlinDay=(now=new Date())=>new Intl.DateTimeFormat("sv-SE",{
 timeZone:"Europe/Berlin",year:"numeric",month:"2-digit",day:"2-digit"
}).format(now);

export function currentPrimaryEntries(events,day){
 if(!Array.isArray(events))throw new Error("Invalid primary event data");
 const norm=v=>String(v||"").normalize("NFKC").toLocaleLowerCase("de").replace(/\s+/g," ").trim();
 const unique=new Map();
 for(const e of events){
  if(!e||e.country!=="DE"||e.date!==day||typeof e.id!=="string"||!e.id||
     typeof e.title!=="string"||!e.title.trim()||typeof e.city!=="string"||!e.city.trim()||
     ["cancelled","canceled","withdrawn","stopped","abgesagt","zurückgezogen"].includes(norm(e.status_code))||
     /abgesagt|zurückgezogen|zurueckgezogen|abgebrochen|cancelled/i.test(String(e.event_status||"")))continue;
  const key=/^berlin-v2-[0-9a-f]{32}$/.test(e.id)?e.id:[e.date,e.city,e.start||"",e.title].map(norm).join("|");
  if(!unique.has(key))unique.set(key,e);
 }
 return {items:selectTodayEntries([...unique.values()],60),total:unique.size};
}

function node(tag,text,className){
 const el=document.createElement(tag);
 if(text!==undefined)el.textContent=text;
 if(className)el.className=className;
 return el;
}
function renderToday(data,day,en){
 const {items,total}=currentPrimaryEntries(data.events,day);
 const target=document.getElementById("todayPageResults");
 const date=document.getElementById("todayPageDate");
 const children=[
  node("h2",(en?"Reported entries: ":"Gemeldete Einträge: ")+items.length),
  node("p",(en?"Cities represented in these source records: ":"Städte mit Einträgen in diesen Quellen: ")+new Set(items.map(e=>e.city)).size)
 ];
 if(total>items.length)children.push(node("p",en?"Showing 60 of "+total+" distinct source records. See the interactive calendar for all listings.":"60 von "+total+" verschiedenen Quelleneinträgen. Alle Meldungen stehen im interaktiven Kalender.","notice"));
 if(items.length){
  const list=node("ul");
  for(const e of items){
   const item=node("li",undefined,"item"), link=node("a",e.title,"event");
   link.href=(en?"/en/":"/")+"?event="+encodeURIComponent(e.id)+"#eventDetail";
   const start=String(e.start||"");
   const time=start==="00:00"&&e.end==="23:59"?(en?"All-day data entry; actual start unconfirmed":"Ganztägiger Zeiteintrag; tatsächlicher Beginn unbestätigt"):
    /^(?:[01]\d|2[0-3]):[0-5]\d$/.test(start)?(en?"at "+start:"um "+start+" Uhr"):(en?"Time unconfirmed":"Uhrzeit nicht bestätigt");
   const evidence=node("p",en?"Source listing: ":"Quelleneintrag: ","evidence");
   const publisher=e.source||(en?"Unspecified":"Nicht angegeben");
   const url=globalThis.publicSourceUrl?.(e.source_url);
   if(url){const a=node("a",publisher);a.href=url;a.target="_blank";a.rel="noopener noreferrer";evidence.append(a);}
   else evidence.append(document.createTextNode(publisher));
   item.append(link,node("p",e.city+" · "+time),evidence);list.append(item);
  }
  children.push(list);
 }else children.push(node("p",en?"No confirmed source listing for today is available here. This does not mean no demonstrations are taking place.":"Für heute liegt hier kein passender Quelleneintrag vor. Das bedeutet nicht, dass keine Demonstrationen stattfinden."));
 target.replaceChildren(...children);
 date.textContent=(en?"Date (Europe/Berlin): ":"Datum (Europe/Berlin): ")+day;
 date.dataset.day=day;
 target.hidden=false;
 document.getElementById("staleNotice").hidden=true;
}

if(typeof document!=="undefined"){
 const en=document.documentElement.lang==="en";
 const target=document.getElementById("todayPageResults"),date=document.getElementById("todayPageDate"),notice=document.getElementById("staleNotice");
 let busy=false,loadedDay="";
 async function refresh(){
  if(busy)return;
  const day=berlinDay();
  if(date.dataset.day!==day){
   target.hidden=true;notice.hidden=false;
   notice.textContent=en?"Loading current listings for the Berlin calendar day…":"Aktuelle Meldungen für den Berliner Kalendertag werden geladen …";
  }
  busy=true;
  try{
   const r=await fetch("/data/events.json",{cache:"no-store"});
   if(!r.ok)throw Error("HTTP "+r.status);
   const data=await r.json();
   if(day!==berlinDay())return;
   renderToday(data,day,en);loadedDay=day;
  }catch{
   notice.hidden=false;
   notice.textContent=date.dataset.day===day?(en?"Current data could not be refreshed. Showing the saved listing for today.":"Aktualisierung fehlgeschlagen. Die gespeicherte Übersicht für heute wird angezeigt."):(en?"Current data could not be loaded. Open the interactive calendar or retry later.":"Aktuelle Daten konnten nicht geladen werden. Bitte den interaktiven Kalender öffnen oder später erneut versuchen.");
  }finally{busy=false;}
 }
 refresh();
 setInterval(()=>{if(loadedDay!==berlinDay())refresh();},60000);
 window.addEventListener("pageshow",e=>{if(e.persisted)refresh();});
}
