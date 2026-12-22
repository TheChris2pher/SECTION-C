# MAHANAGAR original soundtrack: a small offline synthesizer.
# Everything here is synthesized from scratch (no samples, no third-party recordings),
# so the music is an original work of this project and free of copyright claims.
import numpy as np
from scipy import signal

SR = 44100
rng = np.random.default_rng(7)

NOTE = {'C': 0, 'D': 2, 'E': 4, 'F': 5, 'G': 7, 'A': 9, 'B': 11}
def midi(n):
    if isinstance(n, (int, float)): return n
    p = NOTE[n[0]]; i = 1
    while i < len(n) and n[i] in '#b': p += 1 if n[i] == '#' else -1; i += 1
    return p + 12 * (int(n[i:]) + 1)
def hz(n): return 440.0 * 2 ** ((midi(n) - 69) / 12)

def tvec(d): return np.arange(int(d * SR)) / SR

def env_adsr(n, a, d, s, r, total=None):
    """n samples; a,d,r seconds; s sustain level. release occupies the end of the note."""
    e = np.full(n, s, dtype=np.float64)
    A, D, R = int(a * SR), int(d * SR), int(r * SR)
    A = min(A, n); e[:A] = np.linspace(0, 1, A, endpoint=False) if A else e[:A]
    D2 = min(D, max(0, n - A));
    if D2: e[A:A + D2] = np.linspace(1, s, D2, endpoint=False)
    R = min(R, n)
    if R: e[n - R:] *= np.linspace(1, 0, R) ** 1.5
    return e

def lp(x, f, order=2):
    f = min(f, SR * 0.45); b, a = signal.butter(order, f / (SR / 2), 'low'); return signal.lfilter(b, a, x)
def hp(x, f, order=2):
    b, a = signal.butter(order, f / (SR / 2), 'high'); return signal.lfilter(b, a, x)
def bp(x, f1, f2, order=2):
    f2 = min(f2, SR * 0.45); b, a = signal.butter(order, [f1 / (SR / 2), f2 / (SR / 2)], 'band'); return signal.lfilter(b, a, x)
def peak(x, f, q=4, g=1.0):
    w = f / (SR / 2); b, a = signal.iirpeak(min(w, 0.95), q); return x + g * signal.lfilter(b, a, x)

def freq_curve(n, f, glide_from=None, glide_t=0.08, vib_rate=5.5, vib_depth=0.006, vib_delay=0.25, drift=0.0):
    t = np.arange(n) / SR
    fc = np.full(n, f, dtype=np.float64)
    if glide_from:
        g = np.clip(t / glide_t, 0, 1); g = g * g * (3 - 2 * g)
        fc = glide_from * (f / glide_from) ** g
    vd = vib_depth * np.clip((t - vib_delay) / 0.3, 0, 1)
    fc = fc * (1 + vd * np.sin(2 * np.pi * vib_rate * t + rng.uniform(0, 6.28)))
    if drift: fc *= 1 + drift * np.sin(2 * np.pi * 0.7 * t)
    return fc

def phase_of(fc): return 2 * np.pi * np.cumsum(fc) / SR

# ------------------------------------------------------------------ instruments
def bansuri(f, dur, vel=1.0, glide_from=None, breath=1.0):
    """Bamboo flute: soft sine-rich tone, delayed vibrato, breath noise, meend (glides)."""
    n = int((dur + 0.18) * SR)
    fc = freq_curve(n, f, glide_from, 0.09, 5.2, 0.007, 0.3)
    ph = phase_of(fc)
    x = np.sin(ph) + 0.22 * np.sin(2 * ph + 0.3) + 0.07 * np.sin(3 * ph) + 0.025 * np.sin(4 * ph)
    e = env_adsr(n, 0.07, 0.15, 0.85, 0.16)
    swell = 1 + 0.08 * np.sin(np.pi * np.clip(np.arange(n) / n, 0, 1))
    nz = bp(rng.standard_normal(n), f * 1.2, min(f * 4, 12000)) * (0.10 + 0.25 * np.exp(-np.arange(n) / (0.06 * SR)))
    out = (x * e * swell + nz * breath * e * 0.9) * vel * 0.8
    return lp(out, 7000)

def _additive_saw(ph, fmax_curve_f, f, nmax=40, roll=1.0):
    x = np.zeros_like(ph)
    for k in range(1, nmax + 1):
        if k * f > 9000: break
        amp = (1.0 / k ** roll) * (1 if k * f < 6000 else (9000 - k * f) / 3000)
        x += amp * np.sin(k * ph)
    return x

def sarangi(f, dur, vel=1.0, glide_from=None, vib=0.011):
    """Bowed fiddle: band-limited saw through body resonances, wide vibrato, bow noise."""
    n = int((dur + 0.2) * SR)
    fc = freq_curve(n, f, glide_from, 0.14, 6.0, vib, 0.18)
    ph = phase_of(fc)
    x = _additive_saw(ph, None, f, 45, 1.05)
    x = peak(x, 480, 3, 1.4); x = peak(x, 1150, 3, 1.0); x = peak(x, 2600, 4, 0.8)
    x = hp(x, 180)
    e = env_adsr(n, 0.13, 0.2, 0.9, 0.2)
    bow = bp(rng.standard_normal(n), 2000, 7000) * 0.05
    out = (x * 0.5 + bow * 1.4) * e * vel
    return lp(out, 6500)

def strings(f, dur, vel=1.0, att=0.6):
    """Ensemble strings: 3 detuned bowed voices, slow attack."""
    n = int((dur + 0.6) * SR); out = np.zeros(n)
    for det in (-0.004, 0.0, 0.0045):
        fc = freq_curve(n, f * (1 + det), None, 0, 5.0 + rng.uniform(-.5, .5), 0.004, 0.1)
        out += _additive_saw(phase_of(fc), None, f, 30, 1.2)
    out = peak(lp(out, 4000), 900, 2, 0.6)
    return out * env_adsr(n, att, 0.3, 0.9, 0.6) * vel * 0.11

def ks_pluck(f, dur, vel=1.0, bright=0.6, damp=0.996, buzz=0.0):
    """Karplus-Strong string (guitar / mandolin / tanpura). Exact pitch by resampling."""
    n_out = int((dur + 0.05) * SR)
    N = max(2, int(SR / f)); f_ks = SR / (N + 0.5)  # averaging filter adds half a sample of delay
    n = int(n_out * f / f_ks) + 4
    exc = rng.standard_normal(N); exc = lp(exc, 1500 + bright * 9000, 1)
    x = np.zeros(n); x[:N] = exc
    a = np.zeros(N + 2); a[0] = 1; a[N] = -damp / 2; a[N + 1] = -damp / 2
    y = signal.lfilter([1.0], a, x)
    # resample to correct pitch
    pos = np.arange(n_out) * (f / f_ks)
    y = np.interp(pos, np.arange(n), y)
    if buzz: y = np.tanh(y * (1 + buzz * 3)) * (1 - buzz * 0.3) + 0.0
    e = np.ones(n_out); R = int(0.04 * SR); e[-R:] = np.linspace(1, 0, R)
    return y * e * vel * 2.4

def tanpura(f, dur, vel=1.0):
    x = ks_pluck(f, dur, vel, bright=0.85, damp=0.9993, buzz=0.5) * 0.25
    return x + 0.4 * peak(x, f * 8, 6, 1.0) * 0  # jawari via buzz

def harmonium(freqs, dur, vel=1.0):
    """Reed organ: pulse-wave reeds, bellows tremolo."""
    n = int((dur + 0.15) * SR); t = np.arange(n) / SR; out = np.zeros(n)
    for f in freqs:
        for det in (0, 0.003):
            ph = 2 * np.pi * f * (1 + det) * t + rng.uniform(0, 6.28)
            out += signal.square(ph, 0.32) * 0.5 + np.sin(ph) * 0.3
    out = lp(out, 2600); out = peak(out, 1400, 2, 0.5)
    trem = 1 + 0.06 * np.sin(2 * np.pi * 4.5 * t)
    return out * env_adsr(n, 0.06, 0.1, 0.85, 0.15) * trem * vel * 0.12

def epiano(f, dur, vel=1.0):
    """Rhodes-like FM electric piano with tine bell."""
    n = int((dur + 0.8) * SR); t = np.arange(n) / SR
    I = (1.2 + 1.3 * vel) * np.exp(-t / 0.35) + 0.15
    x = np.sin(2 * np.pi * f * t + I * np.sin(2 * np.pi * f * t))
    bell = 0.12 * vel * np.sin(2 * np.pi * f * 14.0 * t) * np.exp(-t / 0.05)
    e = np.exp(-t / (1.6 + 200 / f)) ; R = int(0.12 * SR)
    rel = np.ones(n); off = int(dur * SR);
    if off < n: rel[off:] = np.exp(-np.arange(n - off) / (0.12 * SR))
    return (x + bell) * e * rel * vel * 1.0

def bass(f, dur, vel=1.0, bright=500, pluck=True):
    n = int((dur + 0.08) * SR); t = np.arange(n) / SR
    ph = 2 * np.pi * f * t
    x = np.sin(ph) + 0.5 * lp(signal.sawtooth(ph), bright)
    e = env_adsr(n, 0.005, 0.25 if pluck else 0.05, 0.6 if pluck else 0.95, 0.06)
    return x * e * vel * 0.55

def sub808(f, dur, vel=1.0):
    n = int((dur + 0.1) * SR); t = np.arange(n) / SR
    fc = f * (1 + 1.5 * np.exp(-t / 0.02)); x = np.sin(phase_of(fc))
    return np.tanh(x * 1.6) * env_adsr(n, 0.003, 0.4, 0.7, 0.08) * vel * 0.6

def pad(freqs, dur, vel=1.0, cut=1800, att=1.0):
    n = int((dur + 1.2) * SR); t = np.arange(n) / SR; L = np.zeros(n); R = np.zeros(n)
    for f in freqs:
        for i, det in enumerate((-0.006, -0.002, 0.002, 0.006)):
            w = signal.sawtooth(2 * np.pi * f * (1 + det) * t + rng.uniform(0, 6.28))
            (L if i % 2 == 0 else R)[:] += w
    L = lp(L, cut); R = lp(R, cut)
    e = env_adsr(n, att, 0.5, 0.9, 1.2) * vel * 0.08
    return np.stack([L * e, R * e])

def supersaw(freqs, dur, vel=1.0, cut=5000, att=0.005, rel=0.15):
    n = int((dur + rel) * SR); t = np.arange(n) / SR; L = np.zeros(n); R = np.zeros(n)
    for f in freqs:
        for i, det in enumerate((-0.012, -0.007, -0.003, 0, 0.003, 0.007, 0.012)):
            w = signal.sawtooth(2 * np.pi * f * (1 + det) * t + rng.uniform(0, 6.28))
            if i == 3: L += w * 0.7; R += w * 0.7
            elif i % 2: L += w
            else: R += w
    fenv = cut * (0.4 + 0.6 * np.exp(-t / 0.25))
    L = lp(L, cut); R = lp(R, cut)
    e = env_adsr(n, att, 0.2, 0.75, rel) * vel * 0.16
    return np.stack([L * e, R * e])

def pluck_lead(f, dur, vel=1.0):
    n = int((dur + 0.3) * SR); t = np.arange(n) / SR
    x = signal.sawtooth(2 * np.pi * f * t) + 0.5 * signal.sawtooth(2 * np.pi * f * 1.005 * t)
    # moving low-pass: do in two bands mixed by envelope
    br = lp(x, 6000); dk = lp(x, 900); k = np.exp(-t / 0.12)
    y = br * k + dk * (1 - k)
    return y * np.exp(-t / 0.45) * env_adsr(n, 0.002, 0.0, 1.0, 0.05) * vel * 1.2

# ---- percussion
def madal(kind, vel=1.0):
    """Nepali madal: 'dhin' (bass head), 'ta' (treble open), 'na' (treble rim), 'ge' (bass slap), 'tit' (muted)."""
    if kind == 'dhin':
        n = int(0.6 * SR); t = np.arange(n) / SR
        fc = 72 * (1 + 0.65 * np.exp(-t / 0.045)); x = np.sin(phase_of(fc)) + 0.25 * np.sin(2.02 * phase_of(fc))
        x *= np.exp(-t / 0.22)
        x += lp(rng.standard_normal(n), 900) * np.exp(-t / 0.012) * 0.5
        return x * vel * 0.9
    if kind == 'ge':
        n = int(0.3 * SR); t = np.arange(n) / SR
        fc = 95 * (1 + 0.4 * np.exp(-t / 0.03)); x = np.sin(phase_of(fc)) * np.exp(-t / 0.08)
        x += lp(rng.standard_normal(n), 1500) * np.exp(-t / 0.01) * 0.6
        return x * vel * 0.7
    if kind in ('ta', 'na'):
        n = int(0.45 * SR); t = np.arange(n) / SR
        f0 = 340 if kind == 'ta' else 520
        modes = [(1, 1, .22), (1.59, .5, .14), (2.14, .35, .1), (2.3, .3, .09), (2.65, .2, .07)] if kind == 'ta' else [(1, 1, .3), (2.0, .4, .18), (3.01, .25, .1), (4.1, .12, .06)]
        x = sum(a * np.sin(2 * np.pi * f0 * m * t * (1 + 0.02 * np.exp(-t / 0.02))) * np.exp(-t / d) for m, a, d in modes)
        x += bp(rng.standard_normal(n), 1800, 6000) * np.exp(-t / 0.008) * 0.8
        return x * vel * 0.38
    if kind == 'tit':
        n = int(0.12 * SR); t = np.arange(n) / SR
        x = bp(rng.standard_normal(n), 900, 4000) * np.exp(-t / 0.012) + 0.4 * np.sin(2 * np.pi * 420 * t) * np.exp(-t / 0.02)
        return x * vel * 0.35
    raise ValueError(kind)

def dhol(kind='bass', vel=1.0):
    n = int(0.7 * SR); t = np.arange(n) / SR
    if kind == 'bass':
        fc = 58 * (1 + 0.9 * np.exp(-t / 0.05)); x = np.tanh(1.5 * np.sin(phase_of(fc))) * np.exp(-t / 0.3)
        x += lp(rng.standard_normal(n), 600) * np.exp(-t / 0.02) * 0.6
    else:
        fc = 280 * (1 + 0.15 * np.exp(-t / 0.02)); x = np.sin(phase_of(fc)) * np.exp(-t / 0.09)
        x += hp(rng.standard_normal(n), 2500) * np.exp(-t / 0.03) * 0.5
    return x * vel * 0.8

def kick(vel=1.0, punch=1.0):
    n = int(0.5 * SR); t = np.arange(n) / SR
    fc = 46 * (1 + 2.6 * np.exp(-t / 0.032)); x = np.sin(phase_of(fc)) * np.exp(-t / 0.28)
    x += lp(rng.standard_normal(n), 3000) * np.exp(-t / 0.004) * 0.4 * punch
    return np.tanh(x * 1.4) * vel * 0.85

def snare(vel=1.0, tone=190, decay=0.16):
    n = int(0.45 * SR); t = np.arange(n) / SR
    x = bp(rng.standard_normal(n), 900, 9000) * np.exp(-t / decay) * 0.8
    x += np.sin(2 * np.pi * tone * t * (1 + 0.3 * np.exp(-t / 0.01))) * np.exp(-t / 0.06) * 0.7
    return x * vel * 0.55

def clap(vel=1.0):
    n = int(0.4 * SR); t = np.arange(n) / SR; x = np.zeros(n); nz = bp(rng.standard_normal(n), 1000, 6000)
    for k, d in enumerate((0, 0.011, 0.022)):
        i = int(d * SR); seg = np.exp(-(t[:n - i]) / (0.008 if k < 2 else 0.12)); x[i:] += nz[i:] * seg
    return x * vel * 0.5

def hat(vel=1.0, open_=False):
    n = int((0.35 if open_ else 0.08) * SR); t = np.arange(n) / SR
    x = hp(rng.standard_normal(n), 7000, 3) * np.exp(-t / (0.12 if open_ else 0.018))
    return x * vel * 0.32

def shaker(vel=1.0):
    n = int(0.09 * SR); t = np.arange(n) / SR
    x = bp(rng.standard_normal(n), 4000, 11000) * np.sin(np.pi * np.clip(t / 0.06, 0, 1)) ** 2
    return x * vel * 0.18

def riser(dur, vel=1.0):
    n = int(dur * SR); t = np.arange(n) / SR; x = rng.standard_normal(n)
    out = np.zeros(n); seg = 2048
    for i in range(0, n, seg):
        fr = 300 + 9000 * (i / n) ** 2; out[i:i + seg] = bp(x[i:i + seg], fr * 0.7, min(fr * 1.4, 18000), 1)
    return out * (t / dur) ** 2 * vel * 0.4

def impact(vel=1.0):
    n = int(2.5 * SR); t = np.arange(n) / SR
    fc = 40 * (1 + 1.5 * np.exp(-t / 0.08)); x = np.sin(phase_of(fc)) * np.exp(-t / 0.7)
    x += lp(rng.standard_normal(n), 400) * np.exp(-t / 0.5) * 0.5
    return x * vel * 0.9

def crackle(dur, vel=1.0):
    n = int(dur * SR); x = np.zeros(n)
    idx = rng.integers(0, n, int(dur * 14)); x[idx] = rng.uniform(-1, 1, len(idx)) * rng.uniform(0.2, 1, len(idx))
    x = bp(x, 800, 7000, 1) * 2 + lp(rng.standard_normal(n), 3000) * 0.012
    return x * vel

# ------------------------------------------------------------------ mixing
class Track:
    def __init__(self, length, bpm=120, beats_per_bar=4, tail=4.0):
        self.bpm = bpm; self.bpb = beats_per_bar; self.length = length
        n = int((length + tail) * SR)
        self.dry = np.zeros((2, n)); self.verb = np.zeros((2, n)); self.dly = np.zeros((2, n))
    def b2s(self, beats): return beats * 60.0 / self.bpm
    def bar(self, b, beat=0.0): return self.b2s(b * self.bpb + beat)
    def add(self, x, at, gain=1.0, pan=0.0, rev=0.15, delay=0.0, humanize=0.006):
        if at < 0: return
        at += rng.normal(0, humanize) if humanize else 0
        i = max(0, int(at * SR))
        if x.ndim == 1:
            l = np.cos((pan + 1) * np.pi / 4); r = np.sin((pan + 1) * np.pi / 4)
            x = np.stack([x * l * 1.414, x * r * 1.414])
        m = min(x.shape[1], self.dry.shape[1] - i)
        if m <= 0: return
        x = x[:, :m] * gain
        self.dry[:, i:i + m] += x
        if rev: self.verb[:, i:i + m] += x * rev
        if delay: self.dly[:, i:i + m] += x * delay
    def render(self, rev_time=2.0, rev_mix=1.0, dly_beats=0.75, dly_fb=0.35, lofi=False, target_rms_db=-19.5, master_lp=None):
        n = self.dry.shape[1]
        out = self.dry.copy()
        # reverb: decaying stereo noise IR, darker over time
        L = int(rev_time * SR); t = np.arange(L) / SR
        ir = []
        for ch in range(2):
            w = rng.standard_normal(L); d = lp(w, 2500)
            mixk = np.clip(t / rev_time, 0, 1)
            irc = (w * (1 - mixk) + d * mixk * 1.6) * np.exp(-6.9 * t / rev_time)
            irc[:int(0.012 * SR)] *= np.linspace(0, 1, int(0.012 * SR))
            ir.append(irc / np.sqrt(np.sum(irc ** 2)))
        for ch in range(2):
            out[ch] += signal.fftconvolve(hp(self.verb[ch], 200), ir[ch])[:n] * 0.9 * rev_mix
        # tempo-synced ping-pong delay
        if np.any(self.dly):
            D = int(self.b2s(dly_beats) * SR); buf = lp(self.dly, 4000)
            acc = np.zeros_like(buf); g = 0.5
            for k in range(1, 6):
                sh = D * k
                if sh >= n: break
                src = buf[(k % 2), :n - sh] if True else None
                acc[(k + 1) % 2, sh:] += src * g; g *= dly_fb
            out += acc
        if lofi:
            out = np.stack([lp(out[0], 5500), lp(out[1], 5500)])
            wob = 1 + 0.0 * np.arange(n)
        if master_lp: out = np.stack([lp(out[0], master_lp), lp(out[1], master_lp)])
        # gentle bus compression (RMS follower)
        mono = np.abs(out).mean(0)
        a = np.exp(-1 / (0.08 * SR)); envf = signal.lfilter([1 - a], [1, -a], mono ** 2) ** 0.5 + 1e-9
        thr = 0.18; ratio = 2.5
        gain = np.where(envf > thr, (thr * (envf / thr) ** (1 / ratio)) / envf, 1.0)
        out *= gain
        # loudness normalise on the loop region, then soft limit
        loop = out[:, :int(self.length * SR)]
        rms = np.sqrt(np.mean(loop ** 2)) + 1e-9
        out *= 10 ** (target_rms_db / 20) / rms
        out = np.tanh(out * 1.05) / np.tanh(1.05)
        pk = np.max(np.abs(out))
        if pk > 0.85: out *= 0.85 / pk
        # trim trailing silence of the tail
        tail = np.where(np.abs(out).max(0) > 1e-4)[0]
        end = max(int(self.length * SR), (tail[-1] + 1) if len(tail) else 0)
        return out[:, :end]

def seq(track, inst, notes, start, gain=1.0, pan=0.0, rev=0.2, delay=0.0, legato=1.0, glide=False, **kw):
    """notes: list of (pitch|'r', beats[, vel]). Returns end time in beats offset."""
    t = start; prev = None
    for item in notes:
        p, b = item[0], item[1]; v = item[2] if len(item) > 2 else 1.0
        if p != 'r':
            f = hz(p); gf = hz(prev) if (glide and prev and prev != 'r' and abs(midi(prev) - midi(p)) <= 5 and rng.random() < 0.6) else None
            dur = track.b2s(b) * legato
            if inst in (bansuri, sarangi): x = inst(f, dur, v, glide_from=gf, **kw)
            else: x = inst(f, dur, v, **kw)
            track.add(x, t, gain, pan, rev, delay)
        prev = p if p != 'r' else prev
        t += track.b2s(b)
    return t
