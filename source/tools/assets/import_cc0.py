# Convert CC0 photo-scanned PBR sets (ambientCG) into the game's 1K albedo / normal / ORM files.
import cv2, numpy as np, os, sys
SRC = '/home/claude/petroulacl/fps-buildings-env-kit/environment/ground-textures/ambientcg'
OUT = os.path.join(os.path.dirname(__file__), '..', '..', 'assets', 'tex'); S = 1024
def rd(p, gray=False):
    if not os.path.exists(p): return None
    im = cv2.imread(p, cv2.IMREAD_GRAYSCALE if gray else cv2.IMREAD_COLOR); return cv2.resize(im, (S, S), interpolation=cv2.INTER_AREA)
def conv(src, name, recolor=None, metal_extra=None, normal_mix=None):
    b = f'{SRC}/{src}_2K-JPG/{src}_2K-JPG_'
    col = rd(b + 'Color.jpg'); nrm = rd(b + 'NormalGL.jpg'); rough = rd(b + 'Roughness.jpg', True)
    ao = rd(b + 'AmbientOcclusion.jpg', True); met = rd(b + 'Metalness.jpg', True)
    ao = ao if ao is not None else np.full((S, S), 255, np.uint8); met = met if met is not None else np.zeros((S, S), np.uint8)
    if recolor is not None: col = recolor(col)
    if normal_mix is not None: nrm = normal_mix(nrm)
    cv2.imwrite(f'{OUT}/{name}_albedo.jpg', col, [cv2.IMWRITE_JPEG_QUALITY, 90])
    cv2.imwrite(f'{OUT}/{name}_normal.jpg', nrm, [cv2.IMWRITE_JPEG_QUALITY, 92])
    cv2.imwrite(f'{OUT}/{name}_orm.jpg', cv2.merge([met, rough, ao]), [cv2.IMWRITE_JPEG_QUALITY, 90])  # BGR order -> R=AO G=rough B=metal
    print(name, '<-', src)

def newari_red(col, ao=None):  # recolour grey scanned bricks to fired Nepali red brick, keep the real detail
    g = cv2.cvtColor(col, cv2.COLOR_BGR2GRAY).astype(np.float32) / 255
    rng = np.random.default_rng(3); var = cv2.resize(rng.random((9, 9)).astype(np.float32), (S, S), interpolation=cv2.INTER_CUBIC)
    a = cv2.resize(cv2.imread(f'{SRC}/Bricks066_2K-JPG/Bricks066_2K-JPG_AmbientOcclusion.jpg', cv2.IMREAD_GRAYSCALE), (S, S)).astype(np.float32) / 255
    mortar = np.clip((0.78 - a) / 0.15, 0, 1)
    k = (0.6 + 0.7 * (g - g.mean()) + 0.25)[..., None]
    brick = np.array([0.16, 0.25, 0.62], np.float32) * k * (0.88 + 0.24 * var)[..., None]   # BGR
    mort = np.array([0.45, 0.5, 0.56], np.float32) * (0.75 + 0.3 * g)[..., None]
    out = brick * (1 - mortar[..., None]) + mort * mortar[..., None]
    return np.clip(out * 255, 0, 255).astype(np.uint8)

def corrugate(nrm):  # add corrugated-sheet ridges to the scanned metal normal map
    x = np.arange(S, dtype=np.float32); d = np.cos(x / S * np.pi * 2 * 24) * 0.55
    n = nrm.astype(np.float32) / 127.5 - 1; n = n[..., ::-1]  # to RGB xyz
    n[..., 0] = n[..., 0] + d[None, :]; n /= np.linalg.norm(n, axis=2, keepdims=True)
    return ((n[..., ::-1] + 1) * 127.5).astype(np.uint8)

def blue_paint(col):  # painted tin roof: keep scan grime, tint blue
    g = cv2.cvtColor(col, cv2.COLOR_BGR2GRAY).astype(np.float32) / 255
    base = np.array([0.55, 0.36, 0.2], np.float32) * (0.6 + 0.6 * g)[..., None]
    rust = np.clip((col[..., 2].astype(np.float32) - col[..., 0]) / 60, 0, 1)[..., None]
    out = base * (1 - rust) + col.astype(np.float32) / 255 * rust
    return np.clip(out * 255, 0, 255).astype(np.uint8)

conv('Asphalt021', 'asphalt'); conv('Bricks066', 'paving'); conv('Concrete012', 'concrete'); conv('Grass004', 'grass')
conv('Ground037', 'ground'); conv('Metal063', 'metal_roof', recolor=blue_paint, normal_mix=corrugate); conv('Bricks066', 'brick_newari', recolor=newari_red)
