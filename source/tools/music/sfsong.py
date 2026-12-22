# Song builder for the real-instrument soundtrack.
# Parts are written as MIDI and rendered with a SoundFont (GeneralUser GS by S. Christian Collins,
# free for any music use) through tools/music/sf_render.mjs, or synthesized (808 bass, FX) with synth.py.
# Stems are then mixed here: pan/gain, sidechain to the kick, reverb/delay sends, bus glue, loudness.
import os, json, subprocess, wave, numpy as np, mido
from scipy import signal
from synth import SR, lp, hp, rng, hz, midi as mnum

SFBANK = os.environ.get('SFBANK', '/home/claude/sfbank')
OUT = os.path.join(os.path.dirname(__file__), '..', '..', 'music')
TMP = '/tmp/mstems'; os.makedirs(TMP, exist_ok=True); os.makedirs(OUT, exist_ok=True)
TPB = 480

def P(x): return x if isinstance(x, (int, np.integer)) else mnum(x)

class Part:
    def __init__(self, song, name, prog=0, bank=0, drum=False, gain=1.0, pan=0.0, rev=0.15, dly=0.0, sc=0.0, hpf=0, bend=12, cc1=True, legato=0.95, human=0.006, vol=100, lvl=None):
        self.s, self.name, self.prog, self.bank, self.drum = song, name, prog, bank, drum
        self.gain, self.pan, self.rev, self.dly, self.sc, self.hpf, self.bend, self.cc1, self.legato, self.human, self.vol, self.lvl = gain, pan, rev, dly, sc, hpf, bend, cc1, legato, human, vol, lvl
        self.ev = []  # (tick, prio, msg)
    def t(self, bar, beat=0.0): return (bar * self.s.bpb + beat)
    def _tick(self, beats, jitter=True):
        sec = jitter and self.human and rng.normal(0, self.human) or 0.0
        return max(0, int(round((beats + sec * self.s.bpm / 60) * TPB)))
    def n(self, bar, beat, pitch, dur, vel=90, glide=None, vib=None):
        """note at bar/beat, dur in beats; glide = previous pitch to slide from (meend)."""
        if pitch in (None, 'r'): return
        ch = 9 if self.drum else 0; p = P(pitch)
        t0 = self._tick(self.t(bar, beat)); t1 = t0 + max(1, int(dur * TPB * (1 if self.drum else self.legato)))
        v = int(np.clip(vel + rng.normal(0, 5 if not self.drum else 3), 1, 127))
        if glide is not None and not self.drum:
            d = P(glide) - p
            if d and abs(d) <= self.bend:
                g = int(min(0.09 * self.s.bpm / 60 * TPB, (t1 - t0) * 0.4)) or 1
                for k in range(7):
                    val = int(np.clip(d / self.bend * 8191 * (1 - (k / 6) ** 0.7), -8192, 8191))
                    self.ev.append((t0 + g * k // 6, 0, mido.Message('pitchwheel', channel=ch, pitch=val)))
        elif not self.drum:
            self.ev.append((t0, 0, mido.Message('pitchwheel', channel=ch, pitch=0)))
        if self.cc1 and not self.drum:
            long_ = (t1 - t0) > 0.7 * TPB * self.s.bpm / 60  # notes over ~0.7 s get delayed vibrato
            self.ev.append((t0, 0, mido.Message('control_change', channel=ch, control=1, value=0)))
            if long_ or vib:
                for k in range(1, 6): self.ev.append((t0 + int(0.35 * TPB * self.s.bpm / 60) + k * 40, 1, mido.Message('control_change', channel=ch, control=1, value=int((vib or 38) * k / 5))))
        self.ev.append((t0, 2, mido.Message('note_on', channel=ch, note=p, velocity=v)))
        self.ev.append((t1, -1, mido.Message('note_off', channel=ch, note=p, velocity=0)))
    def seq(self, bar, beat, notes, vel=90, glide=False, **kw):
        """notes: [(pitch|'r', beats[, vel])] played one after another; returns beats used."""
        pos = self.t(bar, beat); prev = None; start = pos
        for it in notes:
            p, d = it[0], it[1]; v = it[2] if len(it) > 2 else vel
            if p not in (None, 'r'):
                gl = prev if (glide and prev is not None and abs(P(prev) - P(p)) <= 5 and rng.random() < 0.55) else None
                self.n(0, pos, p, d, v, glide=gl, **kw); prev = p
            pos += d
        return pos - start
    def chord(self, bar, beat, pitches, dur, vel=80, strum=0.0):
        for i, p in enumerate(pitches): self.n(bar, beat + i * strum, p, dur, vel)
    def cc(self, bar, beat, control, value):
        self.ev.append((self._tick(self.t(bar, beat), False), 0, mido.Message('control_change', channel=9 if self.drum else 0, control=control, value=int(value))))
    def write(self, path):
        mid = mido.MidiFile(ticks_per_beat=TPB); tr = mido.MidiTrack(); mid.tracks.append(tr)
        ch = 9 if self.drum else 0
        head = [mido.MetaMessage('set_tempo', tempo=mido.bpm2tempo(self.s.bpm)),
                mido.Message('control_change', channel=ch, control=0, value=self.bank),
                mido.Message('program_change', channel=ch, program=self.prog),
                mido.Message('control_change', channel=ch, control=7, value=self.vol),
                mido.Message('control_change', channel=ch, control=10, value=int(np.clip(64 + self.pan * 63, 0, 127))),
                mido.Message('control_change', channel=ch, control=91, value=0), mido.Message('control_change', channel=ch, control=93, value=0)]
        if not self.drum:  # pitch-bend range for meend
            head += [mido.Message('control_change', channel=ch, control=101, value=0), mido.Message('control_change', channel=ch, control=100, value=0),
                     mido.Message('control_change', channel=ch, control=6, value=self.bend), mido.Message('control_change', channel=ch, control=38, value=0)]
        for m in head: tr.append(m.copy(time=0))
        last = 0
        for tk, pr, m in sorted(self.ev, key=lambda e: (e[0], e[1])):
            tr.append(m.copy(time=tk - last)); last = tk
        mid.save(path)

class Syn:
    """A synthesized stem (808, risers, crackle) placed in time with numpy arrays."""
    def __init__(self, song, name, gain=1.0, pan=0.0, rev=0.0, dly=0.0, sc=0.0, hpf=0, lvl=None):
        self.s, self.name, self.gain, self.pan, self.rev, self.dly, self.sc, self.hpf, self.lvl = song, name, gain, pan, rev, dly, sc, hpf, lvl
        self.buf = np.zeros((2, int((song.length + song.tail) * SR)))
    def add(self, x, bar, beat=0.0, gain=1.0):
        at = self.s.sec(bar, beat); i = int(at * SR)
        if x.ndim == 1: x = np.stack([x, x])
        m = min(x.shape[1], self.buf.shape[1] - i)
        if m > 0 and i >= 0: self.buf[:, i:i + m] += x[:, :m] * gain

def eight08(f, dur, vel=1.0, glide_from=None, drive=1.8, decay=None):
    n = int((dur + 0.06) * SR); t = np.arange(n) / SR
    fc = np.full(n, f)
    if glide_from: g = np.clip(t / 0.07, 0, 1); fc = glide_from * (f / glide_from) ** g
    fc = fc * (1 + 1.2 * np.exp(-t / 0.012))
    ph = 2 * np.pi * np.cumsum(fc) / SR
    x = np.sin(ph) + 0.08 * np.sin(2 * ph)
    e = np.exp(-t / (decay or max(0.35, dur * 0.9)))
    a = np.minimum(1, t / 0.002); r = np.ones(n); R = int(0.05 * SR); r[-R:] = np.linspace(1, 0, R)
    return np.tanh(x * drive) / np.tanh(drive) * e * a * r * vel

class Song:
    def __init__(self, name, bpm, bars, bpb=4, loop=False, tail=4.0):
        self.name, self.bpm, self.bars, self.bpb, self.loop, self.tail = name, bpm, bars, bpb, loop, tail
        self.length = self.sec(bars); self.parts = []; self.kicks = []
    def sec(self, bar, beat=0.0): return (bar * self.bpb + beat) * 60.0 / self.bpm
    def sf(self, name, prog, **kw): p = Part(self, name, prog, **kw); self.parts.append(p); return p
    def drums(self, name, kit=0, **kw): kw.setdefault('human', 0.003); p = Part(self, name, kit, drum=True, **kw); self.parts.append(p); return p
    def syn(self, name, **kw): p = Syn(self, name, **kw); self.parts.append(p); return p
    def kick_at(self, bar, beat): self.kicks.append(self.sec(bar, beat))
    # -------------------------------------------------------------- render + mix
    def render(self, rev_time=1.8, rev_mix=1.0, dly_beats=0.75, dly_fb=0.35, target_rms_db=-19.5, master_lp=None, crackle=0.0, sat=0.0):
        jobs = []
        for p in self.parts:
            if isinstance(p, Part):
                p.mid = f'{TMP}/{self.name}_{p.name}.mid'; p.raw = f'{TMP}/{self.name}_{p.name}.f32'; p.write(p.mid)
                jobs.append({'mid': p.mid, 'wav': p.raw, 'tail': self.tail})
        jf = f'{TMP}/{self.name}_jobs.json'; json.dump(jobs, open(jf, 'w'))
        subprocess.run(['node', os.path.join(os.path.dirname(__file__), 'sf_render.mjs'), jf], check=True, stdout=subprocess.DEVNULL, env={**os.environ, 'SFBANK': SFBANK})
        n = int((self.length + self.tail) * SR)
        dry = np.zeros((2, n)); rv = np.zeros((2, n)); dl = np.zeros((2, n)); self.report = []
        sc_env = np.ones(n)
        if self.kicks:
            imp = np.zeros(n)
            for k in self.kicks:
                i = int(k * SR)
                if i < n: imp[i] = 1
            kern_t = np.arange(int(0.35 * SR)) / SR; kern = np.exp(-kern_t / 0.11) * np.minimum(1, kern_t / 0.004)
            sc_env = 1 - np.clip(signal.fftconvolve(imp, kern)[:n], 0, 1)
        for p in self.parts:
            if isinstance(p, Part):
                x = np.fromfile(p.raw, np.float32).reshape(-1, 2).T.astype(np.float64) * 4.0
                if x.shape[1] < n: x = np.pad(x, ((0, 0), (0, n - x.shape[1])))
                x = x[:, :n]
            else:
                x = p.buf[:, :n]
                l = np.cos((p.pan + 1) * np.pi / 4) * 1.414; r = np.sin((p.pan + 1) * np.pi / 4) * 1.414; x = x * np.array([[l], [r]])
            if p.hpf: x = np.stack([hp(x[0], p.hpf), hp(x[1], p.hpf)])
            if p.lvl is not None:  # auto level: loudness while the part is actually playing
                w = int(0.05 * SR); m = x.shape[1] // w
                if m:
                    r = np.sqrt((x[:, :m * w] ** 2).reshape(2, m, w).mean(axis=(0, 2)))
                    act = r[r > 10 ** (-55 / 20)]
                    if len(act): x = x * 10 ** ((p.lvl - 20 * np.log10(np.sqrt(np.mean(act ** 2)))) / 20)
            self.report.append((p.name, 20 * np.log10(np.sqrt(np.mean(x ** 2)) + 1e-9)))
            if p.sc: x = x * (1 - p.sc * (1 - sc_env))
            x = x * p.gain
            dry += x
            if p.rev: rv += x * p.rev
            if p.dly: dl += x * p.dly
        out = dry
        L = int(rev_time * SR); t = np.arange(L) / SR
        for ch in range(2):
            w = rng.standard_normal(L); d = lp(w, 2400); mk = np.clip(t / rev_time, 0, 1)
            ir = (w * (1 - mk) + d * mk * 1.6) * np.exp(-6.9 * t / rev_time)
            ir[:int(0.015 * SR)] = 0  # predelay
            ir /= np.sqrt(np.sum(ir ** 2))
            out[ch] += signal.fftconvolve(hp(rv[ch], 220), ir)[:n] * 0.85 * rev_mix
        if np.any(dl):
            D = int(dly_beats * 60 / self.bpm * SR); src = np.stack([lp(dl[0], 4500), lp(dl[1], 4500)]); g = 0.55
            for k in range(1, 6):
                if D * k >= n: break
                out[(k + 1) % 2, D * k:] += src[k % 2, :n - D * k] * g; g *= dly_fb
        if crackle:
            from synth import crackle as ck
            c = ck(self.length + self.tail, crackle); out += np.stack([c[:n], np.roll(c[:n], 331)]) * 0.5
        if master_lp: out = np.stack([lp(out[0], master_lp), lp(out[1], master_lp)])
        if sat: out = np.tanh(out * (1 + sat)) / (1 + sat) * (1 + sat * 0.5)
        mono = np.abs(out).mean(0); a = np.exp(-1 / (0.06 * SR))
        envf = signal.lfilter([1 - a], [1, -a], mono ** 2) ** 0.5 + 1e-9
        thr = np.percentile(envf[: int(self.length * SR)], 70); ratio = 2.2
        out *= np.where(envf > thr, (thr * (envf / thr) ** (1 / ratio)) / envf, 1.0)
        loop = out[:, :int(self.length * SR)]
        out *= 10 ** (target_rms_db / 20) / (np.sqrt(np.mean(loop ** 2)) + 1e-9)
        out = np.tanh(out * 1.1) / np.tanh(1.1)
        pk = np.max(np.abs(out)); out *= min(1, 0.85 / pk)
        tl = np.where(np.abs(out).max(0) > 1e-4)[0]; end = max(int(self.length * SR), (tl[-1] + 1) if len(tl) else 0)
        out = out[:, :end]
        wav = f'{TMP}/{self.name}.wav'
        with wave.open(wav, 'wb') as w:
            w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR); w.writeframes((np.clip(out.T, -1, 1) * 32767).astype('<i2').tobytes())
        subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-i', wav, '-codec:a', 'libmp3lame', '-b:a', '128k', '-id3v2_version', '0', f'{OUT}/{self.name}.mp3'], check=True)
        print(self.name, f'{out.shape[1] / SR:.1f}s', f'{os.path.getsize(f"{OUT}/{self.name}.mp3") // 1024} KB', flush=True)
        return out.shape[1] / SR, (self.length if self.loop else None)
