# MAHANAGAR soundtrack v2: gangster hip-hop with Nepali instruments, played by sampled (real) instruments.
# The story: four friends from Galli No. 7 grow a small gang into a crime empire.
# Run: python3 tools/music/compose2.py [track names]  -> music/*.mp3 + music/tracks.json
# Composition is original; instruments come from the GeneralUser GS SoundFont (free for any music use).
import sys, os, json, numpy as np
sys.path.insert(0, os.path.dirname(__file__))
from sfsong import Song, eight08, OUT, P
from synth import hz, midi as mnum, riser, impact, crackle, rng

# GM programs
SITAR, FLUTE, SHAKU, PAN, FIDDLE, VIOLIN, SHENAI, REED, ACCORD = 104, 73, 77, 75, 110, 40, 111, 20, 21
NYLON, STEEL, MANDO, EP, PIANO, STR_SLOW, STR_FAST, STR_TREM, PIZZ = 24, 25, 25, 4, 0, 49, 48, 44, 45
BRASS, HORNS, TIMP, TAIKO, OHIT, ABASS, FBASS, CHOIR, WPAD, POLY, SAWL = 61, 60, 47, 116, 55, 32, 33, 52, 89, 90, 81
K_STD, K_ROOM, K_POWER, K_808, K_DANCE, K_JAZZ, K_BRUSH = 0, 8, 16, 25, 26, 32, 40
KICK, SNARE, CLAP, RIM, CHH, PHH, OHH, CRASH, RIDE, TAMB, SHAK = 36, 38, 39, 37, 42, 44, 46, 49, 51, 54, 70
HCONGA_M, HCONGA, LCONGA, HBONGO, LBONGO = 62, 63, 64, 60, 61

QUAL = {'': [0, 4, 7], 'm': [0, 3, 7], '7': [0, 4, 7, 10], 'm7': [0, 3, 7, 10], 'maj7': [0, 4, 7, 11], 'm9': [0, 3, 7, 10, 14], 'sus4': [0, 5, 7], 'dim': [0, 3, 6]}
def ch(sym, octv=3):
    r = sym[0] + (sym[1] if len(sym) > 1 and sym[1] in '#b' else '')
    q = sym[len(r):]; root = mnum(f'{r}{octv}'); return [root + i for i in QUAL[q]]
def root(sym, octv=1): return ch(sym, octv)[0]
def up(notes, k): return [(p if p in (None, 'r') else P(p) + k, *rest) for p, *rest in notes]

def madal(m, bar, style='kaharwa', vel=1.0):
    """Madal (Nepali hand drum) played on congas/bongos: dhin = low conga, ta = open conga, na = muted conga, tit = bongo."""
    pats = {'kaharwa': [(0, LCONGA, 110), (0.5, HCONGA, 70), (1, HCONGA_M, 85), (1.5, HCONGA, 60), (1.75, HBONGO, 50), (2, LCONGA, 100), (2.5, HCONGA, 70), (3, LCONGA, 80), (3, HCONGA_M, 70), (3.5, HCONGA_M, 80), (3.75, HBONGO, 55)],
            'soft': [(0, LCONGA, 90), (1, HCONGA_M, 60), (2, LCONGA, 75), (2.5, HCONGA, 50), (3.5, HCONGA_M, 55)],
            'jhyaure': [(0, LCONGA, 112), (1, HBONGO, 45), (2, HCONGA, 80), (3, LCONGA, 100), (3.5, HBONGO, 40), (4, HCONGA, 72), (5, HCONGA_M, 82), (5.5, HBONGO, 45)]}
    for pos, note, v in pats[style]: m.n(bar, pos, note, 0.25, int(v * vel))

def madal_fill(m, bar, start=2.0, beats_per_bar=4):
    p = start; k = 0
    while p < beats_per_bar - 1e-6:
        m.n(bar, p, [HCONGA, HCONGA_M, HCONGA, LCONGA][k % 4], 0.2, int(55 + 60 * (p - start) / (beats_per_bar - start))); p += 0.25; k += 1

def hats(h, bar, step=0.5, vel=70, rolls=(), swing=0.0, open_at=()):
    k = 0; p = 0.0
    while p < 4 - 1e-6:
        if any(abs(p - r) < 1e-6 for r in rolls):
            for j in range(6): h.n(bar, p + j / 12, CHH, 0.05, vel - 10 + j * 3)
            p += 0.5; continue
        sw = swing if (k % 2) else 0
        h.n(bar, p + sw, OHH if any(abs(p - o) < 1e-6 for o in open_at) else CHH, 0.1, vel + (12 if k % 2 == 0 else -6)); p += step; k += 1

def bass808(b, song, bar, beat, note, dur, vel=1.0, glide=None, drive=1.8):
    b.add(eight08(hz(note) if isinstance(note, str) else 440 * 2 ** ((note - 69) / 12), song.sec(0, dur), vel, glide_from=(440 * 2 ** ((P(glide) - 69) / 12)) if glide is not None else None, drive=drive), bar, beat)

# ===================================================================== THEME — "Galli No. 7"
def theme():
    s = Song('theme', 90, 32, loop=True)
    prog = ['Dm', 'Bb', 'Gm', 'A'] * 8
    sit = s.sf('sitar', SITAR, lvl=-16, pan=-0.25, rev=0.22, dly=0.12)
    fl = s.sf('flute', FLUTE, lvl=-14, pan=0.15, rev=0.3, dly=0.15)
    she = s.sf('shenai', SHENAI, lvl=-15, pan=0.2, rev=0.25)
    fid = s.sf('fiddle', FIDDLE, lvl=-20, pan=-0.35, rev=0.3)
    st = s.sf('strings', STR_SLOW, lvl=-23, rev=0.35, sc=0.35, hpf=150, cc1=False)
    br = s.sf('brass', BRASS, lvl=-17, rev=0.25, sc=0.2, cc1=False)
    dr = s.drums('drums', K_POWER, lvl=-14, rev=0.08)
    hh = s.drums('hats', K_808, lvl=-27, pan=0.15, rev=0.05)
    md = s.drums('madal', K_STD, lvl=-20, pan=0.25, rev=0.12)
    b8 = s.syn('808', lvl=-14)
    fx = s.syn('fx', lvl=-22, rev=0.3)
    riff = {'Dm': [('D5', .5), ('r', .5), ('F5', .5), ('E5', .5), ('D5', .5), ('r', .5), ('A4', .75), ('C5', .25)],
            'Bb': [('D5', .5), ('r', .5), ('F5', .5), ('G5', .5), ('F5', .5), ('r', .5), ('D5', 1)],
            'Gm': [('Bb4', .5), ('r', .5), ('D5', .5), ('C5', .5), ('Bb4', .5), ('r', .5), ('G4', .75), ('A4', .25)],
            'A':  [('A4', .5), ('r', .5), ('C#5', .5), ('D5', .5), ('E5', .5), ('r', .25), ('C#5', .25), ('A4', 1)]}
    for b, c in enumerate(prog):
        sec = 'intro' if b < 4 else 'A' if b < 12 else 'hook' if b < 20 else 'B' if b < 28 else 'outro'
        if sec != 'hook' or b % 2 == 1: sit.seq(b, 0, riff[c], 92 if sec != 'intro' else 80, glide=True)
        st.chord(b, 0, ch(c, 3) + [ch(c, 4)[0]], 4, 62 if sec in ('intro', 'outro') else 70)
        if sec in ('A', 'hook', 'B'):
            r = root(c, 1)
            pat = [(0, 1.4, r, None), (1.5, .45, r, None), (2.5, 1.2, r, None)] if sec == 'A' else [(0, 1.4, r, None), (1.5, .4, r, None), (2, .5, r + 12, r), (2.75, 1.0, r, r + 12)]
            for pos, d, note, gl in pat: bass808(b8, s, b, pos, note, d, 0.95, glide=gl)
            for pos in (0, 1.75, 2.5) if b % 2 == 0 else (0, 2.25, 2.5): dr.n(b, pos, KICK, .2, 118); s.kick_at(b, pos)
            dr.n(b, 1, SNARE, .2, 112); dr.n(b, 3, SNARE, .2, 118)
            hats(hh, b, 0.5 if sec == 'A' else 0.25, 62, rolls=(3.5,) if b % 4 == 3 else (), open_at=(1.5,) if b % 2 else ())
            if sec != 'hook': hh.n(b, 3, CLAP, .2, 70)
            madal(md, b, 'soft' if sec == 'A' else 'kaharwa', 0.9)
            if b % 4 == 3: madal_fill(md, b, 3.0)
        if sec == 'outro' and b < 31: dr.n(b, 0, KICK, .2, 100); s.kick_at(b, 0)
        if sec in ('hook', 'B') and b % 2 == 0: br.chord(b, 0, ch(c, 4), 0.6, 96)
        if sec == 'B': br.chord(b, 2.75, ch(c, 4), 0.35, 84)
    dr.n(4, 0, CRASH, 1, 100); dr.n(12, 0, CRASH, 1, 110); dr.n(20, 0, CRASH, 1, 105); dr.n(28, 0, CRASH, 1, 90)
    fx.add(impact(0.7), 0); fx.add(riser(s.sec(0, 8), 0.6), 2); fx.add(riser(s.sec(0, 4), 0.5), 11, 0); fx.add(impact(0.6), 12)
    hook = [('A5', 1.5), ('G5', .5), ('F5', 1), ('E5', .5), ('D5', .5), ('F5', 1.5), ('D5', .5), ('Bb4', 1), ('D5', 1),
            ('G5', 1), ('Bb5', 1), ('A5', .5), ('G5', .5), ('F5', 1), ('E5', 2), ('C#5', 1), ('A4', 1),
            ('D5', .5), ('E5', .5), ('F5', 1), ('A5', 1), ('D6', 1), ('C6', 1), ('Bb5', .5), ('A5', .5), ('F5', 2),
            ('G5', 1), ('F5', .5), ('E5', .5), ('D5', 1), ('Bb4', 1), ('C#5', 1.5), ('E5', .5), ('D5', 2)]
    fl.seq(12, 0, hook, 100, glide=True)
    she.seq(20, 0, up(hook[:17], -12), 92, glide=True); she.seq(24, 0, up(hook[17:], -12), 92, glide=True)
    fid.seq(20, 0, [('F4', 4), ('F4', 2), ('D4', 2), ('Bb4', 4), ('A4', 4), ('A4', 4), ('Bb4', 2), ('F4', 2), ('G4', 4), ('A4', 4)], 80, glide=True)
    fl.seq(28, 0, [('A5', 2), ('G5', 1), ('F5', 1), ('E5', 2), ('D5', 6)], 85, glide=True)
    return s.render(rev_time=2.2)

# ===================================================================== ROAM DAY — "Sadak" (chill boom-bap)
def roam_day():
    s = Song('roam_day', 86, 32)
    prog = ['Gm7', 'Cm7', 'F', 'Bbmaj7'] * 2 + ['Ebmaj7', 'Cm7', 'D7', 'Gm'] + ['Gm7', 'Cm7', 'F', 'Bbmaj7'] * 2 + ['Ebmaj7', 'Cm7', 'D7', 'Gm'] + ['Gm7', 'Cm7', 'F', 'Bbmaj7'] + ['Ebmaj7', 'Cm7', 'D7', 'Gm']
    gt = s.sf('guitar', NYLON, lvl=-18, pan=-0.3, rev=0.18)
    ep = s.sf('rhodes', EP, lvl=-22, pan=0.25, rev=0.2, cc1=False)
    fl = s.sf('flute', FLUTE, lvl=-15, pan=0.1, rev=0.28, dly=0.12)
    sit = s.sf('sitar', SITAR, lvl=-16, pan=-0.15, rev=0.22, dly=0.1)
    bs = s.sf('bass', ABASS, lvl=-15, cc1=False, legato=0.85)
    dr = s.drums('drums', K_ROOM, lvl=-15, rev=0.07)
    hh = s.drums('hats', K_STD, lvl=-28, pan=0.2, rev=0.05)
    md = s.drums('madal', K_STD, lvl=-21, pan=0.3, rev=0.1)
    for b, c in enumerate(prog):
        sec = 'intro' if b < 4 else 'A' if b < 12 else 'B' if b < 20 else 'C' if b < 28 else 'outro'
        ns = ch(c, 3); r = ns[0]
        for i, m in enumerate([r, ns[2], ns[1] + 12, ns[2] + 12 if len(ns) > 3 else r + 12, ns[1] + 12, ns[2]]): gt.n(b, i * 0.66, m, 1.2, 74 if i % 2 else 84)
        if sec != 'intro':
            ep.chord(b, 0, [m + 12 for m in ns[1:]], 1.4, 62); ep.chord(b, 2.5, [m + 12 for m in ns[1:]], 1.2, 52)
        bs.n(b, 0, r - 12, 1.4, 96); bs.n(b, 1.75, r - 12, .4, 70); bs.n(b, 2.5, ns[2] - 12, .9, 84); bs.n(b, 3.5, r - 12 + (12 if b % 2 else 0), .5, 76)
        if sec in ('A', 'B', 'C'):
            for pos in (0, 2.25, 2.5) if b % 2 == 0 else (0, 1.75, 2.5): dr.n(b, pos, KICK, .2, 104)
            dr.n(b, 1, SNARE, .2, 100); dr.n(b, 3, SNARE, .2, 104)
            hats(hh, b, 0.5, 66, swing=0.06, open_at=(3.5,) if b % 4 == 3 else ())
            madal(md, b, 'soft' if sec != 'B' else 'kaharwa', 0.85)
            if b % 4 == 3: madal_fill(md, b, 3.0)
        elif sec == 'outro' and b < 31: dr.n(b, 0, KICK, .2, 90)
    P1 = [('D5', 1), ('F5', .5), ('G5', .5), ('A5', 1.5), ('G5', .5), ('Eb5', 1.5), ('D5', .5), ('C5', 1), ('Bb4', 1), ('C5', 1.5), ('D5', .5), ('F5', 1), ('C5', 1), ('D5', 3), ('r', 1),
          ('G5', 1), ('A5', .5), ('Bb5', .5), ('A5', 1), ('G5', 1), ('Eb5', 1.5), ('G5', .5), ('F5', 1), ('Eb5', 1), ('F#5', 1), ('A5', 1), ('C6', 1), ('A5', 1), ('G5', 4)]
    fl.seq(4, 0, P1, 96, glide=True)
    S1 = [('G4', .5), ('Bb4', .5), ('D5', .5), ('G5', .5), ('F5', 1), ('D5', 1), ('C5', .5), ('Eb5', .5), ('G5', 1), ('F5', .5), ('Eb5', .5), ('C5', 1), ('F4', .5), ('A4', .5), ('C5', .5), ('F5', .5), ('Eb5', 1), ('C5', 1), ('D5', 3), ('r', 1)]
    sit.seq(12, 0, S1, 92, glide=True); sit.seq(16, 0, S1[:12] + [('A4', .5), ('C5', .5), ('D5', 1), ('F#5', 2), ('G5', 4)], 92, glide=True)
    fl.seq(20, 0, P1, 96, glide=True)
    return s.render(rev_time=1.6)

# ===================================================================== ROAM NIGHT — "Raat ko Sahar" (dark lo-fi trap)
def roam_night():
    s = Song('roam_night', 72, 24)
    prog = ['Am', 'F', 'C', 'G'] * 2 + ['Dm', 'Am', 'F', 'E'] + ['Am', 'F', 'C', 'G'] + ['Dm', 'Am', 'F', 'E'] + ['Am', 'F', 'Dm', 'Am']
    ep = s.sf('rhodes', EP, lvl=-19, pan=-0.1, rev=0.35, dly=0.1, cc1=False)
    st = s.sf('strings', STR_SLOW, lvl=-24, rev=0.4, hpf=180, cc1=False, sc=0.25)
    sit = s.sf('sitar', SITAR, lvl=-17, pan=0.25, rev=0.3, dly=0.22)
    fl = s.sf('flute', SHAKU, lvl=-16, pan=-0.2, rev=0.35, dly=0.15)
    dr = s.drums('drums', K_808, lvl=-16, rev=0.08)
    b8 = s.syn('808', lvl=-16)
    for b, c in enumerate(prog):
        ns = ch(c, 4)
        ep.chord(b, 0, ns, 1.8, 66, strum=0.03); ep.chord(b, 2.5, ns, 1.3, 50, strum=0.03)
        st.chord(b, 0, ch(c, 3), 4, 58)
        if 4 <= b < 23:
            dr.n(b, 0, KICK, .2, 100); s.kick_at(b, 0)
            if b % 2: dr.n(b, 2.75, KICK, .2, 80); s.kick_at(b, 2.75)
            dr.n(b, 2, CLAP, .2, 96)
            for k in range(8): dr.n(b, k * .5 + (0.05 if k % 2 else 0), CHH, .1, 58 if k % 2 else 70)
            if b % 4 == 3:
                for j in range(6): dr.n(b, 3.5 + j / 12, CHH, .05, 50 + j * 4)
            bass808(b8, s, b, 0, root(c, 1), 2.6, 0.9); bass808(b8, s, b, 2.75 if b % 2 else 3, root(c, 1) + (7 if b % 4 == 1 else 0), 1.0, 0.7)
    S1 = [('E5', 3), ('D5', .5), ('C5', .5), ('C5', 2), ('A4', 2), ('G4', 1.5), ('A4', .5), ('C5', 1), ('E5', 1), ('D5', 4)]
    S2 = [('A5', 2), ('G5', 1), ('E5', 1), ('F5', 2), ('E5', 1), ('C5', 1), ('E5', 1.5), ('D5', .5), ('C5', 1), ('G4', 1), ('B4', 3), ('r', 1)]
    F1 = [('D5', 1.5), ('E5', .5), ('F5', 2), ('E5', 1), ('C5', 1), ('A4', 2), ('C5', 1), ('D5', 1), ('F5', 1), ('A5', 1), ('G#5', 3), ('r', 1)]
    sit.seq(4, 0, S1, 90, glide=True); fl.seq(8, 0, F1, 90, glide=True); sit.seq(12, 0, S2, 90, glide=True); fl.seq(16, 0, up(F1, 0)[:8] + [('B4', 2), ('G#4', 2)], 88, glide=True)
    sit.seq(20, 0, [('E5', 2), ('C5', 2), ('C5', 2), ('A4', 2), ('D5', 2), ('C5', 1), ('B4', 1), ('A4', 4)], 86, glide=True)
    return s.render(rev_time=2.6, crackle=0.25, master_lp=9000)

# ===================================================================== MISSION — "Plan Bana" (tense half-time trap)
def mission():
    s = Song('mission', 140, 32, loop=True)
    prog = ['Em', 'Em', 'C', 'B'] * 2 + ['Am', 'Em', 'F', 'B'] * 2 + ['Em', 'C', 'Am', 'B'] * 4
    pz = s.sf('pizz', PIZZ, lvl=-18, pan=-0.2, rev=0.2, cc1=False)
    lo = s.sf('lowstr', STR_TREM, lvl=-22, rev=0.3, cc1=False, sc=0.2)
    pn = s.sf('piano', PIANO, lvl=-19, pan=0.25, rev=0.35, dly=0.2, cc1=False)
    fid = s.sf('fiddle', FIDDLE, lvl=-18, pan=-0.1, rev=0.3)
    dr = s.drums('drums', K_808, lvl=-15, rev=0.06)
    tk = s.drums('taiko', K_STD, lvl=-20, rev=0.2)
    b8 = s.syn('808', lvl=-15)
    fx = s.syn('fx', lvl=-22, rev=0.3)
    for b, c in enumerate(prog):
        ns = ch(c, 3); r = ns[0]
        for k in range(8): pz.n(b, k * .5, [r, ns[2], r + 12, ns[1] + 12][k % 4] + (12 if b >= 16 and k % 2 else 0), .4, 88 if k % 2 == 0 else 70)
        lo.chord(b, 0, [r - 12, r], 4, 70)
        if b >= 4:
            for k in range(8 if b < 16 else 16): dr.n(b, k * (.5 if b < 16 else .25), CHH, .05, 60 if k % 2 else 76)
            if b % 4 == 3 and b >= 8:
                for j in range(8): dr.n(b, 3 + j / 8, CHH, .04, 50 + j * 5)
        if b >= 8:
            dr.n(b, 0, KICK, .2, 110); s.kick_at(b, 0); dr.n(b, 2, SNARE, .2, 104)
            if b % 2: dr.n(b, 3.25, KICK, .2, 90); s.kick_at(b, 3.25)
            bass808(b8, s, b, 0, root(c, 1) if root(c, 1) < mnum('G#1') else root(c, 1) - 12, 1.8, 0.95)
            if b % 2: bass808(b8, s, b, 3.25, root(c, 1) if root(c, 1) < mnum('G#1') else root(c, 1) - 12, 0.7, 0.8)
            if b % 4 == 0: tk.n(b, 0, 41, .5, 100); tk.n(b, 1.5, 43, .5, 80)
    motif = [('B5', 1), ('C6', .5), ('B5', .5), ('E5', 2)]
    for b in range(4, 32, 2): pn.seq(b, 0, motif if b % 8 != 6 else [('G5', 1), ('F#5', .5), ('E5', .5), ('D#5', 2)], 76)
    M = [('E5', 1), ('F5', .5), ('E5', .5), ('B4', 2), ('E5', 1), ('G5', 1), ('F#5', 2), ('E5', 1), ('D5', .5), ('C5', .5), ('E5', 2), ('D#5', 3), ('r', 1)]
    fid.seq(16, 0, M, 92, glide=True); fid.seq(20, 0, [('A4', 1), ('C5', 1), ('E5', 2), ('B4', 2), ('E5', 2), ('F5', 1.5), ('E5', .5), ('C5', 2), ('D#5', 4)], 92, glide=True)
    fid.seq(24, 0, up(M, 12), 96, glide=True); fid.seq(28, 0, [('E6', 2), ('D6', 1), ('C6', 1), ('B5', 2), ('G5', 2), ('A5', 2), ('C6', 2), ('B5', 4)], 96, glide=True)
    fx.add(riser(s.sec(0, 8), .7), 6); fx.add(impact(.7), 8); fx.add(riser(s.sec(0, 8), .7), 14); fx.add(impact(.7), 16)
    return s.render(rev_time=1.7)

# ===================================================================== ACTION — "Gang War" (drill / trap)
def action():
    s = Song('action', 144, 32, loop=True)
    prog = ['Cm', 'Ab', 'Fm', 'G'] * 4 + ['Fm', 'Cm', 'Ab', 'G'] * 2 + ['Cm', 'Ab', 'Fm', 'G'] * 2
    br = s.sf('brass', BRASS, lvl=-16, rev=0.2, cc1=False, sc=0.15)
    she = s.sf('shenai', SHENAI, lvl=-15, pan=0.15, rev=0.2)
    trem = s.sf('strings', STR_FAST, lvl=-21, rev=0.3, cc1=False, sc=0.25, hpf=150)
    dr = s.drums('drums', K_808, lvl=-13, rev=0.05)
    tk = s.drums('taiko', K_ROOM, lvl=-17, rev=0.15)
    ta = s.sf('taiko2', TAIKO, lvl=-19, rev=0.2, cc1=False)
    b8 = s.syn('808', lvl=-13)
    fx = s.syn('fx', lvl=-21, rev=0.3)
    prev = None
    for b, c in enumerate(prog):
        ns = ch(c, 4); r = root(c, 1); r = r - 12 if r > mnum('A1') else r
        trem.chord(b, 0, ch(c, 3), 4, 74)
        ta.n(b, 0, 'C2', .5, 110); ta.n(b, 2.5, 'C2', .5, 90)
        if b % 4 == 3:
            for k in range(4): tk.n(b, 3 + k * .25, [50, 48, 45, 43][k], .2, 90 + k * 8)
        if b >= 4:
            for pos in (0, 1.5) + ((2.75,) if b % 2 else (3.0,)): dr.n(b, pos, KICK, .2, 120); s.kick_at(b, pos)
            dr.n(b, 2, SNARE, .2, 116); dr.n(b, 2, CLAP, .2, 90)
            k = 0; p = 0.0
            pat = [.25, .25, .5, .25, .25, (1 / 6), (1 / 6), (1 / 6), .5, .25, .25, .25, .25] if b % 2 else [.25] * 16
            for d in pat:
                if p >= 4: break
                dr.n(b, p, CHH, .04, 70 if k % 2 else 84); p += d; k += 1
            for pos, d, gl in ((0, 1.2, prev), (1.5, .9, None), (2.75 if b % 2 else 3.0, .9, r + 12 if b % 4 == 1 else None)):
                bass808(b8, s, b, pos, r, d, 1.0, glide=gl, drive=2.6)
            prev = r
        if b >= 8:
            br.chord(b, 0, ns, .4, 110); br.chord(b, 1.5, ns, .35, 96)
            if b % 2: br.chord(b, 3, ns, .3, 100)
    R = [('C5', .5), ('C5', .5), ('Eb5', .5), ('D5', .5), ('C5', 1), ('G4', 1), ('Ab4', .5), ('C5', .5), ('Eb5', .5), ('F5', .5), ('Eb5', 1), ('C5', 1),
         ('F4', .5), ('Ab4', .5), ('C5', .5), ('Eb5', .5), ('D5', 1), ('C5', 1), ('B4', 1.5), ('C5', .5), ('D5', .5), ('F5', .5), ('D5', 1)]
    for st_ in (8, 12, 24, 28): she.seq(st_, 0, R, 104, glide=True)
    L = [('Ab5', 2), ('G5', 1), ('F5', 1), ('G5', 2), ('Eb5', 2), ('C6', 2), ('Bb5', 1), ('Ab5', 1), ('B5', 4), ('F5', 2), ('Ab5', 2), ('G5', 2), ('C6', 2), ('Ab5', 2), ('G5', 1), ('F5', 1), ('G5', 4)]
    she.seq(16, 0, L, 108, glide=True)
    for b in (7, 15, 23): fx.add(riser(s.sec(0, 4), .8), b)
    for b in (8, 16, 24): fx.add(impact(.8), b)
    return s.render(rev_time=1.4, sat=0.3)

# ===================================================================== STINGERS
def win():
    s = Song('win', 120, 2, tail=3.0)
    sit = s.sf('sitar', SITAR, lvl=-15, rev=0.3); br = s.sf('brass', BRASS, lvl=-15, rev=0.35, cc1=False)
    dr = s.drums('drums', K_POWER, lvl=-14, rev=0.25); b8 = s.syn('808', lvl=-15)
    sit.seq(0, 0, [('A4', .25), ('D5', .25), ('F#5', .25), ('A5', .25), ('D6', 3)], 104, glide=True)
    br.chord(0, 1, ch('D', 4) + [mnum('D5')], 3, 112); dr.n(0, 1, KICK, .3, 120); dr.n(0, 1, CRASH, 2, 110); bass808(b8, s, 0, 1, 'D1', 3, 1)
    return s.render(rev_time=2.4, target_rms_db=-18)

def fail():
    s = Song('fail', 70, 1, tail=3.5)
    st = s.sf('strings', STR_SLOW, lvl=-17, rev=0.4, cc1=False); fid = s.sf('fiddle', FIDDLE, lvl=-16, rev=0.4)
    tp = s.sf('timp', TIMP, lvl=-15, rev=0.3, cc1=False); b8 = s.syn('808', lvl=-16)
    st.chord(0, 0, ch('Dm', 2) + [mnum('F3'), mnum('A3')], 3.5, 90); fid.n(0, 0, 'A4', 3.0, 96, glide='D5'); tp.n(0, 0, 'D2', 1, 120); bass808(b8, s, 0, 0, 'D1', 3, 1, glide='D2')
    return s.render(rev_time=2.8, target_rms_db=-19)

# ===================================================================== RADIO: LOK DOHORI FM (6/8 jhyaure, acoustic)
def radio_lok():
    s = Song('radio_lok', 300, 96, bpb=6)          # tempo counts eighth notes
    lineA = ['C', 'F', 'G', 'C']; lineB = ['Am', 'F', 'G', 'G']
    form = (['C', 'C', 'F', 'F', 'G', 'G', 'C', 'C'] + (lineA * 2 + lineB + lineA) * 2 + ['C', 'F', 'G', 'C'] * 2 + (lineA * 2 + lineB + lineA) * 2 + lineA * 2 + lineB + lineA + lineA * 3 + ['G', 'C', 'C', 'C'])[:96]
    hm = s.sf('harmonium', ACCORD, lvl=-21, pan=-0.2, rev=0.15, cc1=False, legato=0.8)
    fl = s.sf('flute', FLUTE, lvl=-14, pan=0.15, rev=0.22, dly=0.08)
    fid = s.sf('sarangi', FIDDLE, lvl=-15, pan=-0.15, rev=0.22)
    md_ = s.sf('mandolin', MANDO, bank=16, lvl=-20, pan=0.35, rev=0.15, cc1=False)
    bs = s.sf('bass', ABASS, lvl=-16, cc1=False)
    md = s.drums('madal', K_STD, lvl=-15, pan=0.1, rev=0.1, human=0.004)
    for b, c in enumerate(form):
        ns = ch(c, 4)
        for pos, d, v in ((0, 2, 84), (2, 1, 62), (3, 2, 80), (5, 1, 60)): hm.chord(b, pos, ns, d, v)
        if b < 94:
            bs.n(b, 0, ch(c, 2)[0], 2, 94); bs.n(b, 3, ch(c, 2)[2], 2, 80)
        if 2 <= b < 94:
            madal(md, b, 'jhyaure', 1.0)
            if b % 8 == 7:
                for k in range(6): md.n(b, 3 + k * .5, [HCONGA, HCONGA_M, LCONGA][k % 3], .2, 70 + k * 8)
        if 40 <= b < 48 or b >= 80:
            for i, m in enumerate([ns[0], ns[1], ns[2], ns[0] + 12, ns[2], ns[1]]): md_.n(b, i, m, .9, 78 if i % 3 == 0 else 62)
    hm.chord(94, 0, ch('C', 4), 6, 90); md.n(94, 0, LCONGA, .3, 115)
    A1 = [('E5', 2), ('G5', 1), ('A5', 2), ('G5', 1), ('A5', 2), ('C6', 1), ('A5', 2), ('G5', 1), ('G5', 2), ('E5', 1), ('D5', 2), ('E5', 1), ('C5', 4), ('r', 2)]
    A2 = [('E5', 2), ('G5', 1), ('A5', 2), ('C6', 1), ('D6', 2), ('C6', 1), ('A5', 2), ('G5', 1), ('E5', 2), ('G5', 1), ('D5', 2), ('B4', 1), ('C5', 4), ('r', 2)]
    Bm = [('A5', 2), ('A5', 1), ('G5', 2), ('E5', 1), ('F5', 2), ('A5', 1), ('G5', 2), ('F5', 1), ('E5', 2), ('D5', 1), ('G5', 2), ('A5', 1), ('G5', 4), ('r', 2)]
    A3 = A1[:12] + [('C5', 2), ('D5', 1), ('C5', 3)]
    verse = A1 + A2 + Bm + A3
    fl.seq(4, 0, [('G5', 2), ('A5', 1), ('G5', 2), ('E5', 1), ('D5', 3), ('C5', 3), ('D5', 2), ('E5', 1), ('G5', 2), ('E5', 1), ('C5', 6)], 96, glide=True)
    fl.seq(8, 0, verse, 100, glide=True)
    fid.seq(24, 0, up(A1, -12) + up(A2, -12) + Bm + up(A3, -12), 96, glide=True)
    fl.seq(48, 0, verse, 100, glide=True)
    pos = 64 * 6
    for i, ph in enumerate((A1, A2, Bm, A3)):
        h = len(ph) // 2
        used = fl.seq(0, pos, ph[:h], 100, glide=True)
        fid.seq(0, pos + used, up(ph[h:], -12) if i != 2 else ph[h:], 96, glide=True); pos += 24
    fl.seq(80, 0, verse, 100, glide=True); fid.seq(80, 0, up(A1 + A2, -12) + Bm + up(A3, -12), 70, glide=True)
    return s.render(rev_time=1.5)

# ===================================================================== RADIO: CHILL KATHMANDU (lo-fi)
def radio_lofi():
    s = Song('radio_lofi', 80, 40)
    V = {'Dm9': ['F4', 'A4', 'C5', 'E5'], 'G13': ['F4', 'B4', 'E5', 'A5'], 'Cmaj9': ['E4', 'G4', 'B4', 'D5'], 'A7b9': ['G4', 'C#5', 'E5', 'Bb5']}
    R = {'Dm9': 'D2', 'G13': 'G1', 'Cmaj9': 'C2', 'A7b9': 'A1'}
    prog = ['Dm9', 'G13', 'Cmaj9', 'A7b9'] * 10
    ep = s.sf('rhodes', EP, lvl=-17, pan=-0.1, rev=0.25, dly=0.08, cc1=False)
    gt = s.sf('guitar', NYLON, lvl=-20, pan=0.35, rev=0.2, dly=0.15)
    bs = s.sf('bass', ABASS, lvl=-15, cc1=False, legato=0.8)
    fl = s.sf('flute', FLUTE, lvl=-16, pan=0.15, rev=0.3, dly=0.15)
    dr = s.drums('drums', K_ROOM, lvl=-15, rev=0.06)
    sw = 0.09
    for b, c in enumerate(prog):
        drums = 4 <= b < 32 or 36 <= b < 39
        for pos, v in ((0, 70), (1.5 + sw, 52), (2.5 + sw, 58)) if b % 2 == 0 else ((0, 70), (2 + sw, 52), (3.5 + sw, 46)): ep.chord(b, pos, V[c], 1.4, v, strum=0.02)
        if drums or b >= 39:
            bs.n(b, 0, R[c], 1.6, 96); bs.n(b, 2.5 + sw, R[c], .9, 80)
        if drums:
            for pos in (0, 1.75 + sw / 2, 2.5 + sw): dr.n(b, pos, KICK, .2, 96)
            dr.n(b, 1, SNARE, .2, 92); dr.n(b, 3, SNARE, .2, 96); dr.n(b, 3.75 + sw / 2, RIM, .1, 50)
            for k in range(8): dr.n(b, k * .5 + (sw if k % 2 else 0), CHH, .1, 62 if k % 2 == 0 else 48)
        if 16 <= b < 24:
            ns = [mnum(n) for n in V[c]]
            for k in range(6): gt.n(b, k * .66 + .1, ns[(k * 2 + b) % 4], .9, 74)
    L1 = [('A5', 1), ('C6', .5), ('A5', .5), ('G5', 1), ('F5', 1), ('E5', 1.5), ('D5', .5), ('F5', 1), ('G5', 1), ('E5', 2), ('D5', 1), ('C5', 1), ('C#5', 2), ('E5', 1), ('G5', 1)]
    L2 = [('D6', 1), ('C6', .5), ('A5', .5), ('C6', 1), ('A5', 1), ('G5', 2), ('F5', 1), ('D5', 1), ('E5', 1), ('G5', 1), ('B5', 1), ('A5', 1), ('A5', 1.5), ('G5', .5), ('E5', 1), ('C#5', 1)]
    for st_ in (8, 24): fl.seq(st_, 0, L1 + L2 + L1 + L2, 90, glide=True)
    return s.render(rev_time=2.0, crackle=0.5, master_lp=7000, target_rms_db=-20)

# ===================================================================== RADIO: MAHANAGAR BEATS (club, with a sitar drop)
def radio_edm():
    s = Song('radio_edm', 124, 64)
    prog = ['Am', 'F', 'C', 'G'] * 16
    lead = [('A5', .5), ('C6', .5), ('E6', .5), ('D6', .5), ('C6', .5), ('A5', .5), ('G5', .5), ('A5', .5), ('C6', .5), ('A5', .5), ('C6', .5), ('D6', .5), ('E6', 1), ('D6', .5), ('C6', .5),
            ('E6', .5), ('G6', .5), ('E6', .5), ('D6', .5), ('C6', .5), ('D6', .5), ('E6', .5), ('G6', .5), ('D6', 1.5), ('C6', .5), ('D6', 1), ('G5', 1),
            ('A5', .5), ('C6', .5), ('E6', .5), ('D6', .5), ('C6', .5), ('A5', .5), ('C6', .5), ('D6', .5), ('E6', .5), ('D6', .5), ('C6', .5), ('A5', .5), ('C6', 1), ('A5', .5), ('G5', .5),
            ('G5', .5), ('A5', .5), ('C6', .5), ('E6', .5), ('D6', .5), ('C6', .5), ('D6', .5), ('E6', .5), ('D6', 2), ('r', 2)]
    pad = s.sf('pad', WPAD, lvl=-22, rev=0.4, cc1=False, sc=0.5)
    saw = s.sf('saw', 81, bank=11, lvl=-18, rev=0.25, cc1=False, sc=0.4, legato=0.6)
    ld = s.sf('lead', SAWL, bank=12, lvl=-16, pan=0.05, rev=0.2, dly=0.2, cc1=False)
    sit = s.sf('sitar', SITAR, lvl=-15, pan=-0.1, rev=0.25, dly=0.15)
    dr = s.drums('drums', K_DANCE, lvl=-13, rev=0.05, human=0)
    b8 = s.syn('bass', lvl=-15, sc=0.6)
    fx = s.syn('fx', lvl=-21, rev=0.3)
    for b, c in enumerate(prog):
        sec = 'intro' if b < 8 else 'build' if b < 16 else 'drop' if b < 32 else 'break' if b < 40 else 'drop' if b < 56 else 'outro'
        ns = ch(c, 4); r = root(c, 2)
        if sec in ('intro', 'build', 'break', 'outro'): pad.chord(b, 0, ch(c, 3), 4, 80)
        if sec in ('build', 'drop', 'outro') or (sec == 'intro' and b >= 4):
            vel = 120 if sec != 'outro' else max(50, 120 - (b - 56) * 9)
            for p in range(4): dr.n(b, p, KICK, .2, vel); s.kick_at(b, p)
            for p in range(4): dr.n(b, p + .5, OHH if sec == 'drop' else CHH, .1, vel - 30)
        if sec in ('build', 'drop'):
            dr.n(b, 1, CLAP, .2, 100); dr.n(b, 3, CLAP, .2, 104)
            for p in range(4): b8.add(eight08(440 * 2 ** ((r - 69) / 12), s.sec(0, .4), .9, drive=2.2, decay=0.2), b, p + .5)
        if sec == 'drop':
            for k in range(16): dr.n(b, k * .25, CHH, .05, 60 if k % 2 else 72)
            for p, d in ((0, .5), (.75, .5), (1.5, .5), (2.5, .5), (3, .25), (3.5, .5)): saw.chord(b, p, ns, d, 100)
        if sec == 'break' and b >= 36:
            n_ = (b - 35) * 4
            for k in range(n_): dr.n(b, k * 4 / n_, SNARE, .1, 60 + (b - 36) * 15)
    for st_ in (8, 16, 24, 40, 48): ld.seq(st_, 0, lead, 100 if st_ != 8 else 76)
    for st_ in (24, 48): sit.seq(st_, 0, up(lead, -12), 100, glide=True)
    sit.seq(32, 0, [('E5', 2), ('D5', 1), ('C5', 1), ('A4', 4), ('C5', 2), ('D5', 1), ('E5', 1), ('G5', 2), ('E5', 2), ('A5', 3), ('G5', 1), ('E5', 2), ('D5', 2), ('C5', 2), ('D5', 2), ('E5', 4)], 96, glide=True)
    for b in (14, 36): fx.add(riser(s.sec(0, 8), .8), b)
    for b in (16, 40): fx.add(impact(.8), b)
    return s.render(rev_time=1.8)

TRACKS = {'theme': theme, 'roam_day': roam_day, 'roam_night': roam_night, 'mission': mission, 'action': action, 'win': win, 'fail': fail,
          'radio_lok': radio_lok, 'radio_lofi': radio_lofi, 'radio_edm': radio_edm}
LOOP = {'theme', 'mission', 'action'}

if __name__ == '__main__':
    names = sys.argv[1:] or list(TRACKS)
    mp = f'{OUT}/tracks.json'; meta = json.load(open(mp)) if os.path.exists(mp) else {}
    for nme in names:
        total, loop = TRACKS[nme]()
        meta[nme] = {'file': f'{nme}.mp3', 'len': round(total, 3), 'loop': round(loop, 3) if loop else None}
    json.dump(meta, open(mp, 'w'), indent=1)
