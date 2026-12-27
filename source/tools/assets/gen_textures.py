# MAHANAGAR PBR texture library (procedural fallback; photo-scanned CC0 sets replace these when available).
# Writes assets/tex/<name>_albedo.jpg, <name>_normal.jpg, <name>_orm.jpg (R = AO, G = roughness, B = metalness)
# and HD facade atlases assets/tex/facade_<kind>_{albedo,normal,orm,emissive}.jpg. All tileable.
import os, sys, numpy as np, cv2
OUT = os.path.join(os.path.dirname(__file__), '..', '..', 'assets', 'tex'); os.makedirs(OUT, exist_ok=True)
N = 1024
R = np.random.default_rng(42)

def noise(size, cells, seed=None, octaves=4, persist=0.5):
    """tileable value noise in [0,1]"""
    rg = np.random.default_rng(seed) if seed is not None else R
    acc = np.zeros((size, size), np.float32); amp = 1.0; tot = 0
    for o in range(octaves):
        n = max(2, int(cells * 2 ** o)); g = rg.random((n, n)).astype(np.float32)
        gp = np.pad(g, 3, mode='wrap'); f = size / n
        up = cv2.resize(gp, (int(round((n + 6) * f)), int(round((n + 6) * f))), interpolation=cv2.INTER_CUBIC)
        o3 = int(round(3 * f)); up = up[o3:o3 + size, o3:o3 + size]
        if up.shape != (size, size): up = cv2.resize(up, (size, size))
        acc += up * amp; tot += amp; amp *= persist
    acc /= tot; acc -= acc.min(); acc /= max(1e-6, acc.max()); return acc

def blurw(x, s):  # wrap-around gaussian blur
    p = int(s * 3) + 1; xp = np.pad(x, ((p, p), (p, p)) + ((0, 0),) * (x.ndim - 2), mode='wrap')
    return cv2.GaussianBlur(xp, (0, 0), s)[p:-p, p:-p]

def normal_from_height(h, strength):
    dx = (np.roll(h, -1, 1) - np.roll(h, 1, 1)) * strength; dy = (np.roll(h, -1, 0) - np.roll(h, 1, 0)) * strength
    n = np.dstack([-dx, dy, np.ones_like(h)]); n /= np.linalg.norm(n, axis=2, keepdims=True)
    return ((n * 0.5 + 0.5) * 255).astype(np.uint8)

def ao_from_height(h, s=6, k=3.0):
    return np.clip(1 - np.maximum(0, blurw(h, s) - h) * k, 0, 1)

def save(name, albedo, height, rough, metal=None, nstr=4.0, ao=None, emissive=None):
    alb = np.clip(albedo * 255, 0, 255).astype(np.uint8)[..., ::-1]
    cv2.imwrite(f'{OUT}/{name}_albedo.jpg', alb, [cv2.IMWRITE_JPEG_QUALITY, 90])
    nrm = normal_from_height(height.astype(np.float32), nstr)[..., ::-1]
    cv2.imwrite(f'{OUT}/{name}_normal.jpg', nrm, [cv2.IMWRITE_JPEG_QUALITY, 92])
    ao = ao_from_height(height) if ao is None else ao
    rough = np.broadcast_to(np.asarray(rough, np.float32), height.shape)
    orm = np.dstack([ao, rough, metal if metal is not None else np.zeros_like(rough)])
    cv2.imwrite(f'{OUT}/{name}_orm.jpg', np.clip(orm * 255, 0, 255).astype(np.uint8)[..., ::-1], [cv2.IMWRITE_JPEG_QUALITY, 90])
    if emissive is not None: cv2.imwrite(f'{OUT}/{name}_emissive.jpg', np.clip(emissive * 255, 0, 255).astype(np.uint8)[..., ::-1], [cv2.IMWRITE_JPEG_QUALITY, 88])
    print(name, flush=True)

def tint(gray, rgb): return gray[..., None] * np.array(rgb, np.float32)[None, None]
yy, xx = np.mgrid[0:N, 0:N].astype(np.float32)

def bricks(rows, cols, mortar, jitter=0.0, size=N, offset=0.5):
    """returns (brick-id map, mortar mask 0..1 (1 = mortar), local u,v within brick)"""
    Y, X = np.mgrid[0:size, 0:size].astype(np.float32)
    rh = size / rows; r = np.floor(Y / rh); off = (r % 2) * offset * (size / cols)
    cw = size / cols; c = np.floor(((X + off) % size) / cw)
    lu = (((X + off) % size) % cw) / cw; lv = (Y % rh) / rh
    m = np.minimum(np.minimum(lu, 1 - lu) * cw, np.minimum(lv, 1 - lv) * rh)
    mask = np.clip(1 - (m - mortar) / 1.5, 0, 1)
    bid = (r * 131 + c * 17) % 997
    return bid, mask, lu, lv

def per_id(bid, rng_seed, lo, hi):
    rg = np.random.default_rng(rng_seed); tab = rg.uniform(lo, hi, 1000).astype(np.float32); return tab[bid.astype(int)]

# ------------------------------------------------------------------ materials
def asphalt():
    base = 0.22 + 0.06 * noise(N, 6, 1) + 0.05 * noise(N, 64, 2, 3)
    grit = (R.random((N, N)) ** 18).astype(np.float32); grit = blurw(grit, 0.7) * 3
    base = base + 0.25 * np.clip(grit, 0, 1) - 0.04 * (R.random((N, N)) > 0.985)
    crack = np.zeros((N, N), np.float32)
    for _ in range(7):
        pts = np.cumsum(R.normal(0, 9, (60, 2)), 0) + R.random(2) * N
        cv2.polylines(crack, [np.int32(pts % N)], False, 1.0, 1, cv2.LINE_AA)
    stain = noise(N, 3, 3) ** 3
    gray = np.clip(base - 0.12 * crack - 0.08 * stain, 0, 1)
    height = 0.5 * noise(N, 64, 4, 2) + 0.5 * np.clip(grit, 0, 1) - crack
    rough = np.clip(0.88 - 0.25 * stain + 0.05 * noise(N, 32, 5), 0, 1)
    save('asphalt', tint(gray, (1.0, 1.0, 1.02)), height, rough, nstr=3)

def paving():
    bid, mask, lu, lv = bricks(8, 8, 3, offset=0.0)
    v = per_id(bid, 1, 0.78, 1.0); n = noise(N, 24, 6, 3)
    stone = v * (0.62 + 0.25 * n); chip = (noise(N, 128, 7, 2) > 0.8) * 0.06
    gray = stone * (1 - mask) + mask * 0.32 - chip
    albedo = tint(gray, (1.0, 0.96, 0.9))
    height = (1 - mask) * (0.7 + 0.2 * n + 0.1 * per_id(bid, 2, 0, 1)) - chip
    rough = 0.75 + 0.2 * mask - 0.1 * noise(N, 4, 8, 2)
    save('paving', albedo, height, rough, nstr=5)

def brick_newari():  # thin red Newari bricks (dachi appa) with tight mortar
    bid, mask, lu, lv = bricks(34, 7, 1.6)
    hue = per_id(bid, 3, 0.0, 1.0); v = per_id(bid, 4, 0.75, 1.05); n = noise(N, 48, 9, 3)
    col = np.dstack([0.62 + 0.08 * hue, 0.25 + 0.06 * hue, 0.17 + 0.03 * hue]) * (v * (0.85 + 0.2 * n))[..., None]
    soot = noise(N, 3, 10) ** 2 * 0.35
    mort = np.array([0.55, 0.48, 0.42], np.float32)
    albedo = col * (1 - mask[..., None]) + mort * mask[..., None]; albedo *= (1 - soot[..., None])
    height = (1 - mask) * (0.8 + 0.15 * n)
    save('brick_newari', albedo, height, 0.82 + 0.12 * mask, nstr=4)

def plaster():
    n1 = noise(N, 8, 11); n2 = noise(N, 96, 12, 3)
    stain = np.clip(noise(N, 4, 13) - 0.55, 0, 1) * 1.6
    drips = blurw(((R.random((1, N)) > 0.985).astype(np.float32).repeat(N, 0) * (yy / N)), 2) * 0.6
    gray = 0.86 - 0.08 * n1 - 0.06 * n2 - 0.25 * stain - 0.15 * np.clip(drips, 0, 1)
    albedo = tint(np.clip(gray, 0, 1), (1.0, 0.97, 0.92))
    save('plaster', albedo, 0.6 * n2 + 0.3 * n1, 0.9 - 0.1 * stain, nstr=2.5)

def concrete():
    n = noise(N, 10, 14); pores = (R.random((N, N)) > 0.992).astype(np.float32); pores = blurw(pores, 0.8)
    lines = ((yy % (N / 4)) < 2).astype(np.float32) * 0.5
    gray = 0.6 + 0.12 * n - 0.3 * np.clip(pores * 4, 0, 1) - 0.05 * lines
    save('concrete', tint(gray, (1, 1, 1)), 0.5 * noise(N, 64, 15, 2) - pores * 2 - lines * 0.3, 0.9 - 0.05 * n, nstr=3)

def grass():
    blades = np.zeros((N, N), np.float32)
    for _ in range(26000):
        x, y = R.random(2) * N; l = 6 + R.random() * 12; a = -np.pi / 2 + R.normal(0, 0.35)
        cv2.line(blades, (int(x), int(y)), (int(x + np.cos(a) * l), int(y + np.sin(a) * l)), float(0.4 + 0.6 * R.random()), 1, cv2.LINE_AA)
    blades = blades[:N, :N]; blades = np.maximum(blades, np.roll(blades, N // 2, 0) * 0.0)
    patch = noise(N, 5, 16); dry = noise(N, 3, 17)
    g = np.clip(0.25 + 0.6 * blades, 0, 1)
    col = np.dstack([0.18 + 0.25 * dry, 0.36 + 0.12 * patch, 0.10 + 0.04 * dry]) * g[..., None] * 1.25
    soil = np.array([0.30, 0.24, 0.16], np.float32)
    k = np.clip(blades * 2.2, 0, 1)[..., None]; albedo = soil * (1 - k) + col * k
    save('grass', albedo, blades * 0.8 + 0.2 * patch, 0.95 - 0.05 * blades, nstr=3)

def dirt():
    n = noise(N, 6, 18); n2 = noise(N, 64, 19, 3)
    peb = np.zeros((N, N), np.float32)
    for _ in range(2600):
        x, y = R.integers(0, N, 2); r = int(2 + R.random() * 5); cv2.circle(peb, (int(x), int(y)), r, float(0.5 + 0.5 * R.random()), -1, cv2.LINE_AA)
    peb = blurw(peb, 1.0)
    col = np.dstack([0.42 + 0.1 * n, 0.32 + 0.07 * n, 0.22 + 0.04 * n]) * (0.8 + 0.3 * n2)[..., None]
    col = col * (1 - peb[..., None] * 0.6) + np.array([0.55, 0.52, 0.48]) * peb[..., None] * 0.6
    save('dirt', col, 0.5 * n2 + peb, 0.92 - 0.1 * peb, nstr=4)

def wood_carved():
    warp = noise(N, 4, 20) * 30; rings = np.sin((xx + warp) / N * np.pi * 60 + noise(N, 16, 21) * 6) * 0.5 + 0.5
    grain = noise(N, 128, 22, 2)
    v = 0.18 + 0.12 * rings + 0.06 * grain
    # carved lattice bands (Newari window motif)
    lat = ((np.abs(((xx + yy) % 64) - 32) < 3) | (np.abs(((xx - yy) % 64) - 32) < 3)).astype(np.float32)
    band = ((yy % 256) < 40).astype(np.float32)
    carve = blurw(lat * band, 1.2)
    albedo = np.dstack([v * 1.25, v * 0.82, v * 0.55]) * (1 - 0.45 * carve)[..., None]
    save('wood_carved', albedo, 0.4 * rings + 0.2 * grain - carve, 0.7 - 0.1 * rings, nstr=5)

def roof_tile():
    rows = 16; cols = 16; rh = N / rows; cw = N / cols
    r = np.floor(yy / rh); off = (r % 2) * cw / 2; u = (((xx + off) % N) % cw) / cw; v = (yy % rh) / rh
    curve = np.sin(u * np.pi)  # half-round clay tiles
    bid = (r * 31 + np.floor(((xx + off) % N) / cw) * 7) % 997
    tone = per_id(bid, 5, 0.75, 1.05); n = noise(N, 32, 23, 3)
    moss = np.clip(noise(N, 4, 24) - 0.6, 0, 1) * 2
    col = np.dstack([0.55, 0.24, 0.15]) * (tone * (0.7 + 0.3 * curve) * (0.85 + 0.2 * n))[..., None]
    col = col * (1 - moss[..., None]) + np.array([0.22, 0.28, 0.12]) * moss[..., None]
    shadow = np.clip(1 - v * 1.4, 0, 1) ** 3
    height = curve * 0.7 + (1 - v) * 0.3 - shadow * 0.4
    save('roof_tile', col * (1 - 0.35 * shadow[..., None]), height, 0.7 + 0.2 * moss, nstr=6)

def metal_roof():
    corr = np.sin(xx / N * np.pi * 2 * 24) * 0.5 + 0.5
    rust = np.clip(noise(N, 5, 25) - 0.5, 0, 1) * 2 * (0.5 + 0.5 * noise(N, 64, 26, 3))
    paint = np.array([0.18, 0.32, 0.5], np.float32)
    col = paint * (0.8 + 0.25 * corr)[..., None]; col = col * (1 - rust[..., None]) + np.array([0.45, 0.22, 0.1]) * rust[..., None]
    metal = np.clip(0.7 - rust, 0, 1); rough = 0.45 + 0.45 * rust
    save('metal_roof', col, corr + 0.1 * noise(N, 128, 27, 2), rough, metal, nstr=8)

def stone():
    bid, mask, lu, lv = bricks(6, 4, 5)
    v = per_id(bid, 6, 0.75, 1.0); n = noise(N, 16, 28, 4); n2 = noise(N, 128, 29, 2)
    gray = v * (0.55 + 0.3 * n) * (1 - mask * 0.5) + 0.05 * n2
    albedo = tint(gray, (0.95, 0.93, 0.88))
    save('stone', albedo, (1 - mask) * (0.6 + 0.3 * n) + 0.1 * n2, 0.85, nstr=5)

def water_normal():  # tileable wave normal map for rivers / puddles
    h = 0.6 * noise(N, 6, 30, 5, 0.55) + 0.4 * noise(N, 24, 31, 3)
    cv2.imwrite(f'{OUT}/water_normal.jpg', normal_from_height(h, 6)[..., ::-1], [cv2.IMWRITE_JPEG_QUALITY, 92]); print('water_normal')

# ------------------------------------------------------------------ facades (4x4 atlas, one window per cell)
def facade(kind):
    S = 1024; T = S // 4; A = np.ones((S, S, 3), np.float32); H = np.full((S, S), 0.5, np.float32)
    RO = np.full((S, S), 0.9, np.float32); ME = np.zeros((S, S), np.float32); E = np.zeros((S, S, 3), np.float32)
    rg = np.random.default_rng(7 if kind == 'modern' else 9)
    if kind == 'brick':
        bid, mask, _, _ = bricks(136, 28, 1.4, size=S)
        hue = per_id(bid, 3, 0, 1); v = per_id(bid, 4, 0.8, 1.05)
        A = np.dstack([0.95 + 0.05 * hue, 0.92 + 0.04 * hue, np.full_like(hue, 0.9)]) * v[..., None]  # near-white: vertex colour gives the brick tone
        A = A * (1 - mask[..., None] * 0.25); H = (1 - mask) * 0.6 + 0.2
    else:
        n = noise(S, 16, 40, 3); A = np.dstack([0.95, 0.94, 0.91]) * (0.94 + 0.06 * n)[..., None]; H = 0.5 + 0.1 * n
    def rect(arr, x0, y0, w, h, val): arr[y0:y0 + h, x0:x0 + w] = val
    for i in range(4):
        for j in range(4):
            x, y = i * T, j * T
            if kind == 'brick':   # carved wooden Newari window: frame, lattice, lintel
                fx, fy, fw, fh = x + 64, y + 52, 128, 150
                rect(A, fx - 10, fy - 14, fw + 20, 14, (0.28, 0.17, 0.1)); rect(H, fx - 10, fy - 14, fw + 20, 14, 0.95)
                rect(A, fx - 10, fy + fh, fw + 20, 12, (0.28, 0.17, 0.1)); rect(H, fx - 10, fy + fh, fw + 20, 12, 0.95)
                rect(A, fx, fy, fw, fh, (0.22, 0.13, 0.07)); rect(H, fx, fy, fw, fh, 0.75); rect(RO, fx - 10, fy - 14, fw + 20, fh + 26, 0.6)
                ly, lx = np.mgrid[0:fh, 0:fw]
                lat = ((np.abs(((lx + ly) % 20) - 10) < 2) | (np.abs(((lx - ly) % 20) - 10) < 2)).astype(np.float32)
                hole = 1 - lat
                A[fy:fy + fh, fx:fx + fw] = A[fy:fy + fh, fx:fx + fw] * (1 - hole[..., None] * 0.85)
                H[fy:fy + fh, fx:fx + fw] -= hole * 0.45
                if rg.random() < 0.35: E[fy:fy + fh, fx:fx + fw] = hole[..., None] * np.array([1.0, 0.68, 0.32])
            else:   # modern: aluminium frame, recessed glass, sill, optional curtains / AC unit
                fx, fy, fw, fh = x + 40, y + 48, 176, 144
                rect(A, fx, fy, fw, fh, (0.55, 0.58, 0.6)); rect(H, fx, fy, fw, fh, 0.85); rect(RO, fx, fy, fw, fh, 0.35); rect(ME, fx, fy, fw, fh, 0.9)
                gx, gy, gw, gh = fx + 8, fy + 8, fw - 16, fh - 16
                grad = np.linspace(0, 1, gh, dtype=np.float32)[:, None] * np.ones((1, gw), np.float32)
                glass = np.dstack([0.22 + 0.1 * grad, 0.28 + 0.1 * grad, 0.34 + 0.12 * grad])
                if rg.random() < 0.3: glass = glass * 0.4 + np.array([0.8, 0.76, 0.66]) * 0.6  # curtains
                A[gy:gy + gh, gx:gx + gw] = glass; rect(H, gx, gy, gw, gh, 0.25); rect(RO, gx, gy, gw, gh, 0.06); rect(ME, gx, gy, gw, gh, 0.0)
                rect(A, fx + fw // 2 - 3, gy, 6, gh, (0.55, 0.58, 0.6)); rect(H, fx + fw // 2 - 3, gy, 6, gh, 0.85)
                rect(A, fx - 10, fy + fh, fw + 20, 10, (0.82, 0.8, 0.76)); rect(H, fx - 10, fy + fh, fw + 20, 10, 0.95)
                stain = np.clip(1 - np.linspace(0, 1, 50)[:, None], 0, 1) * 0.12
                A[fy + fh + 10:fy + fh + 60, fx:fx + fw] *= (1 - stain[..., None])
                if rg.random() < 0.45: E[gy:gy + gh, gx:gx + gw] = np.array([1.0, 0.85, 0.6]) if rg.random() < 0.6 else np.array([0.75, 0.85, 1.0])
                if rg.random() < 0.18:  # AC unit under the window
                    rect(A, fx + fw - 70, fy + fh + 14, 60, 34, (0.86, 0.86, 0.84)); rect(H, fx + fw - 70, fy + fh + 14, 60, 34, 1.0)
    AO = ao_from_height(H, 5, 2.5)
    name = f'facade_{kind}'
    cv2.imwrite(f'{OUT}/{name}_albedo.jpg', np.clip(A * 255, 0, 255).astype(np.uint8)[..., ::-1], [cv2.IMWRITE_JPEG_QUALITY, 90])
    cv2.imwrite(f'{OUT}/{name}_normal.jpg', normal_from_height(H, 5)[..., ::-1], [cv2.IMWRITE_JPEG_QUALITY, 92])
    cv2.imwrite(f'{OUT}/{name}_orm.jpg', np.clip(np.dstack([AO, RO, ME]) * 255, 0, 255).astype(np.uint8)[..., ::-1], [cv2.IMWRITE_JPEG_QUALITY, 90])
    cv2.imwrite(f'{OUT}/{name}_emissive.jpg', np.clip(E * 255, 0, 255).astype(np.uint8)[..., ::-1], [cv2.IMWRITE_JPEG_QUALITY, 88])
    print(name, flush=True)

ALL = {'asphalt': asphalt, 'paving': paving, 'brick_newari': brick_newari, 'plaster': plaster, 'concrete': concrete, 'grass': grass, 'dirt': dirt,
       'wood_carved': wood_carved, 'roof_tile': roof_tile, 'metal_roof': metal_roof, 'stone': stone, 'water_normal': water_normal,
       'facade_modern': lambda: facade('modern'), 'facade_brick': lambda: facade('brick')}

# ------------------------------------------------------------------ more building personalities
def facade2(kind):
    S = 1024; T = S // 4
    rg = np.random.default_rng({'painted': 11, 'block': 12, 'apartment': 13, 'glass': 14, 'hospital': 15, 'industrial': 16, 'shop': 17}[kind])
    n = noise(S, 16, 50 + len(kind), 3); n2 = noise(S, 96, 60 + len(kind), 2)
    A = np.ones((S, S, 3), np.float32); H = np.full((S, S), 0.5, np.float32); RO = np.full((S, S), 0.9, np.float32); ME = np.zeros((S, S), np.float32); E = np.zeros((S, S, 3), np.float32)
    def rect(arr, x0, y0, w, h, val): arr[max(0, y0):y0 + h, max(0, x0):x0 + w] = val
    def window(x, y, w, h, frame=(0.55, 0.58, 0.6), fr=8, glass_dark=0.25, lit=0.4, grill=False, metal=0.8):
        rect(A, x, y, w, h, frame); rect(H, x, y, w, h, 0.8); rect(RO, x, y, w, h, 0.4); rect(ME, x, y, w, h, metal)
        gx, gy, gw, gh = x + fr, y + fr, w - 2 * fr, h - 2 * fr
        grad = np.linspace(0, 1, gh, dtype=np.float32)[:, None] * np.ones((1, gw), np.float32)
        A[gy:gy + gh, gx:gx + gw] = np.dstack([glass_dark * (0.8 + 0.4 * grad), glass_dark * (1 + 0.3 * grad), glass_dark * (1.15 + 0.35 * grad)])
        rect(H, gx, gy, gw, gh, 0.22); rect(RO, gx, gy, gw, gh, 0.06); rect(ME, gx, gy, gw, gh, 0.0)
        if grill:
            for k in range(gx + 10, gx + gw, 16): rect(A, k, gy, 3, gh, (0.12, 0.12, 0.12)); rect(H, k, gy, 3, gh, 0.9); rect(ME, k, gy, 3, gh, 0.9)
        if rg.random() < lit: E[gy:gy + gh, gx:gx + gw] = np.array([1.0, 0.82, 0.55]) if rg.random() < 0.7 else np.array([0.7, 0.85, 1.0])
    if kind == 'painted':      # Nepali painted plaster house: grilled windows, little shade hoods, stains
        A = np.dstack([np.full((S, S), 0.93)] * 3) * (0.93 + 0.07 * n)[..., None]; H = 0.5 + 0.08 * n2
        for i in range(4):
            for j in range(4):
                x, y = i * T, j * T
                window(x + 70, y + 70, 116, 120, frame=(0.85, 0.83, 0.8), fr=7, grill=True, metal=0.0)
                rect(A, x + 60, y + 52, 136, 14, (0.8, 0.78, 0.74)); rect(H, x + 60, y + 52, 136, 14, 1.0)   # concrete hood
                st = np.clip(1 - np.linspace(0, 1, 60)[:, None], 0, 1) * 0.16; A[y + 192:y + 252, x + 70:x + 186] *= (1 - st[..., None])
                if rg.random() < 0.2: rect(A, x + 196, y + 120, 24, 60, (0.25, 0.25, 0.26))   # electric meter box
    elif kind == 'block':      # unfinished concrete-block house (very common in Nepal)
        bid, mask, _, _ = bricks(64, 16, 1.8, size=S)
        v = per_id(bid, 21, 0.8, 1.0)
        A = np.dstack([np.full((S, S), 0.72)] * 3) * (v * (0.85 + 0.2 * n2))[..., None] * (1 - mask[..., None] * 0.35)
        H = (1 - mask) * 0.6 + 0.25 * n2
        for i in range(4):
            for j in range(4):
                x, y = i * T, j * T
                window(x + 72, y + 74, 112, 116, frame=(0.35, 0.3, 0.26), fr=6, grill=rg.random() < 0.7, metal=0.0, lit=0.3)
                rect(A, x + 66, y + 190, 124, 10, (0.6, 0.6, 0.58))   # cement sill
                if j == 0: rect(A, x, y + T - 18, T, 18, (0.62, 0.62, 0.6)); rect(H, x, y + T - 18, T, 18, 0.95)   # floor slab line
    elif kind == 'apartment':  # balconies with railings, sliding doors, AC units, laundry
        A = np.dstack([np.full((S, S), 0.94)] * 3) * (0.94 + 0.06 * n)[..., None]; H = 0.5 + 0.05 * n2
        for i in range(4):
            for j in range(4):
                x, y = i * T, j * T
                window(x + 28, y + 40, 200, 170, frame=(0.75, 0.76, 0.78), fr=6, lit=0.45)
                rect(A, x + 18, y + 150, 220, 8, (0.85, 0.85, 0.85)); rect(H, x + 18, y + 150, 220, 8, 1.0)
                for k in range(x + 22, x + 236, 12): rect(A, k, y + 158, 3, 62, (0.3, 0.3, 0.32)); rect(H, k, y + 158, 3, 62, 0.95); rect(ME, k, y + 158, 3, 62, 0.9)
                rect(A, x + 18, y + 218, 220, 10, (0.8, 0.8, 0.8)); rect(H, x + 18, y + 218, 220, 10, 1.0)    # balcony slab
                if rg.random() < 0.3: rect(A, x + 160, y + 168, 56, 40, (0.86, 0.86, 0.84)); rect(H, x + 160, y + 168, 56, 40, 1.0)   # AC unit
                if rg.random() < 0.25:   # laundry
                    for k in range(5): c = rg.random(3) * 0.7 + 0.2; rect(A, x + 40 + k * 22, y + 160, 16, 30, tuple(c)); rect(H, x + 40 + k * 22, y + 160, 16, 30, 0.9)
    elif kind == 'glass':      # curtain wall office tower
        A = np.zeros((S, S, 3), np.float32); H[:] = 0.3; RO[:] = 0.05; ME[:] = 0.0
        grad = (np.linspace(0, 1, S, dtype=np.float32)[:, None] * np.ones((1, S), np.float32))
        A[:] = np.dstack([0.16 + 0.08 * grad, 0.24 + 0.1 * grad, 0.3 + 0.12 * grad]) * (0.9 + 0.2 * n2)[..., None]
        for k in range(0, S, 64): rect(A, k, 0, 6, S, (0.6, 0.62, 0.64)); rect(H, k, 0, 6, S, 0.85); rect(RO, k, 0, 6, S, 0.35); rect(ME, k, 0, 6, S, 1.0)
        for k in range(0, S, T): rect(A, 0, k, S, 18, (0.55, 0.57, 0.6)); rect(H, 0, k, S, 18, 0.9); rect(RO, 0, k, S, 18, 0.35); rect(ME, 0, k, S, 18, 1.0)
        for i in range(16):
            for j in range(4):
                if rg.random() < 0.4: E[j * T + 20:(j + 1) * T, i * 64 + 6:(i + 1) * 64] = np.array([0.9, 0.95, 1.0]) * (0.6 + 0.4 * rg.random())
    elif kind == 'hospital':   # white tiles, ribbon windows
        tile = ((np.mgrid[0:S, 0:S][0] % 32 < 2) | (np.mgrid[0:S, 0:S][1] % 32 < 2)).astype(np.float32)
        A = np.dstack([np.full((S, S), 0.95)] * 3) * (1 - tile[..., None] * 0.08); H = 0.55 - tile * 0.2; RO[:] = 0.5
        for j in range(4):
            y = j * T
            for i in range(4): window(i * T + 12, y + 70, T - 24, 110, frame=(0.8, 0.82, 0.85), fr=6, glass_dark=0.3, lit=0.6)
            rect(A, 0, y + 196, S, 14, (0.28, 0.45, 0.7)); rect(H, 0, y + 196, S, 14, 0.9)    # blue band
    elif kind == 'industrial': # corrugated metal siding, high strip windows
        corr = np.sin(np.mgrid[0:S, 0:S][1] / S * np.pi * 2 * 96) * 0.5 + 0.5
        rust = np.clip(noise(S, 6, 70) - 0.55, 0, 1) * 2
        A = np.dstack([np.full((S, S), 0.82)] * 3) * (0.85 + 0.2 * corr)[..., None]
        A = A * (1 - rust[..., None]) + np.array([0.45, 0.25, 0.12]) * rust[..., None]; H = corr * 0.8; RO = 0.5 + 0.4 * rust; ME = np.clip(0.75 - rust, 0, 1)
        for i in range(4):
            for j in range(4):
                if j % 2 == 0: window(i * T + 20, j * T + 30, T - 40, 60, frame=(0.4, 0.42, 0.44), fr=5, glass_dark=0.35, lit=0.25)
    elif kind == 'shop':       # ground-floor shops: rolling shutters, open fronts, small signboards
        A = np.dstack([np.full((S, S), 0.9)] * 3) * (0.9 + 0.1 * n)[..., None]
        for i in range(4):
            for j in range(4):
                x, y = i * T, j * T
                rect(A, x + 14, y + 40, T - 28, T - 40, (0.2, 0.2, 0.2)); rect(H, x + 14, y + 40, T - 28, T - 40, 0.3)
                if rg.random() < 0.45:   # shutter down
                    for k in range(y + 44, y + T, 8): rect(A, x + 18, k, T - 36, 6, (0.55, 0.57, 0.58)); rect(H, x + 18, k, T - 36, 6, 0.7); rect(ME, x + 18, k, T - 36, 6, 0.8); rect(RO, x + 18, k, T - 36, 6, 0.45)
                else:                    # open: lit interior with goods on shelves
                    rect(A, x + 18, y + 44, T - 36, T - 48, (0.42, 0.36, 0.28))
                    for k in range(3):
                        for m in range(8): c = rg.random(3) * 0.6 + 0.3; rect(A, x + 26 + m * 25, y + 70 + k * 48, 18, 30, tuple(c))
                    E[y + 44:y + T, x + 18:x + T - 18] = np.array([1.0, 0.85, 0.6]) * 0.7
                c = rg.random(3) * 0.5 + 0.2; rect(A, x + 10, y + 6, T - 20, 30, tuple(c)); rect(H, x + 10, y + 6, T - 20, 30, 0.9)   # signboard
    AO = ao_from_height(H, 5, 2.5)
    name = f'facade_{kind}'
    cv2.imwrite(f'{OUT}/{name}_albedo.jpg', np.clip(A * 255, 0, 255).astype(np.uint8)[..., ::-1], [cv2.IMWRITE_JPEG_QUALITY, 90])
    cv2.imwrite(f'{OUT}/{name}_normal.jpg', normal_from_height(H.astype(np.float32), 5)[..., ::-1], [cv2.IMWRITE_JPEG_QUALITY, 92])
    cv2.imwrite(f'{OUT}/{name}_orm.jpg', np.clip(np.dstack([AO, RO, ME]) * 255, 0, 255).astype(np.uint8)[..., ::-1], [cv2.IMWRITE_JPEG_QUALITY, 90])
    cv2.imwrite(f'{OUT}/{name}_emissive.jpg', np.clip(E * 255, 0, 255).astype(np.uint8)[..., ::-1], [cv2.IMWRITE_JPEG_QUALITY, 88])
    print(name, flush=True)
for _k in ('painted', 'block', 'apartment', 'glass', 'hospital', 'industrial', 'shop'): ALL[f'facade_{_k}'] = (lambda k: (lambda: facade2(k)))(_k)

if __name__ == '__main__':
    for k in (sys.argv[1:] or ALL): ALL[k]()
