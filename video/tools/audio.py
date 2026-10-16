"""Compose a soft ambient music bed, place the voice-over segments on the timeline,
add sparkle chimes on logo reveals, and write the final mix (WAV, 44.1 kHz stereo).
Usage: python3 audio.py <timeline.json> <vo_dir> <out.wav>
"""
import json, sys
import numpy as np
import soundfile as sf

SR = 44100
tl = json.load(open(sys.argv[1]))
vo_dir, out = sys.argv[2], sys.argv[3]
TOTAL = tl["_total"]
N = int(TOTAL * SR) + SR
rng = np.random.default_rng(3)


def at(seg, sub):
    s = tl[seg]; txt = s["say"]; i = txt.index(sub)
    w = lambda c: 8 if c in ".!?…" else 4 if c in ",:;" else 1
    pre = sum(w(c) for c in txt[:i]); tot = sum(w(c) for c in txt)
    return s["start"] + s["dur"] * pre / tot


def hz(m):
    return 440.0 * 2 ** ((m - 69) / 12)


def lowpass(x, fc):
    a = np.exp(-2 * np.pi * fc / SR); y = np.empty_like(x); acc = 0.0
    # vectorised one-pole via lfilter-like recursion in chunks
    from scipy.signal import lfilter
    return lfilter([1 - a], [1, -a], x)


def reverb(x, secs=3.2, mix=0.35):
    n = int(secs * SR); t = np.arange(n) / SR
    ir = rng.standard_normal(n) * np.exp(-t * 3.2 / secs * 2.2)
    ir = lowpass(ir, 5000); ir /= np.sqrt(np.sum(ir ** 2))
    L = len(x) + n; F = 1 << (L - 1).bit_length()
    wet = np.fft.irfft(np.fft.rfft(x, F) * np.fft.rfft(ir, F), F)[: len(x)]
    return x * (1 - mix) + wet * mix * 1.4


t = np.arange(N) / SR
music = np.zeros(N)
bpm = 76; beat = 60 / bpm; bar = 4 * beat
# D major warm progression: Dmaj9 – Bm9 – Gmaj9 – Asus4/A
chords = [[50, 57, 62, 64, 66, 69], [47, 54, 59, 61, 62, 66], [43, 50, 55, 57, 59, 62], [45, 52, 57, 59, 62, 64]]
nbars = int(TOTAL / bar) + 2
# pad
pad = np.zeros(N)
for b in range(nbars):
    ch = chords[b % 4]; t0 = b * bar; i0 = int(t0 * SR); i1 = min(N, int((t0 + bar + 1.2) * SR))
    if i0 >= N: break
    tt = np.arange(i1 - i0) / SR
    env = np.minimum(1, tt / 1.0) * np.minimum(1, np.maximum(0, (bar + 1.2 - tt) / 1.2))
    sig = np.zeros_like(tt)
    for m in ch[1:]:
        f = hz(m)
        for det in (-0.12, 0.12):
            sig += np.sin(2 * np.pi * (f + det) * tt + rng.uniform(0, 6)) * 0.5
            sig += 0.18 * np.sin(2 * np.pi * 2 * (f + det) * tt)
    pad[i0:i1] += sig * env * 0.05
    # soft sub root
    pad[i0:i1] += np.sin(2 * np.pi * hz(ch[0] - 12) * tt) * env * 0.09
pad = lowpass(pad, 1800)
# felt-piano arpeggio (enters after the hook, eighth notes)
arp = np.zeros(N)
pattern = [0, 2, 3, 4, 5, 4, 3, 2]
for b in range(nbars):
    ch = chords[b % 4]
    for k in range(8):
        tn = b * bar + k * beat / 2
        if tn < 4.0 or tn > TOTAL - 1.5: continue
        m = ch[pattern[k]] + 12; f = hz(m); i0 = int(tn * SR); n = int(1.6 * SR)
        if i0 + n > N: n = N - i0
        tt = np.arange(n) / SR
        env = (1 - np.exp(-tt * 300)) * np.exp(-tt * 3.2)
        vel = 0.75 + 0.25 * (k % 2 == 0)
        note = (np.sin(2 * np.pi * f * tt) + 0.35 * np.sin(2 * np.pi * 2 * f * tt) * np.exp(-tt * 6) + 0.1 * np.sin(2 * np.pi * 3 * f * tt) * np.exp(-tt * 9))
        arp[i0:i0 + n] += note * env * vel * 0.045
arp = lowpass(arp, 3500)
music = reverb(pad + arp, 3.0, 0.4)
# gentle fade in / out
music *= np.minimum(1, t / 2.0) * np.clip((TOTAL - t) / 2.5, 0, 1)

# voice-over + ducking
voice = np.zeros(N); duck = np.ones(N)
from scipy.signal import resample_poly
for k, s in tl.items():
    if k.startswith("_"): continue
    a, sr = sf.read(f"{vo_dir}/{k}.wav")
    if a.ndim > 1: a = a.mean(1)
    a = resample_poly(a, SR, sr) if sr != SR else a
    i0 = int(s["start"] * SR); voice[i0:i0 + len(a)] += a[: N - i0]
    j0 = max(0, int((s["start"] - 0.25) * SR)); j1 = min(N, int((s["end"] + 0.35) * SR))
    duck[j0:j1] = 0.42
from scipy.ndimage import uniform_filter1d
duck = uniform_filter1d(duck, int(0.35 * SR))
music *= duck
# light voice processing: gentle presence + warmth via mild compression-like soft clip
vpk = np.max(np.abs(voice)); voice = voice / vpk * 0.9
voice = np.tanh(voice * 1.3) / np.tanh(1.3)


# sparkle chimes on logo reveals / "briller"
def chime(t0, gain=0.12):
    n = int(2.8 * SR); tt = np.arange(n) / SR; sig = np.zeros(n)
    for j, m in enumerate([86, 90, 93, 98, 102]):
        d = j * 0.06; idx = tt >= d; tj = tt[idx] - d
        sig[idx] += np.sin(2 * np.pi * hz(m) * tj) * np.exp(-tj * 2.4) * (1 - np.exp(-tj * 400)) / (1 + j * 0.3)
    i0 = int(t0 * SR); n = min(n, N - i0); return i0, sig[:n] * gain


fx = np.zeros(N)
for t0 in (at("s03", "Lumina") + 0.25, at("s15", "briller") + 0.2, tl["s16"]["start"] + 0.35):
    i0, c = chime(t0); fx[i0:i0 + len(c)] += c
fx = reverb(fx, 2.5, 0.5)

mix_l = voice * 1.0 + music * 0.95 + fx * 0.9
mix_r = voice * 1.0 + np.roll(music, int(0.012 * SR)) * 0.95 + np.roll(fx, int(0.008 * SR)) * 0.9
st = np.stack([mix_l, mix_r], 1)
st /= np.max(np.abs(st)) / 0.95
sf.write(out, st[: int(TOTAL * SR)], SR, subtype="PCM_24")
print("wrote", out, TOTAL)
