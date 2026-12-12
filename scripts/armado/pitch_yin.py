# Tono por YIN (más fiable que pitch.py): py -I pitch_yin.py a.wav b.wav  (wav mono 16 kHz). Mediana + histograma 70-320 Hz en tramos de 30 Hz.
import sys, wave, numpy as np
def yin(path, fmin=70, fmax=320):
    w=wave.open(path); sr=w.getframerate(); x=np.frombuffer(w.readframes(w.getnframes()),dtype=np.int16).astype(float)/32768
    n=int(0.04*sr); hop=int(0.01*sr); tmax=int(sr/fmin); tmin=int(sr/fmax); out=[]
    for i in range(0,len(x)-n-tmax,hop):
        f=x[i:i+n]
        if np.sqrt(np.mean(f**2))<0.03: continue
        d=np.array([np.sum((x[i:i+n]-x[i+t:i+t+n])**2) for t in range(tmax+1)])
        c=np.cumsum(d[1:]); dp=np.ones_like(d); dp[1:]=d[1:]*np.arange(1,tmax+1)/np.maximum(c,1e-12)
        cand=np.where(dp[tmin:]<0.15)[0]
        if len(cand)==0: continue
        t=tmin+cand[0]
        while t+1<=tmax and dp[t+1]<dp[t]: t+=1
        out.append(sr/t)
    o=np.array(out); h=np.histogram(o,bins=[70,100,130,160,190,220,250,280,320])[0]
    return np.median(o),len(o),h
for p in sys.argv[1:]:
    m,c,h=yin(p); print(p.split('/')[-1], f"YIN mediana {m:.0f} Hz n={c} hist70-320/30Hz {list(h)}")
