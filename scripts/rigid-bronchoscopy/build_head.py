"""Mesh the head and airway of the rigid bronchoscopy module and paint its midline section.

  python3 scripts/rigid-bronchoscopy/build_head.py meshes  [--only id,id] [--out dir]
  python3 scripts/rigid-bronchoscopy/build_head.py section [--out dir]
  python3 scripts/rigid-bronchoscopy/build_head.py joints  [--out dir]
  scripts/rigid-bronchoscopy/build.sh runs all three and compresses the model.

Shapes come from head_shapes.py; meshing, occlusion, painting helpers and the GLB writer are shared
with scripts/anatomy-models and scripts/tracheostomy.
"""

import argparse
import sys
import time
from concurrent.futures import ProcessPoolExecutor
from multiprocessing import get_context
from pathlib import Path

import numpy as np
from scipy import ndimage as ndi

ROOT = Path(__file__).resolve().parents[2]
sys.path[:0] = [str(Path(__file__).parent), str(ROOT / 'scripts/tracheostomy'), str(ROOT / 'scripts/anatomy-models')]

import build_neck as B  # noqa: E402
import head_shapes as S  # noqa: E402
import tissue as T  # noqa: E402
from airway import smoothstep  # noqa: E402
from fields import Field  # noqa: E402
from glb import Glb  # noqa: E402
from surface import extract, occlusion  # noqa: E402

N = S.N
WALL = 1.75
WORKERS = 6

# ---------------------------------------------------------------- painters


def ridge(x):
    return 1 - np.abs(x)


def mucosa(ctx):
    """Lining from the lips to the lobar bronchi, coloured by region."""
    v, n = ctx['v'], ctx['n']
    y, z = v[:, 1], v[:, 2]
    h, j = S.to_head(v), S.to_jaw(v)
    vessels = smoothstep(0.6, 0.97, ridge(T.noise(v, (3.6, 2.4, 3.6), 261, 3) * 2.2))
    base = T.mix('#c9665f', '#dd8d82', smoothstep(-0.7, 0.8, T.noise(v, 6, 263, 2)))
    c = T.mix(base, '#a03c3c', vessels * 0.35)
    lift = np.zeros(len(v))
    # tongue: velvety and paler on the back, lobed over its root
    on_tongue = smoothstep(2.6, 0.4, S.tongue()(v[:, 1:])) * smoothstep(48, 58, y) * smoothstep(25, 20, np.abs(v[:, 0]))
    papillae = T.noise(v, 1.1, 281, 2)
    lobes = T.noise(v, 4.6, 283, 2)
    body = smoothstep(84, 92, y)
    furrow = np.exp(-((v[:, 0] / 1.5) ** 2)) * body
    velvet = T.mix('#b9625f', '#dba096', smoothstep(-0.6, 0.9, papillae))
    velvet = T.mix(velvet, '#e3beb2', body * 0.35)
    velvet = T.mix(velvet, '#9c4a49', furrow * 0.5)
    root = T.mix('#b2504e', '#d5857b', smoothstep(-0.6, 0.7, lobes))
    c = c * (1 - on_tongue[:, None]) + (velvet * body[:, None] + root * (1 - body[:, None])) * on_tongue[:, None]
    lift += on_tongue * (0.16 * papillae * body + 0.55 * lobes * (1 - body) - 0.7 * furrow)
    # hard palate: pale, with transverse folds behind the incisors
    roof = smoothstep(2.6, 0.6, S.hard_palate()(v[:, 1:])) * smoothstep(-34, -26, h[:, 2]) * (z < 0)
    rugae = np.sin((h[:, 1] + 0.012 * h[:, 0] ** 2) * 2 * np.pi / 5.4 + 0.9 * T.noise(v, 9, 285)) * smoothstep(66, 74, h[:, 1])
    c = T.mix(c, T.mix('#dd9f92', '#ecc0b2', smoothstep(-0.7, 0.9, rugae)), roof * 0.85)
    lift += roof * 0.35 * rugae
    # gums and lips
    c = T.mix(c, '#cf7f78', smoothstep(8.5, 5.0, S.upper_gum(v) + 5.0) * 0.8 * (h[:, 2] < -20))
    c = T.mix(c, '#cf7f78', smoothstep(8.5, 5.0, S.lower_gum(v) + 5.0) * 0.8 * (j[:, 2] < -50))
    # larynx: paler over the epiglottic folds, white cords
    cords = smoothstep(1.0, -0.4, N.folds()(v)) * smoothstep(23.0, 21.6, y) * smoothstep(16.0, 17.6, y)
    inlet = smoothstep(2.2, 0.4, S.mounds()(v)) * smoothstep(20, 27, y)
    c = T.mix(c, '#dd9c8f', inlet * 0.6)
    c = T.mix(c, '#f4ece1', cords * 0.95)
    # trachea and bronchi: rings show through
    ring = smoothstep(2.2, 0.1, S.tree_rings(v)) * smoothstep(2, -3, y)
    c = T.mix(c, '#edc6b8', ring * 0.8)
    lift += 0.55 * (ring - 0.4) * smoothstep(2, -3, y)
    lift += 0.05 * T.noise(v, 2.0, 267, 2) * (1 - cords)
    inner = smoothstep(1.2, 0.7, ctx['d'])
    c = T.mix(c, '#c9998a', 1 - inner)
    v, n = T.displace(v, ctx['faces'], n, lift * inner)
    return v, n, c


def cut_airway(ctx):
    """The wall split in the coronal plane, with cartilage showing in the cut edge."""
    v, n, c = mucosa(ctx)
    p = ctx['v']
    face = smoothstep(0.35, 0.05, -p[:, 2] + S_CUT) * smoothstep(0.6, 0.9, ctx['n'][:, 2])
    ring = smoothstep(0.25, -0.15, S.tree_rings(p))
    edge = T.mix('#b9655b', '#d08a7d', smoothstep(-0.6, 0.8, T.noise(p, 1.6, 291, 2)))
    edge = T.mix(edge, '#eef0e4', ring * 0.95)
    outside = smoothstep(1.0, 1.7, ctx['d']) * (1 - face)
    outer = T.mix('#b07f72', '#cfa395', smoothstep(-0.7, 0.8, T.noise(p, 5, 293, 2)))
    outer = T.mix(outer, '#e9e2d2', smoothstep(1.2, 0.2, S.tree_rings(p)) * 0.65)
    c = c * (1 - outside[:, None]) + outer * outside[:, None]
    return v, n, c * (1 - face[:, None]) + edge * face[:, None]


S_CUT = 0.0


def enamel(ctx):
    v, n = ctx['v'], ctx['n']
    c = T.mix('#e8dcc0', '#f6f0de', smoothstep(-0.8, 0.8, T.noise(v, 4, 295, 2)))
    return v, n, c


def gum(ctx):
    v, n = ctx['v'], ctx['n']
    c = T.mix('#c9716c', '#e0988f', smoothstep(-0.7, 0.8, T.noise(v, 3.4, 297, 2)))
    v, n = T.displace(v, ctx['faces'], n, 0.08 * T.noise(v, 1.2, 299, 2))
    return v, n, c


def flap(ctx):
    """Epiglottis: pale yellow cartilage under thin mucosa with fine vessels."""
    v, n = ctx['v'], ctx['n']
    c = T.mix('#dba08c', '#edc3ab', smoothstep(-0.7, 0.9, T.noise(v, 5, 301, 2)))
    vein = smoothstep(0.72, 0.97, ridge(T.noise(v, (2.4, 5, 2.4), 303, 2) * 2.0))
    c = T.mix(c, '#b4534f', vein * 0.45)
    cut = smoothstep(0.35, 0.05, np.abs(v[:, 0])) * smoothstep(-0.6, -0.9, n[:, 0])
    core = smoothstep(-0.25, -0.6, N.epiglottis()(v))
    return v, n, T.mix(c, T.mix('#d08a7c', '#efe6c8', core), cut)


def face_skin(ctx):
    v, n = ctx['v'], ctx['n']
    c = T.mix('#c98f74', '#dba98d', smoothstep(-0.8, 0.9, T.noise(v, 26, 271, 2)))
    c = T.mix(c, '#b8705c', smoothstep(0.0, 1.3, T.noise(v, 12, 273, 3)) * 0.3)
    h, j = S.to_head(v), S.to_jaw(v)
    ax = np.abs(v[:, 0])
    upper = np.exp(-((ax / 23) ** 4)) * smoothstep(-37.5, -39.5, h[:, 2]) * smoothstep(-52, -48, h[:, 2]) * (h[:, 1] > 88)
    lower = np.exp(-((ax / 23) ** 4)) * smoothstep(-61, -58.6, j[:, 2]) * smoothstep(-42, -46, j[:, 2]) * (j[:, 1] > 88)
    c = T.mix(c, '#b1645a', np.maximum(upper, lower) * 0.85)
    brow = np.exp(-(((ax - 33) / 18) ** 6) - ((h[:, 2] - 27 + 0.1 * (ax - 15)) / 3.6) ** 2) * (h[:, 1] > 70)
    lash = np.exp(-(((ax - 32) / 14) ** 6) - ((h[:, 2] - 3 + 0.004 * (ax - 32) ** 2) / 1.6) ** 2) * (h[:, 1] > 80)
    c = T.mix(c, '#4a3428', np.clip(brow * 0.6 + lash * 0.8, 0, 0.85))
    flush = np.exp(-(((ax - 44) / 20) ** 2) - ((h[:, 2] + 18) / 20) ** 2) * (h[:, 1] > 40)
    c = T.mix(c, '#cf8a78', flush * 0.3)
    v, n = T.displace(v, ctx['faces'], n, 0.06 * T.noise(v, 1.6, 279, 2))
    return v, n, c


# ---------------------------------------------------------------- jobs


def wall_upper(p):
    d = S.airway(p)
    outside = S.airspace()(p[:, 1:])
    lips = np.maximum(S.profile()(p[:, 1:]), S.face_solid(p)) if (p[:, 1] > 96).any() else -np.ones(len(p))
    out = np.maximum(d - WALL, -d)
    k = p[:, 1] > 96
    out[k] = np.maximum(out[k], lips[k] + 0.4)
    return out


def tree_half(p):
    """The split airway from the laryngeal inlet down: wall with its cartilage, front half taken away."""
    d = S.airway(p)
    wall = S.smin(np.maximum(d - 2.0, -d), np.maximum(S.tree_rings(p) - 0.15, -d), 0.6)
    ends = np.minimum.reduce([p[:, 1] + 186, 62 - p[:, 0], p[:, 0] + 41])
    return np.maximum.reduce([wall, p[:, 2] - S_CUT, p[:, 1] - 52.0, -ends])


def tree_whole(p):
    d = S.tree_lumen(p)
    ends = np.minimum.reduce([p[:, 1] + 188, 64 - p[:, 0], p[:, 0] + 43])
    return np.maximum.reduce([np.maximum(d - WALL, -d), p[:, 1] - 1.8, -ends])


HEAD_BOX = ((-94, 94), (-10, 216), (-216, 62))
JOBS = {
    # id: shape, box, voxel, painter, roughness, normal strength, tile
    'throat': (wall_upper, ((-31, 31), (-2, 178), (-82, 30)), 0.5, mucosa, 0.32, 0.3, 9),
    'bronchi': (tree_whole, ((-47, 68), (-192, 4), (-30, 14)), 0.5, mucosa, 0.32, 0.3, 9),
    'bronchi-open': (tree_half, ((-46, 67), (-190, 54), (-30, 1)), 0.42, cut_airway, 0.36, 0.3, 9),
    'epiglottis': (lambda p: N.epiglottis()(p), ((-12, 12), (24, 68), (-10, 14)), 0.32, flap, 0.34, 0.25, 10),
    'epiglottis-half': (lambda p: np.maximum(N.epiglottis()(p), -p[:, 0] + 0.05), ((-1, 12), (24, 68), (-10, 14)), 0.28, flap, 0.34, 0.25, 10),
    'teeth-upper': (S.upper_teeth, ((-36, 36), (95, 172), (-52, 2)), 0.42, enamel, 0.2, 0.0, 10),
    'teeth-lower': (S.lower_teeth, ((-36, 36), (70, 132), (-26, 34)), 0.42, enamel, 0.2, 0.0, 10),
    'gum-upper': (S.upper_gum, ((-36, 36), (95, 172), (-62, 2)), 0.6, gum, 0.34, 0.3, 9),
    'gum-lower': (S.lower_gum, ((-36, 36), (62, 128), (-26, 38)), 0.6, gum, 0.34, 0.3, 9),
    'face': (lambda p: np.maximum(S.skin(p), -S.airway(p) + 0.2), ((-94, 94), (-60, 216), (-216, 62)), 1.5, face_skin, 0.55, 0.4, 8),
}  # fmt: skip


def band(shape, box, h, chunk=300_000):
    """Sample coarsely, then finely only near the surface."""
    lo = np.array([b[0] for b in box], float)
    n = np.array([int(np.ceil((b[1] - b[0]) / h / 4)) * 4 + 1 for b in box])

    def at(idx, step):
        p = lo + idx * step
        return np.concatenate([shape(p[i : i + chunk]) for i in range(0, len(p), chunk)]) if len(p) else np.zeros(0)

    m = (n - 1) // 4 + 1
    idx = np.stack([g.ravel() for g in np.meshgrid(*(np.arange(k) for k in m), indexing='ij')], 1)
    coarse = at(idx, 4 * h).reshape(m)
    grid = np.meshgrid(*(np.arange(k) / 4 for k in n), indexing='ij')
    full = ndi.map_coordinates(coarse.astype(np.float32), [g.astype(np.float32) for g in grid], order=1).astype(np.float32)
    near = np.argwhere(np.abs(full) < 4 * h * 1.5)
    full[tuple(near.T)] = at(near, h)
    return Field(full, lo, np.full(3, float(h)))


def build(name):
    t0 = time.time()
    shape, box, h, paint, *_ = JOBS[name]
    f = band(shape, box, h)
    v, faces, n = extract(f, min_area=40.0)
    ao = occlusion(f, v, n)
    if name == 'face':  # only the outside of the head: the throat mesh is the inside
        out = (S.skin(v) > -0.6)[faces].all(1)
        used, faces = np.unique(faces[out], return_inverse=True)
        v, n, ao, faces = v[used], n[used], ao[used], faces.reshape(-1, 3).astype(np.uint32)
    if paint in (mucosa, cut_airway):
        d = S.tree_lumen(v) if name == 'bronchi' else S.airway(v)
        ctx = dict(v=v, n=n, faces=faces, d=d)
    else:
        ctx = dict(v=v, n=n, faces=faces)
    v, n, c = paint(ctx)
    c = c * (0.35 + 0.65 * ao[:, None]) ** np.array([0.8, 1.1, 1.1])
    print(f'{name:18s} {len(faces):8d} tris {time.time() - t0:5.1f}s', flush=True)
    return name, v.astype(np.float32), faces, n.astype(np.float32), c.astype(np.float32)


def meshes(out, only):
    names = [n for n in JOBS if not only or n in only]
    order = sorted(names, key=lambda n: -np.prod([(b - a) / JOBS[n][2] for a, b in JOBS[n][1]]))
    with ProcessPoolExecutor(WORKERS) as pool:
        built = {r[0]: r for r in pool.map(build, order)}
    out.mkdir(parents=True, exist_ok=True)
    normal, orm = T.detail_texture('tissue', 384)
    for file, members in FILES.items():
        have = [n for n in members if n in built]
        if not have:
            continue
        glb = Glb()
        for name in have:
            _, v, faces, n, c = built[name]
            rough, scale, tile = JOBS[name][4:]
            detail = dict(detail=('tissue', normal, orm), normal_scale=scale, tile=tile) if scale else {}
            glb.add(name, v, faces, n, c, swatch='#cccccc', roughness=rough, **detail)
        glb.save(out / f'{file}.glb')
        print(out / f'{file}.glb', f"{(out / f'{file}.glb').stat().st_size / 1e6:.1f} MB")


FILES = {
    'head': ['throat', 'epiglottis', 'epiglottis-half', 'teeth-upper', 'teeth-lower', 'gum-upper', 'gum-lower'],
    'bronchi': ['bronchi', 'bronchi-open'],
    'face': ['face'],
}

# ---------------------------------------------------------------- painted midline section


def paint_tissue(name, p, d):
    k = lambda s, seed, o=2: T.noise(p, s, seed, o)  # noqa: E731
    if name == 'tooth':
        c = T.mix('#e3cfa4', '#f0e2c0', smoothstep(-0.7, 0.8, k(1.4, 401)))
        c = T.mix(c, '#fbf8ec', smoothstep(1.3, 0.9, d) * (p[:, 2] > -26))
        return T.mix(c, '#b9705e', smoothstep(1.9, 2.3, d) * 0.8)
    if name.startswith('bone'):
        marrow = {'bone-skull': '#b56a50', 'bone-spine': '#a85a44'}.get(name, '#a9604a')
        c = T.mix('#dcbd92', marrow, smoothstep(0.1, 0.7, k(1.0, 403)) * 0.75)
        return T.mix(c, '#efe6cd', smoothstep(1.5, 0.8, d))
    if name in ('mucosa', 'palate-soft'):
        c = T.mix('#c9756b', '#b85c55', smoothstep(-0.6, 0.8, k((1, 2.4, 0.8), 405)))
        c = T.mix(c, '#e2a795', smoothstep(0.55, 0.95, ridge(k((1, 3, 1), 407) * 1.8)) * 0.6 * (d > 0.9))
        return T.mix(c, '#eeb0a2', smoothstep(0.55, 0.1, d) * 0.7)
    if name == 'mounds':
        c = T.mix('#c9756b', '#b85c55', smoothstep(-0.6, 0.8, k(1.6, 409)))
        return T.mix(c, '#eeb0a2', smoothstep(0.7, 0.1, d) * 0.7)
    if name == 'septum':
        c = T.mix('#c26f6a', '#dd9c92', smoothstep(-0.7, 0.8, k(4, 411)))
        vein = smoothstep(0.7, 0.97, ridge(k((3, 4, 4), 413, 3) * 2))
        return T.mix(c, '#9b3f40', vein * 0.5)
    if name == 'sinus':
        return T.mix('#3a2320', '#5a3630', smoothstep(1.6, 0, d))
    if name == 'cord':
        return T.mix('#efe2c6', '#d8bfa2', smoothstep(2.2, 3.4, d))
    if name == 'canal':
        return T.mix('#31424e', '#7d8c90', smoothstep(1.0, 0.2, d))
    if name in ('brain', 'cerebellum'):
        size = 9.0 if name == 'brain' else 3.0
        fold = np.abs(k((40, size, size), 415 if name == 'brain' else 417, 2))
        sulcus = smoothstep(0.16, 0.03, fold)
        grey = smoothstep(0.42, 0.24, fold)
        c = T.mix('#ecdcc6', '#c9a48e', grey * 0.8)
        c = T.mix(c, '#74443f', sulcus * 0.75)
        return T.mix(c, '#5b3633', smoothstep(1.2, 0.3, d) * 0.8)
    if name in ('callosum', 'brainstem'):
        c = T.mix('#f1e6cf', '#dccab0', smoothstep(-0.6, 0.8, k((3, 5, 1.2), 419)))
        return T.mix(c, '#7a4b45', smoothstep(0.7, 0.1, d) * 0.7)
    if name in ('tongue', 'geniohyoid'):
        # Genioglossus fans out from the chin; the rim of the tongue has crossed fibers.
        if name == 'tongue':
            a = np.arctan2(p[:, 2] - 30, p[:, 1] - 95)
            fibre = T.noise(np.stack([p[:, 0], a * 60, np.hypot(p[:, 1] - 95, p[:, 2] - 30) / 14], 1), 1.0, 421, 2)
        else:
            fibre = k((1, 9, 0.8), 423)
        c = T.mix('#8c3a33', '#c0705f', smoothstep(-0.3, 0.9, fibre) * 0.75)
        c = T.mix(c, '#e0b28f', smoothstep(0.75, 1.1, k((1, 5, 1.4), 425)) * 0.5)
        rim = smoothstep(6.5, 3.5, d) if name == 'tongue' else np.zeros(len(p))
        weave = T.mix('#a34d44', '#cf8474', smoothstep(-0.5, 0.8, k(1.1, 427)))
        return T.mix(c, weave, rim)
    return B.shade_of(name, p, d)


def section_rows(p):
    colour = np.zeros((len(p), 3))
    alpha = np.zeros(len(p))
    body = S.profile()(p[:, 1:])
    inside = body < 0
    q = p[inside]
    if not len(q):
        return colour, alpha
    depth = -body[inside]
    _, border = T.cells(q, 2.9, 323)
    fat = T.mix('#dcb365', '#ecd08e', smoothstep(-0.7, 0.8, T.noise(q, 4, 325, 2)))
    fat = T.mix(fat, '#f3e6c6', smoothstep(0.3, 0.03, border) * 0.75)
    # Deep to the fat behind the spine and under the jaw lie muscles.
    arc, behind = S.spine_axes(q)
    nape = smoothstep(26, 32, behind) * smoothstep(7, 11, depth) * (q[:, 1] < 84)
    sheet = T.mix('#813a33', '#b36455', smoothstep(-0.3, 0.9, T.noise(np.stack([q[:, 0], arc / 12, behind], 1), 1.6, 431, 2)))
    sheet = T.mix(sheet, '#e2c69a', smoothstep(0.72, 0.98, ridge(T.noise(np.stack([q[:, 0], arc / 9, behind], 1), 5.0, 433) * 1.8)) * 0.8)
    # In front of the spine: longus colli and loose fascia.
    front = smoothstep(0.6, -0.4, behind) * smoothstep(-11, -8, behind) * smoothstep(5, 8, depth) * (q[:, 1] < 104)
    band_ = T.mix('#9c4a41', '#d3a488', smoothstep(-0.3, 0.8, T.noise(np.stack([q[:, 0], arc / 12, behind], 1), 0.9, 435, 2)))
    c = fat * (1 - nape[:, None]) + sheet * nape[:, None]
    c = c * (1 - front[:, None]) + band_ * front[:, None]
    lip = smoothstep(9, 5, np.minimum(np.abs(S.airspace()(q[:, 1:])), 20)) * (q[:, 1] > 112)
    c = c * (1 - lip[:, None]) + T.mix('#9a453c', '#c27566', smoothstep(-0.4, 0.8, T.noise(q, 1.2, 437, 2))) * lip[:, None]
    scalp = (S.to_head(q)[:, 2] > 26) | (S.to_head(q)[:, 1] < -60) & (S.to_head(q)[:, 2] > -8)
    c = T.mix(c, '#e6c48a', scalp * 0.4)
    dermis = smoothstep(2.4, 1.7, depth)
    c = T.mix(c, T.mix('#d79a86', '#e6b7a2', smoothstep(-0.6, 0.8, T.noise(q, 1.0, 329, 2))), dermis)
    c = T.mix(c, '#a5654f', smoothstep(0.5, 0.15, depth))
    a = np.ones(len(q))
    left = np.ones(len(q), bool)
    low = q[:, 1] < 60
    for name, shape, where in [(n_, s_, None) for n_, s_ in S.SECTION_TISSUES] + [(n_, s_, low) for n_, s_ in S.NECK_TISSUES]:
        idx = np.flatnonzero(left if where is None else left & where)
        if not len(idx):
            continue
        d = shape(q[idx])
        hit = d < 0
        own = idx[hit]
        if not len(own):
            continue
        left[own] = False
        if name == 'lumen':
            a[own] = 0
        else:
            c[own] = paint_tissue(name, q[own], -d[hit])
    colour[inside], alpha[inside] = c, a
    return colour, alpha


SECTION = dict(y=(214.0, -122.0), z=(74.0, -212.0), mm_per_px=0.15)


def section(out, quick):
    from PIL import Image

    s = SECTION['mm_per_px'] / 1.5 * (2.5 if quick else 1)
    y = np.arange(SECTION['y'][0], SECTION['y'][1], -s)
    z = np.arange(SECTION['z'][0], SECTION['z'][1], -s)
    gz, gy = np.meshgrid(z, y, indexing='ij')
    p = np.stack([np.full(gy.size, -0.02), gy.ravel(), gz.ravel()], 1)
    section_rows(p[:: max(len(p) // 4000, 1)])  # fills the shape caches once, before the workers fork
    with ProcessPoolExecutor(WORKERS, get_context('fork')) as pool:
        done = list(pool.map(section_rows, np.array_split(p, WORKERS * 4)))
    c = np.concatenate([d[0] for d in done]).reshape(*gy.shape, 3)
    a = np.concatenate([d[1] for d in done]).reshape(gy.shape)
    srgb = np.where(c <= 0.0031308, c * 12.92, 1.055 * np.clip(c, 1e-6, 1) ** (1 / 2.4) - 0.055)
    img = Image.fromarray((np.clip(np.dstack([srgb, a]), 0, 1) * 255 + 0.5).astype(np.uint8), 'RGBA')
    img = img.resize((round(len(y) / 1.5), round(len(z) / 1.5)), Image.LANCZOS)
    out.mkdir(parents=True, exist_ok=True)
    img.save(out / 'section.webp', quality=86, method=5)
    print(img.size, f"{(out / 'section.webp').stat().st_size / 1e3:.0f} kB")


def joints(out):
    """Weights for bending, distance to the airway and which side of it a point lies on."""
    y, z, jaw, skull, neck = S.joint_weights()
    gy, gz = np.meshgrid(y, z, indexing='ij')
    p = np.stack([np.zeros(gy.size), gy.ravel(), gz.ravel()], 1)
    air = S.airway(p).reshape(gy.shape)
    air = np.where(gy > 44, S.airspace()(p[:, 1:]).reshape(gy.shape), air)
    stack = np.stack([jaw, skull, neck, np.clip(air / 60, -1, 1) * 0.5 + 0.5], -1)
    data = (np.clip(stack, 0, 1) * 65535 + 0.5).astype('<u2')
    out.mkdir(parents=True, exist_ok=True)
    (out / 'joints.bin').write_bytes(data.tobytes())
    print('joints', data.shape, 'y0', y[0], 'z0', z[0], 'step', S.FIELD['step'], f"{data.nbytes / 1e3:.0f} kB")


if __name__ == '__main__':
    ap = argparse.ArgumentParser()
    ap.add_argument('what', choices=['meshes', 'section', 'joints'])
    ap.add_argument('--only', default='')
    ap.add_argument('--out', default='/tmp/rigid-head')
    ap.add_argument('--quick', action='store_true', help='coarse section, to look at while drawing')
    args = ap.parse_args()
    out = Path(args.out)
    if args.what == 'meshes':
        meshes(out, set(filter(None, args.only.split(','))))
    elif args.what == 'section':
        section(out, args.quick)
    else:
        joints(out)
