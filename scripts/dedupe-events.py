#!/usr/bin/env python3
"""Conservative cross-source deduplication; never merge events solely on topic or city."""
import json,re,unicodedata
from pathlib import Path
FILE=Path("data/events.json")
def norm(s):
 s=unicodedata.normalize("NFKD",str(s or "").casefold())
 s="".join(c for c in s if not unicodedata.combining(c))
 return re.sub(r"[^a-z0-9]+"," ",s).strip()
def dedupe(events):
 seen={}; removed=[]
 def stable(e):return bool(re.fullmatch(r"berlin-v2-[0-9a-f]{32}",str(e.get("id",""))))
 def compatible(a,b):
  if stable(a) and stable(b) and a["id"]!=b["id"]:return False
  for field in ("location","route","end"):
   x,y=norm(a.get(field)),norm(b.get(field))
   if x and y and x!=y:return False
  return True
 for e in events:
  key=(norm(e.get("city")),e.get("date"),norm(e.get("title")),e.get("start",""))
  if not all(key[:3]):continue
  bucket=seen.setdefault(key,[])
  matches=[original for original in bucket if compatible(original,e)]
  if len(matches)!=1:
   bucket.append(e);continue
  original=matches[0]
  # Retain the persistent official Berlin ID if a second source duplicates it.
  priority=lambda x:(int(stable(x)),int("behörd" in x.get("source_status","").lower()),int(bool(x.get("location"))),int(bool(x.get("organizer"))),int(bool(x.get("route"))))
  winner,loser=(e,original) if priority(e)>priority(original) else (original,e)
  origins=list(dict.fromkeys([winner.get("source_url",""),loser.get("source_url","")]+winner.get("additional_sources",[])+loser.get("additional_sources",[])))
  winner["additional_sources"]=[u for u in origins if u and u!=winner.get("source_url")]
  if winner is e:bucket[bucket.index(original)]=e
  removed.append(loser["id"])
 return [e for e in events if e["id"] not in removed],removed

def main():
 d=json.loads(FILE.read_text(encoding="utf-8"));before=len(d["events"])
 new,removed=dedupe(d["events"])
 new.sort(key=lambda e:(e["date"],e.get("start",""),e["id"]))
 if new!=d["events"]:
  d["events"]=new;d["count"]=len(new)
  FILE.write_text(json.dumps(d,ensure_ascii=False,indent=2)+"\n",encoding="utf-8")
 print("Deduplication:",before,"=>",len(new),"removed",len(removed))
if __name__=="__main__":main()
