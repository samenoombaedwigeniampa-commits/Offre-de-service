import json,sys
S=sys.argv[1]
d={o["id"]:o["dur"] for o in json.load(open(S+"/vo/durations.json"))}
script={o["id"]:o["say"] for o in json.load(open(S+"/vo/script.json"))}
# gap AFTER each segment
gap={"s01":0.5,"s02":0.9,"s03":2.0,"s04":0.7,"s05":0.9,"s06":0.8,"s07":0.9,"s08":0.5,"s09":0.9,"s10":0.9,"s11":0.9,"s12":0.8,"s13":0.8,"s14":2.6,"s15":0.9,"s16":3.0}
t=0.8; tl={}
for k in sorted(d):
    tl[k]={"start":round(t,3),"dur":d[k],"end":round(t+d[k],3),"say":script[k]}
    t+=d[k]+gap[k]
tl["_total"]=round(t,3)
json.dump(tl,open(S+"/build/timeline.json","w"),indent=1,ensure_ascii=False)
for k,v in tl.items(): print(k, v if k=="_total" else (v["start"],v["end"]))
