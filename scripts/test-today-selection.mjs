import assert from "node:assert/strict";
import {selectTodayEntries} from "./today-selection.mjs";
const records=[
 ...Array.from({length:84},(_,i)=>({id:"berlin-"+i,city:"Berlin",start:"08:00",title:"Berliner Eintrag "+i})),
 ...Array.from({length:3},(_,i)=>({id:"dresden-"+i,city:"Dresden",start:"09:00",title:"Dresdner Eintrag "+i})),
 ...Array.from({length:2},(_,i)=>({id:"rostock-"+i,city:"Rostock",start:"10:00",title:"Rostocker Eintrag "+i})),
 {id:"nrw-1",city:"Köln",start:"12:00",title:"Kölner Eintrag"}
];
const chosen=selectTodayEntries(records,60);
assert.equal(chosen.length,60);
assert.equal(new Set(chosen.map(e=>e.id)).size,60,"Never fabricate or duplicate IDs");
assert.deepEqual(new Set(chosen.map(e=>e.city)),new Set(["Berlin","Dresden","Rostock","Köln"]),"Do not bury cities when Berlin overflows");
assert.ok(chosen.every(e=>records.includes(e)),"Every chosen event must be in original source records");
assert.equal(chosen.filter(e=>e.city==="Köln").length,1);
assert.equal(chosen.filter(e=>e.city==="Dresden").length,3);
assert.equal(selectTodayEntries(records.slice(0,2),60).length,2);
assert.equal(selectTodayEntries(records,1).length,1);
assert.deepEqual(selectTodayEntries([...records].reverse(),60).map(e=>e.id),chosen.map(e=>e.id),"Selection order must not depend on importer insertion order");
for(const invalid of [0,-1,1.5,NaN])assert.throws(()=>selectTodayEntries(records,invalid));
console.log("Daily source-backed city balancing: deterministic, fair, bounded, no invented events");

// Regression: the deployed static page can be one day behind; browser data
// must use the current Berlin day, not the build date or UTC.
const {berlinDay,currentPrimaryEntries}=await import("../today-live.mjs");
assert.equal(berlinDay(new Date("2026-12-27T23:10:00Z")),"2026-12-28");
assert.equal(berlinDay(new Date("2027-06-01T22:10:00Z")),"2027-06-02");
const day=berlinDay();
const entry={id:"test-1",country:"DE",date:day,city:"Berlin",start:"12:00",title:"Test listing"};
assert.equal(currentPrimaryEntries([entry,{...entry,id:"duplicate"},{...entry,id:"cancelled",title:"Other",status_code:"cancelled"},{...entry,id:"old",date:"2000-01-01"}],day).total,1);
class Element {
 constructor(tag){this.tagName=tag;this.textContent="";this.dataset={};this.children=[];this.hidden=false;}
 append(...nodes){this.children.push(...nodes);}
 replaceChildren(...nodes){this.children=nodes;}
}
for(const [lang,ok] of [["de",true],["en",true],["de",false]]){
 const date=new Element("strong"),target=new Element("div"),notice=new Element("p");
 date.dataset.day="2000-01-01";
 globalThis.document={documentElement:{lang},getElementById:id=>({todayPageDate:date,todayPageResults:target,staleNotice:notice})[id],
 createElement:tag=>new Element(tag),createTextNode:text=>text};
 globalThis.window={addEventListener(){}};
 const savedInterval=globalThis.setInterval,savedFetch=globalThis.fetch;
 globalThis.setInterval=()=>{};
 globalThis.fetch=async()=>({ok,status:ok?200:503,json:async()=>({events:[entry]})});
 await import("../today-live.mjs?test="+lang+ok);
 await new Promise(resolve=>setImmediate(resolve));
 if(ok){
  assert.equal(date.dataset.day,day);
  assert.equal(target.hidden,false);
  assert.equal(notice.hidden,true);
  assert.ok(target.children[0].textContent.endsWith("1"));
 }else{
  assert.equal(target.hidden,true,"Never show yesterday's results as current after fetch failure");
  assert.equal(notice.hidden,false);
 }
 globalThis.setInterval=savedInterval;globalThis.fetch=savedFetch;
 delete globalThis.document;delete globalThis.window;
}
console.log("Live today page: Berlin midnight, both languages, current browser render and stale-data failure regression passed");
