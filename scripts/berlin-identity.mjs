// Stable Berlin event identity. The source's numeric IDs are never identity evidence.
// A 128-bit deterministic fingerprint (not a security primitive) is collision-checked
// against the persisted registry. Exact fingerprints take precedence; changed rows
// require unique same-day/title anchors, one changed field and matching venue/route.
export function berlinIdentity(e){return ["date","start","end","title","postal_code","location","route"].map(k=>String(e[k]??"").normalize("NFC").trim().replace(/\s+/g," "))}

export function berlinKey(e){return JSON.stringify(berlinIdentity(e))}

export function stableBerlinId(e,salt=0){let h=0x6c62272e07bb014262b821756295c58dn;for(const c of berlinKey(e)+(salt?"\0"+salt:"")){h=BigInt.asUintN(128,(h^BigInt(c.codePointAt(0)))*0x1000000000000000000013bn)}return "berlin-v2-"+h.toString(16).padStart(32,"0")}

export function reconcileBerlin(previous,incoming,history={}){
 const old=new Map(),next=new Map(),used=new Set(),result=new Map(),reserved=new Set(),aliases=new Map(),registry=new Map();
 function remember(id,k){if(!registry.has(id))registry.set(id,new Set());registry.get(id).add(k);if(!aliases.has(k))aliases.set(k,new Set());aliases.get(k).add(id)}
 for(const [id,keys] of Object.entries(history)){if(!/^berlin-v2-[0-9a-f]{32}$/.test(id)||!Array.isArray(keys)||!keys.length||keys.some(k=>typeof k!=="string"))throw Error("Invalid Berlin identity registry");for(const k of keys)remember(id,k)}
 for(const e of previous){const k=berlinKey(e);if(old.has(k))throw Error("Duplicate previous Berlin identity");const id=/^berlin-v2-[0-9a-f]{32}$/.test(e.id)?e.id:stableBerlinId(e);if(reserved.has(id)||(registry.has(id)&&!registry.get(id).has(k)))throw Error("Conflicting previous Berlin stable ID");reserved.add(id);old.set(k,{...e,id});remember(id,k)}
 for(const e of incoming){const k=berlinKey(e);if(!next.has(k))next.set(k,e)}
 const assign=(k,id)=>{if(used.has(id))throw Error("Duplicate resulting Berlin stable ID");used.add(id);result.set(k,{...next.get(k),id})};
 for(const [k,e] of next)if(old.has(k))assign(k,old.get(k).id);
 const anchor=e=>JSON.stringify([berlinIdentity(e)[0],berlinIdentity(e)[3]]);
 const index=values=>{const m=new Map();for(const [k,e] of values){const a=anchor(e);if(!m.has(a))m.set(a,[]);m.get(a).push(k)}return m};
 const oi=index(old),ni=index(next);
 for(const [k,e] of next){if(result.has(k))continue;const a=anchor(e),os=oi.get(a),ns=ni.get(a);if(os?.length!==1||ns?.length!==1||result.has(os[0]))continue;const prior=old.get(os[0]),p=berlinIdentity(prior),q=berlinIdentity(e);if(used.has(prior.id))continue;const known=aliases.get(k);if(known&&(!known.has(prior.id)||known.size!==1))continue;const diff=p.filter((v,i)=>v!==q[i]).length;const strong=(p[5]&&p[5]===q[5])||(p[6]&&p[6]===q[6]);if(diff===1&&strong)assign(k,prior.id)}
 // Only an unambiguous exact historical fingerprint may reclaim a retired ID.
 const claims=new Map();
 for(const k of next.keys()){if(result.has(k))continue;const known=aliases.get(k);if(known?.size!==1)continue;const id=[...known][0];if(reserved.has(id)||used.has(id))continue;if(!claims.has(id))claims.set(id,[]);claims.get(id).push(k)}
 for(const [id,keys] of claims)if(keys.length===1)assign(keys[0],id);
 for(const k of [...next.keys()].sort()){if(result.has(k))continue;let salt=0,id=stableBerlinId(next.get(k));while(registry.has(id)||reserved.has(id)||used.has(id)){if(++salt>10000)throw Error("Berlin identity allocation exhausted");id=stableBerlinId(next.get(k),salt)}assign(k,id)}
 for(const [k,e] of result)remember(e.id,k);
 for(const [id,keys] of [...registry].sort(([a],[b])=>a.localeCompare(b)))history[id]=[...keys].sort();
 return [...next.keys()].map(k=>result.get(k))
}
