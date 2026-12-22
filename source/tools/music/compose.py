# MAHANAGAR original soundtrack — compositions. Run: python3 tools/music/compose.py [names...]
# Writes music/*.mp3 and music/tracks.json. All melodies, harmonies and rhythms are original.
import sys, os, json, subprocess, numpy as np
sys.path.insert(0, os.path.dirname(__file__))
from synth import *

OUT = os.path.join(os.path.dirname(__file__), '..', '..', 'music'); os.makedirs(OUT, exist_ok=True)

Q = {'': [0, 4, 7], 'm': [0, 3, 7], '7': [0, 4, 7, 10], 'maj7': [0, 4, 7, 11], 'm7': [0, 3, 7, 10], 'sus4': [0, 5, 7],
     'm9': [0, 3, 7, 10, 14], 'maj9': [0, 4, 7, 11, 14], '13': [0, 4, 10, 14, 21], '7b9': [0, 4, 7, 10, 13], 'dim': [0, 3, 6]}
def chord(sym, octv=3):
    r = sym[0]; i = 1
    if len(sym) > 1 and sym[1] in '#b': r += sym[1]; i = 2
    root = midi(f'{r}{octv}'); return [root + k for k in Q[sym[i:]]]
def root_of(sym, octv=2): return chord(sym, octv)[0]
def f_(m): return 440.0 * 2 ** ((m - 69) / 12)

def save(name, tr, **kw):
    x = tr.render(**kw)
    wav = f'/tmp/{name}.wav'
    import wave
    pcm = (np.clip(x.T, -1, 1) * 32767).astype('<i2')
    with wave.open(wav, 'wb') as w: w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR); w.writeframes(pcm.tobytes())
    subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-i', wav, '-codec:a', 'libmp3lame', '-b:a', '112k', '-id3v2_version', '0', f'{OUT}/{name}.mp3'], check=True)
    print(name, f'{x.shape[1] / SR:.1f}s', f'{os.path.getsize(f"{OUT}/{name}.mp3") // 1024} KB', flush=True)
    return x.shape[1] / SR

def madal_bar(tr, bar, pat, gain=1.0, pan=0.1, rev=0.12, beat_len=None):
    for pos, kind, v in pat: tr.add(madal(kind, v * (0.92 + 0.16 * rng.random())), tr.bar(bar, pos), gain, pan + (0.15 if kind in ('ta', 'na', 'tit') else 0), rev)

KAHARWA = [(0, 'dhin', 1), (0, 'ta', .55), (.5, 'ta', .45), (1, 'na', .7), (1.5, 'ta', .4), (1.75, 'tit', .3), (2, 'dhin', .9), (2.5, 'ta', .5), (3, 'dhin', .65), (3, 'na', .5), (3.5, 'na', .6), (3.75, 'tit', .35)]
KAHARWA_SOFT = [(0, 'dhin', .8), (1, 'na', .45), (2, 'dhin', .6), (2.5, 'ta', .35), (3.5, 'na', .4)]
def madal_fill(tr, bar, gain=1.0, start=2.0):
    k = 0; p = start
    while p < 4 - 1e-6:
        kind = ['ta', 'na', 'ta', 'dhin'][k % 4]; v = 0.45 + 0.5 * (p - start) / (4 - start)
        tr.add(madal(kind, v), tr.bar(bar, p), gain, 0.15, 0.12); p += 0.25; k += 1

def tanpura_bar(tr, bar, sa='D3', gain=0.5):
    pa = midi(sa) - 5; s = midi(sa)
    for pos, m in ((0, pa), (1, s + 12 if False else s), (1.5, s), (2.5, s - 12)):
        tr.add(tanpura(f_(m), tr.b2s(4) + 1.5, 0.9), tr.bar(bar, pos), gain, -0.25 + pos * 0.15, 0.3)

# ======================================================================= THEME
def theme():
    tr = Track(length=0, bpm=84); bars = 32; tr.__init__(tr.bar(bars), 84, 4, 5)
    prog = ['Dm'] * 4 + ['Dm', 'C', 'Bb', 'C', 'Dm', 'C', 'Bb', 'Dm'] + ['Gm', 'Dm', 'Bb', 'A'] * 2 + ['Dm', 'C', 'Bb', 'C', 'Dm', 'C', 'Bb', 'Dm'] + ['Dm'] * 4
    for b in range(bars):
        tanpura_bar(tr, b, 'D3', 0.42 if (b < 4 or b >= 28) else 0.25)
        c = prog[b]
        tr.add(pad([f_(m) for m in chord(c, 3)], tr.b2s(4), 0.9 if 4 <= b < 28 else 0.6, 1500, 0.8), tr.bar(b), 1.0, 0, 0.35)
        if 4 <= b < 30:
            r = root_of(c, 2)
            for pos, m, d in ((0, r, 1.4), (1.5, r + 12, .45), (2, r + 7, 1), (3, r, .9)):
                tr.add(bass(f_(m), tr.b2s(d), 0.9), tr.bar(b, pos), 0.9, 0, 0.05)
            madal_bar(tr, b, KAHARWA if b >= 6 else KAHARWA_SOFT, 1.0)
            if b in (11, 19, 27): madal_fill(tr, b)
        if 12 <= b < 28:
            tr.add(np.stack([x for x in [sum(strings(f_(m), tr.b2s(4), .8) for m in chord(c, 4))] * 2]), tr.bar(b), 0.8, 0, 0.4)
    tr.add(dhol('bass', 1), tr.bar(12), 0.8, 0, 0.3); tr.add(impact(0.6), tr.bar(12), 0.5, 0, 0.4)
    alaap = [('D4', 2), ('E4', 1), ('F4', 1), ('G4', 1.5), ('F4', .5), ('E4', 1), ('D4', 1), ('A4', 3), ('G4', 1), ('F4', 1), ('E4', 1), ('D4', 2)]
    seq(tr, sarangi, alaap, tr.bar(0), 0.8, -0.2, 0.45, glide=True)
    A = [('A4', 1), ('D5', .5), ('E5', .5), ('F5', 1.5), ('E5', .5), ('G5', 1), ('F5', .5), ('E5', .5), ('C5', 1.5), ('D5', .5),
         ('D5', 1), ('F5', 1), ('E5', .5), ('D5', .5), ('Bb4', 1), ('C5', 1.5), ('D5', .5), ('E5', 2),
         ('A4', 1), ('D5', .5), ('E5', .5), ('F5', 1), ('G5', 1), ('A5', 1.5), ('G5', .5), ('E5', 1), ('C5', 1),
         ('D5', 1), ('F5', .5), ('G5', .5), ('F5', 1), ('E5', .5), ('C5', .5), ('D5', 3), ('r', 1)]
    B = [('D6', 2), ('C6', .5), ('Bb5', .5), ('A5', 1), ('A5', 1.5), ('G5', .5), ('F5', 1), ('A5', 1), ('Bb5', 1), ('A5', .5), ('G5', .5), ('F5', 1), ('D5', 1), ('E5', 1.5), ('F5', .5), ('E5', 1), ('C#5', 1),
         ('D5', 1), ('G5', 1), ('Bb5', 1), ('D6', 1), ('C6', 1), ('A5', 1), ('F5', 1), ('A5', 1), ('G5', 1), ('F5', .5), ('E5', .5), ('D5', 1), ('F5', 1), ('E5', 3), ('r', 1)]
    counter = [('F4', 4), ('F4', 2), ('A4', 2), ('D5', 4), ('C#5', 4), ('Bb4', 4), ('A4', 4), ('G4', 2), ('Bb4', 2), ('A4', 4)]
    seq(tr, bansuri, A, tr.bar(4), 0.75, 0.15, 0.35, 0.12, glide=True)
    seq(tr, bansuri, B, tr.bar(12), 0.75, 0.15, 0.35, 0.12, glide=True)
    seq(tr, sarangi, counter, tr.bar(12), 0.5, -0.3, 0.4, glide=True)
    seq(tr, bansuri, A, tr.bar(20), 0.75, 0.15, 0.35, 0.12, glide=True)
    seq(tr, sarangi, [(p if p == 'r' else midi(p) - 12, b) for p, b in A], tr.bar(20), 0.45, -0.3, 0.35, glide=True)
    seq(tr, bansuri, [('A5', 2), ('G5', 1), ('F5', 1), ('E5', 2), ('D5', 6)], tr.bar(28), 0.6, 0.1, 0.5, 0.15, glide=True)
    return save('theme', tr, rev_time=2.6), tr.length

# ======================================================================= ROAM DAY
def guitar_arp(tr, b, c, gain=0.5, pan=-0.35, octv=3):
    ns = chord(c, octv); r = ns[0]; pat = [r, r + 7, r + 12, ns[1] + 12, r + 12, r + 7, ns[1] + 12, r + 19]
    for i, m in enumerate(pat): tr.add(ks_pluck(f_(m), 1.2, 0.8 if i % 2 == 0 else 0.6, 0.55, 0.997), tr.bar(b, i * 0.5), gain, pan, 0.2)

def roam_day():
    bpm = 90; bars = 32; tr = Track(0, bpm); tr.__init__(tr.bar(bars), bpm, 4, 4)
    prog = ['G', 'Em', 'C', 'D'] * 2 + ['Em', 'C', 'G', 'D'] + ['G', 'Em', 'C', 'D'] + ['C', 'D', 'Bm', 'Em'] + ['G', 'Em', 'C', 'D'] * 2 + ['C', 'D', 'G', 'G']
    for b, c in enumerate(prog):
        guitar_arp(tr, b, c, 0.45)
        r = root_of(c, 2)
        tr.add(bass(f_(r), tr.b2s(1.8), .8), tr.bar(b, 0), .8, 0, .05); tr.add(bass(f_(r + 7), tr.b2s(.9), .6), tr.bar(b, 2), .8, 0, .05); tr.add(bass(f_(r + 12 if b % 2 else r), tr.b2s(.9), .6), tr.bar(b, 3), .8, 0, .05)
        if 8 <= b < 12 or 20 <= b < 32:
            for m in chord(c, 4): tr.add(epiano(f_(m), tr.b2s(1.2), .45), tr.bar(b, 1), .55, .3, .25)
            for m in chord(c, 4): tr.add(epiano(f_(m), tr.b2s(1), .35), tr.bar(b, 2.5), .55, .3, .25)
        if 4 <= b < 16 or 20 <= b < 31:
            madal_bar(tr, b, KAHARWA_SOFT if b < 8 else KAHARWA, 0.75)
            for k in range(8): tr.add(shaker(0.7 if k % 2 else 0.4), tr.bar(b, k * 0.5 + 0.02), 0.8, 0.45, 0.1)
            if b in (15, 23, 27): madal_fill(tr, b, 0.75, 3)
        elif 16 <= b < 20: tr.add(madal('dhin', .7), tr.bar(b), .75, 0, .2)
        tr.add(pad([f_(m) for m in chord(c, 3)], tr.b2s(4), 0.45, 1200, 1.0), tr.bar(b), 1, 0, 0.3)
    P1 = [('D5', 1), ('E5', .5), ('G5', .5), ('A5', 1.5), ('G5', .5), ('E5', 2), ('D5', 1), ('B4', 1), ('E5', 1.5), ('D5', .5), ('B4', 1), ('A4', 1), ('A4', 1), ('B4', .5), ('D5', .5), ('D5', 2)]
    P2 = [('G5', 1), ('A5', .5), ('B5', .5), ('A5', 1), ('G5', 1), ('E5', 1.5), ('G5', .5), ('E5', 1), ('D5', 1), ('E5', 1), ('G5', 1), ('A5', 1), ('B5', 1), ('A5', 3), ('r', 1)]
    P3 = [('E5', 1.5), ('D5', .5), ('E5', 1), ('G5', 1), ('A5', 1.5), ('G5', .5), ('E5', 1), ('D5', 1), ('B4', 1), ('D5', 1), ('E5', 1), ('D5', 1), ('G4', 4)]
    S = [('E5', 2), ('D5', 1), ('B4', 1), ('A4', 2), ('B4', 1), ('D5', 1), ('D5', 2), ('B4', 2), ('E5', 4)]
    seq(tr, bansuri, P1, tr.bar(4), .7, .15, .35, .15, glide=True)
    seq(tr, bansuri, P2, tr.bar(12), .7, .15, .35, .15, glide=True)
    seq(tr, sarangi, S, tr.bar(16), .6, -.2, .4, glide=True)
    seq(tr, bansuri, P1, tr.bar(20), .7, .15, .35, .15, glide=True)
    seq(tr, bansuri, P2, tr.bar(24), .7, .15, .35, .15, glide=True)
    seq(tr, bansuri, P3, tr.bar(28), .7, .15, .35, .15, glide=True)
    return save('roam_day', tr, rev_time=1.8), tr.length

# ======================================================================= ROAM NIGHT
def roam_night():
    bpm = 70; bars = 24; tr = Track(0, bpm); tr.__init__(tr.bar(bars), bpm, 4, 5)
    prog = ['Am', 'Fmaj7', 'C', 'G'] * 2 + ['Dm', 'Am', 'F', 'E'] + ['Am', 'Fmaj7', 'C', 'G'] + ['Dm', 'Am', 'F', 'E'] + ['Am', 'Fmaj7', 'Dm', 'Am']
    for b, c in enumerate(prog):
        tanpura_bar(tr, b, 'A2', 0.22)
        tr.add(pad([f_(m) for m in chord(c, 3)], tr.b2s(4), .8, 1100, 1.5), tr.bar(b), 1, 0, .45)
        for pos, v in ((0, .55), (2.5, .35)):
            for m in chord(c, 4): tr.add(epiano(f_(m), tr.b2s(1.8), v), tr.bar(b, pos), .55, .25, .35, .1)
        tr.add(bass(f_(root_of(c, 2)), tr.b2s(3.6), .7, 300, False), tr.bar(b), .75, 0, .05)
        if 4 <= b < 23:
            for k in range(8): tr.add(shaker(.6 if k % 2 else .3), tr.bar(b, k * .5 + (0.06 if k % 2 else 0)), .6, .45, .15)
            tr.add(madal('dhin', .6), tr.bar(b, 0), .6, 0, .2); tr.add(madal('ta', .35), tr.bar(b, 2), .6, .2, .25); tr.add(madal('tit', .3), tr.bar(b, 3.5), .6, .2, .2)
    S1 = [('E5', 3), ('D5', .5), ('C5', .5), ('C5', 2), ('A4', 2), ('G4', 1.5), ('A4', .5), ('C5', 1), ('E5', 1), ('D5', 4)]
    S2 = [('A5', 2), ('G5', 1), ('E5', 1), ('F5', 2), ('E5', 1), ('C5', 1), ('E5', 1.5), ('D5', .5), ('C5', 1), ('G4', 1), ('B4', 3), ('r', 1)]
    S3 = [('E5', 2), ('C5', 2), ('C5', 2), ('A4', 2), ('D5', 2), ('C5', 1), ('B4', 1), ('A4', 4)]
    F1 = [('D5', 1.5), ('E5', .5), ('F5', 2), ('E5', 1), ('C5', 1), ('A4', 2), ('C5', 1), ('D5', 1), ('F5', 1), ('A5', 1), ('G#5', 3), ('r', 1)]
    F2 = [('F5', 2), ('A5', 2), ('E5', 2), ('C5', 1), ('E5', 1), ('F5', 1.5), ('E5', .5), ('C5', 1), ('A4', 1), ('B4', 2), ('G#4', 2)]
    seq(tr, sarangi, S1, tr.bar(4), .6, -.2, .45, glide=True); seq(tr, bansuri, F1, tr.bar(8), .65, .2, .45, .2, glide=True)
    seq(tr, sarangi, S2, tr.bar(12), .6, -.2, .45, glide=True); seq(tr, bansuri, F2, tr.bar(16), .65, .2, .45, .2, glide=True)
    seq(tr, sarangi, S3, tr.bar(20), .6, -.2, .45, glide=True)
    return save('roam_night', tr, rev_time=3.0), tr.length

# ======================================================================= MISSION (tension loop)
def mission():
    bpm = 104; bars = 24; tr = Track(0, bpm); tr.__init__(tr.bar(bars), bpm, 4, 3)
    prog = ['Em', 'Em', 'C', 'B'] * 2 + ['Am', 'Em', 'F', 'B'] * 2 + ['Em', 'C', 'Am', 'B'] * 2
    for b, c in enumerate(prog):
        r = root_of(c, 2); r = r - 12 if r > midi('G#2') else r
        for k, iv in enumerate([0, 0, 12, 0, 3 if 'm' in c else 4, 0, 7, 0] * 2):
            tr.add(bass(f_(r + iv), tr.b2s(.22), .75 if k % 4 == 0 else .5, 700), tr.bar(b, k * .25), .7, 0, .03)
        tr.add(np.stack([sum(strings(f_(m), tr.b2s(4), .7, 1.0) for m in (r + 12, r + 19))] * 2), tr.bar(b), .8, 0, .35)
        if b >= 4:
            for k in range(16): tr.add(hat(.5 if k % 4 == 2 else .25), tr.bar(b, k * .25), .55, .4, .1)
        if b >= 8:
            tr.add(madal('dhin', .9), tr.bar(b, 0), .85, 0, .15); tr.add(madal('ge', .7), tr.bar(b, 2.5), .85, 0, .15); tr.add(madal('ta', .5), tr.bar(b, 3.5), .85, .2, .15)
            ns = chord(c, 4)
            for k in range(8): tr.add(pluck_lead(f_(ns[[0, 2, 1, 2][k % 4]] + (12 if k >= 4 else 0)), tr.b2s(.4), .5), tr.bar(b, k * .5), .35, -.3, .2, .25)
        if b >= 16:
            tr.add(kick(.8), tr.bar(b, 0), .8, 0, .05); tr.add(kick(.6), tr.bar(b, 2), .8, 0, .05)
    tr.add(riser(tr.b2s(8), .7), tr.bar(14), .6, 0, .3); tr.add(impact(.6), tr.bar(16), .55, 0, .3)
    M = [('E5', 1), ('F5', .5), ('E5', .5), ('B4', 2), ('E5', 1), ('G5', 1), ('F#5', 2), ('E5', 1), ('D5', .5), ('C5', .5), ('E5', 2), ('D#5', 3), ('r', 1)]
    M2 = [('A4', 1), ('C5', 1), ('E5', 2), ('B4', 2), ('E5', 2), ('F5', 1.5), ('E5', .5), ('C5', 2), ('D#5', 4)]
    seq(tr, sarangi, M, tr.bar(8), .55, -.2, .35, glide=True); seq(tr, sarangi, M2, tr.bar(12), .55, -.2, .35, glide=True)
    seq(tr, sarangi, M, tr.bar(16), .6, -.2, .35, glide=True); seq(tr, sarangi, [(p if p == 'r' else midi(p) + 12, d) for p, d in M2], tr.bar(20), .5, -.2, .35, glide=True)
    return save('mission', tr, rev_time=1.6), tr.length

# ======================================================================= ACTION (combat / chase loop)
def action():
    bpm = 132; bars = 32; tr = Track(0, bpm); tr.__init__(tr.bar(bars), bpm, 4, 3)
    prog = ['Dm', 'Bb', 'C', 'A'] * 4 + ['Gm', 'Dm', 'Bb', 'A'] * 2 + ['Dm', 'Bb', 'C', 'A'] * 2
    for b, c in enumerate(prog):
        r = root_of(c, 2); r = r - 12 if r > midi('F#2') else r
        tr.add(dhol('bass', .9), tr.bar(b, 0), .7, -.1, .15); tr.add(dhol('bass', .7), tr.bar(b, 2.5), .7, -.1, .15)
        for p in (1, 3): tr.add(dhol('high', .6), tr.bar(b, p), .55, .2, .15)
        if b >= 4:
            for p in (0, 1.5, 2) + ((3.5,) if b % 2 else ()): tr.add(kick(1), tr.bar(b, p), .9, 0, .03)
            for p in (1, 3): tr.add(snare(.9), tr.bar(b, p), .75, 0, .18)
            for k in range(16 if b >= 16 else 8): tr.add(hat(.4 if k % 2 else .25), tr.bar(b, k * (.25 if b >= 16 else .5)), .5, .35, .05)
            for k in range(8): tr.add(bass(f_(r + (12 if k % 2 else 0)), tr.b2s(.42), .9, 1200), tr.bar(b, k * .5), .8, 0, .02)
        if b >= 8:
            for p, d in ((0, .4), (1.5, .4), (3, .3)): tr.add(supersaw([f_(m) for m in chord(c, 4)], tr.b2s(d), .9, 4500), tr.bar(b, p), .8, 0, .2)
        if b % 4 == 3:
            for k in range(4): tr.add(dhol('high', .5 + .12 * k), tr.bar(b, 3 + k * .25), .6, .2, .15)
    for b in (7, 15, 23): tr.add(riser(tr.b2s(4), .7), tr.bar(b), .5, 0, .2)
    for b in (8, 16, 24): tr.add(impact(.7), tr.bar(b), .5, 0, .3)
    R = [('D5', .5), ('D5', .5), ('F5', .5), ('E5', .5), ('D5', 1), ('A4', 1), ('Bb4', .5), ('D5', .5), ('F5', .5), ('G5', .5), ('F5', 1), ('D5', 1),
         ('C5', .5), ('E5', .5), ('G5', .5), ('A5', .5), ('G5', 1), ('E5', 1), ('A5', 1.5), ('G5', .5), ('F5', .5), ('E5', .5), ('C#5', 1)]
    R2 = R[:18] + [('E5', .5), ('F5', .5), ('E5', .5), ('C#5', .5), ('A4', 2)]
    for s in (8, 24): seq(tr, sarangi, R, tr.bar(s), .6, -.15, .2, legato=.85, vib=0.006); seq(tr, sarangi, R2, tr.bar(s + 4), .6, -.15, .2, legato=.85, vib=0.006)
    L = [('Bb5', 2), ('A5', 1), ('G5', 1), ('A5', 2), ('F5', 2), ('D6', 2), ('C6', 1), ('Bb5', 1), ('C#6', 4), ('G5', 2), ('Bb5', 2), ('A5', 2), ('D6', 2), ('Bb5', 2), ('A5', 1), ('G5', 1), ('A5', 4)]
    t = tr.bar(16)
    for p, d in L:
        x = strings(hz(p), tr.b2s(d), .9, .15) + strings(hz(p) / 2, tr.b2s(d), .6, .15)
        tr.add(x, t, 1.1, 0.1, .35); t += tr.b2s(d)
    return save('action', tr, rev_time=1.4), tr.length

# ======================================================================= STINGERS
def win():
    tr = Track(0, 120); tr.__init__(4.5, 120, 4, 2.5)
    for k in range(8): tr.add(madal('ta' if k % 2 else 'na', .4 + .07 * k), k * 0.06, 1, .1, .2)
    tr.add(madal('dhin', 1), 0.5, 1, 0, .3); tr.add(dhol('bass', 1), 0.5, .8, 0, .3)
    seq(tr, bansuri, [('A4', .25), ('D5', .25), ('F#5', .25), ('A5', .25), ('D6', 5)], 0.5, .8, .1, .5, .2, glide=True)
    tr.add(pad([hz(n) for n in ('D3', 'F#3', 'A3', 'D4')], 3.5, 1, 2500, .2), 0.5, 1, 0, .5)
    tr.add(sum(strings(hz(n), 3.2, .8, .1) for n in ('D4', 'F#4', 'A4')), 0.5, 1, 0, .5)
    return save('win', tr, rev_time=2.4, target_rms_db=-18), tr.length

def fail():
    tr = Track(0, 70); tr.__init__(3.8, 70, 4, 2.5)
    tr.add(dhol('bass', 1), 0, 1, 0, .4); tr.add(impact(.6), 0, .6, 0, .4)
    tr.add(sarangi(hz('A4'), 2.8, .9, glide_from=hz('D5')), 0.1, .8, -.1, .5)
    tr.add(pad([hz(n) for n in ('D2', 'A2', 'D3', 'F3')], 3.0, 1, 900, .1), 0, 1, 0, .5)
    return save('fail', tr, rev_time=2.8, target_rms_db=-19), tr.length

# ======================================================================= RADIO: LOK DOHORI FM (6/8 jhyaure)
JHYAURE = [(0, 'dhin', 1), (1, 'tit', .3), (2, 'ta', .6), (3, 'dhin', .8), (3.5, 'tit', .25), (4, 'ta', .55), (5, 'na', .6), (5.5, 'tit', .3)]
def radio_lok():
    tr = Track(0, 300, 6); bars = 96; tr.__init__(tr.bar(bars), 300, 6, 3)   # bpm counts eighth notes
    lineA = ['C', 'F', 'G', 'C']; lineB = ['Am', 'F', 'G', 'G']
    form = (['C', 'C', 'F', 'F', 'G', 'G', 'C', 'C'] + (lineA * 2 + lineB + lineA) * 2 + ['C', 'F', 'G', 'C'] * 2 + (lineA * 2 + lineB + lineA) * 2 + lineA * 2 + lineB + lineA + lineA * 3 + ['G', 'C', 'C', 'C'])[:bars]
    for b, c in enumerate(form):
        ns = chord(c, 4)
        for pos, d in ((0, 2), (2, 1), (3, 2), (5, 1)): tr.add(harmonium([f_(m) for m in ns], tr.b2s(d) * .9, .9 if pos in (0, 3) else .6), tr.bar(b, pos), .8, -.15, .2)
        r = root_of(c, 2)
        if b < 94:
            tr.add(bass(f_(r), tr.b2s(2), .8), tr.bar(b, 0), .8, 0, .05); tr.add(bass(f_(r + 7), tr.b2s(2), .65), tr.bar(b, 3), .8, 0, .05)
        if 2 <= b < 94:
            madal_bar(tr, b, JHYAURE, 1.0)
            if b % 8 == 7:
                for k in range(6): tr.add(madal(['ta', 'na', 'dhin'][k % 3], .5 + .07 * k), tr.bar(b, 3 + k * .5), 1, .15, .12)
        if 40 <= b < 48:
            for i, m in enumerate([ns[0], ns[1], ns[2], ns[0] + 12, ns[2], ns[1]]): tr.add(ks_pluck(f_(m - 12), .8, .7, .7), tr.bar(b, i), .55, .35, .2)
    tr.add(madal('dhin', 1), tr.bar(94), 1, 0, .3); tr.add(harmonium([f_(m) for m in chord('C', 4)], 2.5, 1), tr.bar(94), .8, -.15, .3)
    A1 = [('E5', 2), ('G5', 1), ('A5', 2), ('G5', 1), ('A5', 2), ('C6', 1), ('A5', 2), ('G5', 1), ('G5', 2), ('E5', 1), ('D5', 2), ('E5', 1), ('C5', 4), ('r', 2)]
    A2 = [('E5', 2), ('G5', 1), ('A5', 2), ('C6', 1), ('D6', 2), ('C6', 1), ('A5', 2), ('G5', 1), ('E5', 2), ('G5', 1), ('D5', 2), ('B4', 1), ('C5', 4), ('r', 2)]
    Bm = [('A5', 2), ('A5', 1), ('G5', 2), ('E5', 1), ('F5', 2), ('A5', 1), ('G5', 2), ('F5', 1), ('E5', 2), ('D5', 1), ('G5', 2), ('A5', 1), ('G5', 4), ('r', 2)]
    A3 = A1[:12] + [('C5', 2), ('D5', 1), ('C5', 3)]
    verse = A1 + A2 + Bm + A3
    down = lambda ph: [(p if p == 'r' else midi(p) - 12, d) for p, d in ph]
    seq(tr, bansuri, [('G5', 2), ('A5', 1), ('G5', 2), ('E5', 1), ('D5', 3), ('C5', 3), ('D5', 2), ('E5', 1), ('G5', 2), ('E5', 1), ('C5', 6)], tr.bar(4), .7, .15, .3, .1, glide=True)
    seq(tr, bansuri, verse, tr.bar(8), .72, .15, .3, .1, glide=True)
    seq(tr, sarangi, down(A1) + down(A2) + Bm + down(A3), tr.bar(24), .62, -.2, .3, glide=True)
    seq(tr, bansuri, verse, tr.bar(48), .72, .15, .3, .1, glide=True)
    t = tr.bar(64)
    for i, ph in enumerate((A1, A2, Bm, A3)):
        seq(tr, bansuri, ph[:len(ph) // 2], t, .72, .15, .3, .1, glide=True)
        seq(tr, sarangi, down(ph[len(ph) // 2:]) if i != 2 else ph[len(ph) // 2:], t + tr.b2s(sum(d for _, d in ph[:len(ph) // 2])), .62, -.2, .3, glide=True)
        t += tr.b2s(24)
    seq(tr, bansuri, A1 + A2 + Bm + A3, tr.bar(80), .7, .15, .3, .1, glide=True)
    seq(tr, sarangi, down(A1 + A2) + Bm + down(A3), tr.bar(80), .4, -.25, .3, glide=True)
    return save('radio_lok', tr, rev_time=1.6), tr.length

# ======================================================================= RADIO: CHILL KATHMANDU (lo-fi)
def radio_lofi():
    bpm = 80; bars = 40; tr = Track(0, bpm); tr.__init__(tr.bar(bars), bpm, 4, 4)
    V = {'Dm9': ['F4', 'A4', 'C5', 'E5'], 'G13': ['F4', 'B4', 'E5', 'A5'], 'Cmaj9': ['E4', 'G4', 'B4', 'D5'], 'A7b9': ['G4', 'C#5', 'E5', 'Bb5']}
    R = {'Dm9': 'D2', 'G13': 'G1', 'Cmaj9': 'C2', 'A7b9': 'A1'}
    prog = ['Dm9', 'G13', 'Cmaj9', 'A7b9'] * 10
    sw = 0.08
    for b, c in enumerate(prog):
        drums = 4 <= b < 32 or 36 <= b < 39
        for pos, v in ((0, .6), (1.5 + sw, .4), (2.5 + sw, .45)) if b % 2 == 0 else ((0, .6), (2 + sw, .4), (3.5 + sw, .3)):
            for n in V[c]: tr.add(epiano(hz(n), tr.b2s(1.4), v), tr.bar(b, pos), .65, .15, .3, .12)
        if drums or b >= 39:
            tr.add(sub808(hz(R[c]) * 2, tr.b2s(1.8), .8), tr.bar(b, 0), .8, 0, 0); tr.add(sub808(hz(R[c]) * 2, tr.b2s(.9), .6), tr.bar(b, 2.5 + sw), .8, 0, 0)
        if drums:
            for p in (0, 1.75 + sw / 2, 2.5 + sw): tr.add(kick(.8, .5), tr.bar(b, p), .8, 0, .02)
            for p in (1, 3): tr.add(snare(.8, 180, .2), tr.bar(b, p), .65, 0, .2)
            tr.add(snare(.25, 200, .08), tr.bar(b, 3.75 + sw / 2), .5, .1, .1)
            for k in range(8): tr.add(hat(.45 if k % 2 == 0 else .3), tr.bar(b, k * .5 + (sw if k % 2 else 0)), .5, .3, .05)
        if 16 <= b < 24:
            ns = [midi(n) for n in V[c]]
            for k in range(6): tr.add(ks_pluck(f_(ns[(k * 2 + b) % 4]), .9, .5, .35), tr.bar(b, k * .66 + .1), .4, -.35, .25, .2)
    L1 = [('A5', 1), ('C6', .5), ('A5', .5), ('G5', 1), ('F5', 1), ('E5', 1.5), ('D5', .5), ('F5', 1), ('G5', 1), ('E5', 2), ('D5', 1), ('C5', 1), ('C#5', 2), ('E5', 1), ('G5', 1)]
    L2 = [('D6', 1), ('C6', .5), ('A5', .5), ('C6', 1), ('A5', 1), ('G5', 2), ('F5', 1), ('D5', 1), ('E5', 1), ('G5', 1), ('B5', 1), ('A5', 1), ('A5', 1.5), ('G5', .5), ('E5', 1), ('C#5', 1)]
    for s in (8, 24): seq(tr, bansuri, L1 + L2, tr.bar(s), .55, .2, .35, .2, glide=True, breath=1.4)
    tr.add(np.stack([crackle(tr.length + 2, .6)] * 2) * np.array([[1], [0.9]]), 0, .5, 0, 0, humanize=0)
    return save('radio_lofi', tr, rev_time=2.0, lofi=True), tr.length

# ======================================================================= RADIO: MAHANAGAR BEATS (EDM)
def radio_edm():
    bpm = 124; bars = 64; tr = Track(0, bpm); tr.__init__(tr.bar(bars), bpm, 4, 4)
    prog = ['Am', 'F', 'C', 'G'] * 16
    lead = [('A5', .5), ('C6', .5), ('E6', .5), ('D6', .5), ('C6', .5), ('A5', .5), ('G5', .5), ('A5', .5), ('C6', .5), ('A5', .5), ('C6', .5), ('D6', .5), ('E6', 1), ('D6', .5), ('C6', .5),
            ('E6', .5), ('G6', .5), ('E6', .5), ('D6', .5), ('C6', .5), ('D6', .5), ('E6', .5), ('G6', .5), ('D6', 1.5), ('C6', .5), ('D6', 1), ('G5', 1),
            ('A5', .5), ('C6', .5), ('E6', .5), ('D6', .5), ('C6', .5), ('A5', .5), ('C6', .5), ('D6', .5), ('E6', .5), ('D6', .5), ('C6', .5), ('A5', .5), ('C6', 1), ('A5', .5), ('G5', .5),
            ('G5', .5), ('A5', .5), ('C6', .5), ('E6', .5), ('D6', .5), ('C6', .5), ('D6', .5), ('E6', .5), ('D6', 2), ('r', 1), ('G5', .5), ('B5', .5)]
    for b, c in enumerate(prog):
        sec = 'intro' if b < 8 else 'build' if b < 16 else 'drop' if b < 32 else 'break' if b < 40 else 'drop' if b < 56 else 'outro'
        fade = 1.0 if sec != 'outro' else max(0.15, 1 - (b - 56) / 8)
        ns = chord(c, 4); r = root_of(c, 2); r = r - 12 if r > midi('F#2') else r
        if sec in ('intro', 'break', 'build'):
            tr.add(pad([f_(m) for m in ns], tr.b2s(4), .9, 900 if sec == 'intro' else 1600, .6), tr.bar(b), 1.2, 0, .4)
        if sec in ('build', 'drop', 'outro') or (sec == 'intro' and b >= 4):
            for p in range(4): tr.add(kick(1, .8), tr.bar(b, p), .95 * fade, 0, .02, humanize=0)
            for p in range(4): tr.add(hat(.5, open_=sec == 'drop'), tr.bar(b, p + .5), .55 * fade, .3, .05, humanize=0)
        if sec in ('build', 'drop', 'outro'):
            for p in (1, 3): tr.add(clap(.9), tr.bar(b, p), .7 * fade, 0, .2, humanize=0)
            for p in range(4): tr.add(bass(f_(r), tr.b2s(.4), .9, 900), tr.bar(b, p + .5), .9 * fade, 0, .02, humanize=0)
        if sec == 'drop':
            for k in range(16): tr.add(hat(.25), tr.bar(b, k * .25), .35, -.3, .03, humanize=0)
            for p, d in ((0, .5), (.75, .5), (1.5, .5), (2.5, .5), (3, .25), (3.5, .5)): tr.add(supersaw([f_(m) for m in ns], tr.b2s(d), .9, 5500), tr.bar(b, p), .9, 0, .25, humanize=0)
        if sec == 'break' and b >= 36:
            for k in range((b - 35) * 4): tr.add(snare(.3 + .1 * (b - 36), 220, .08), tr.bar(b, k * 4 / ((b - 35) * 4)), .55, 0, .2, humanize=0)
    for s in (8, 16, 24, 40, 48): seq(tr, pluck_lead, lead, tr.bar(s), .7 if s != 8 else .45, .1, .2, .3)
    for s in (24, 48): seq(tr, bansuri, lead[::1], tr.bar(s), .35, -.15, .3, legato=.95)
    seq(tr, bansuri, [('E5', 2), ('D5', 1), ('C5', 1), ('A4', 4), ('C5', 2), ('D5', 1), ('E5', 1), ('G5', 2), ('E5', 2), ('A5', 3), ('G5', 1), ('E5', 2), ('D5', 2), ('C5', 2), ('D5', 2), ('E5', 4)], tr.bar(32), .7, .1, .5, .2, glide=True)
    for b in (14, 36): tr.add(riser(tr.b2s(8), .8), tr.bar(b), .55, 0, .2)
    for b in (16, 40): tr.add(impact(.7), tr.bar(b), .5, 0, .3)
    return save('radio_edm', tr, rev_time=1.8), tr.length

TRACKS = {'theme': theme, 'roam_day': roam_day, 'roam_night': roam_night, 'mission': mission, 'action': action, 'win': win, 'fail': fail,
          'radio_lok': radio_lok, 'radio_lofi': radio_lofi, 'radio_edm': radio_edm}
LOOP = {'theme', 'mission', 'action'}

if __name__ == '__main__':
    names = sys.argv[1:] or list(TRACKS)
    meta_p = f'{OUT}/tracks.json'; meta = json.load(open(meta_p)) if os.path.exists(meta_p) else {}
    for n in names:
        total, loop = TRACKS[n]()
        meta[n] = {'file': f'{n}.mp3', 'len': round(total, 3), 'loop': round(loop, 3) if n in LOOP else None}
    json.dump(meta, open(meta_p, 'w'), indent=1)
