import sys, json, soundfile as sf, numpy as np
from kokoro_onnx import Kokoro
S=sys.argv[1]
k=Kokoro(S+"/tts/kokoro.onnx", S+"/tts/voices.bin")
segs=json.load(open(S+"/vo/script.json"))
out=[]
for s in segs:
    a,sr=k.create(s["say"], voice="ff_siwis", speed=0.93, lang="fr-fr")
    # trim silence
    thr=0.01*np.abs(a).max(); idx=np.where(np.abs(a)>thr)[0]
    a=a[max(0,idx[0]-200):idx[-1]+2000]
    sf.write(f"{S}/vo/{s['id']}.wav", a, sr)
    out.append({"id":s["id"],"dur":round(len(a)/sr,3)})
    print(s["id"], round(len(a)/sr,2))
json.dump(out, open(S+"/vo/durations.json","w"), indent=1)
print("total", sum(o["dur"] for o in out), "sr", sr)
