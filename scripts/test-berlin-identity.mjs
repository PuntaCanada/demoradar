import assert from "node:assert/strict";
import {execFileSync} from "node:child_process";
import {reconcileBerlin,berlinKey} from "./berlin-identity.mjs";
const demo={id:"berlin-1",date:"2026-12-11",start:"10:00",end:"12:00",title:"Test",postal_code:"10115",location:"Platz",route:""},h={};
const a=reconcileBerlin([],[demo],h)[0],b=reconcileBerlin([a],[{...demo,id:"berlin-9",start:"11:00"}],h)[0];
assert.equal(a.id,b.id);
assert.equal(reconcileBerlin([],[{...demo,start:"11:00"}],h)[0].id,a.id);
const two=reconcileBerlin([b],[demo,{...demo,start:"11:00"}],h);
assert.notEqual(two[0].id,two[1].id);assert.equal(two[1].id,b.id);
assert.equal(reconcileBerlin([],[demo,demo],{}).length,1);
const amb=reconcileBerlin([],[demo,{...demo,start:"12:00"}],{});
assert.notEqual(reconcileBerlin(amb,[{...demo,start:"09:00"},{...demo,start:"12:00"}],{})[0].id,amb[0].id);
assert.throws(()=>reconcileBerlin([a,a],[demo],{}));
assert.throws(()=>reconcileBerlin([],[demo],{"bad-id":["bad"]}));
if(process.argv.includes("--historical")){
 const load=ref=>JSON.parse(execFileSync("git",["show",ref+":data/events.json"],{maxBuffer:10*1024*1024})).events.filter(e=>e.id.startsWith("berlin-"));
 const history={},p=reconcileBerlin([],load("fbbcbad093deaeb3519147b5d1af28f0afac1459"),history),raw=load("37df879df636bdda088c8e72f4716ac04d9b3cce"),n=reconcileBerlin(p,raw,history);
 const old=new Map(p.map(e=>[e.id,e])),same=n.filter(e=>old.has(e.id)),edits=same.filter(e=>berlinKey(e)!==berlinKey(old.get(e.id)));
 assert.equal(p.length,1097);assert.equal(n.length,1161);assert.equal(same.length,1093);assert.equal(edits.length,1);assert.equal(n.length-same.length,68);assert.equal(p.length-same.length,4);
 assert.equal(new Set(n.map(e=>e.id)).size,n.length);
 assert.deepEqual(reconcileBerlin(n,raw,JSON.parse(JSON.stringify(history))),n);
 assert.deepEqual(reconcileBerlin(p,[...raw].reverse(),{}).map(e=>e.id).sort(),n.map(e=>e.id).sort());
 console.log("Historical Berlin snapshots: 1093 retained, 68 added, 4 removed, one observed edit");
}
console.log("Berlin stable identity tests passed");
