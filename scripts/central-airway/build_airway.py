"""Mesh the central airway and its neighbours and paint their coronal section.

  python3 scripts/central-airway/build_airway.py meshes  [--only id,id] [--out dir]
  python3 scripts/central-airway/build_airway.py section [--scale mm-per-px] [--out dir]
  scripts/central-airway/build.sh runs both and compresses the model.

Shapes come from airway_shapes.py; tissue painters, meshing and the GLB writer are shared with the
tracheostomy neck and scripts/anatomy-models. The GLB is in metres.
"""

import argparse
import sys
import time
from concurrent.futures import ProcessPoolExecutor
from pathlib import Path

import numpy as np
from scipy.spatial import cKDTree

ROOT = Path(__file__).resolve().parents[2]
sys.path[:0] = [str(Path(__file__).parent), str(ROOT / 'scripts/tracheostomy'), str(ROOT / 'scripts/anatomy-models')]

import airway_shapes as A  # noqa: E402
import build_neck as B  # noqa: E402
import tissue as T  # noqa: E402
from airway import smoothstep  # noqa: E402
from glb import Glb  # noqa: E402
from surface import extract, occlusion  # noqa: E402

# Noise repeats along the axes, so textures are read through a turned copy of the points.
_q, _ = np.linalg.qr(np.random.default_rng(4).normal(size=(3, 3)))


def turned(p):
    return p @ _q


def lobules(p, size, seed):
    """Distance to the border of irregular cells in the plane of the section, in cell sizes."""
    x = np.arange(-84, 84, size)
    y = np.arange(-108, 120, size)
    c = np.stack(np.meshgrid(x, y, indexing='ij'), -1).reshape(-1, 2)
    c = c + np.random.default_rng(seed).uniform(-0.62, 0.62, c.shape) * size
    d, _ = cKDTree(c).query(p[:, :2], k=2, workers=1)
    return (d[:, 1] - d[:, 0]) / size


X, Y = (-76.0, 76.0), (-100.0, 111.0)


def mucosa(ctx):
    """Wet mucosa inside, pale over each cartilage; fibrous outside; ridges along the membrane."""
    v, n = ctx['v'], ctx['n']
    d = A.lumen(v)
    outside = smoothstep(0.55, 1.0, d)
    ring = smoothstep(1.15, 0.25, A.rings(v))
    membrane = np.zeros(len(v))
    for name in A.MAIN:
        bd, _, angle, _ = A.branch(v, name)
        membrane = np.maximum(membrane, smoothstep(2.05, 2.4, np.abs(angle)) * (bd < 3))
    vessels = smoothstep(0.60, 0.96, 1 - np.abs(T.noise(v, (2.6, 2.6, 2.6), 261, 3)) * 2.2)
    fine = smoothstep(0.66, 0.97, 1 - np.abs(T.noise(v, (1.2, 1.2, 1.2), 262, 2)) * 2.2)
    inner = T.mix('#c4615a', '#da8c7e', smoothstep(-0.7, 0.8, T.noise(v, 6, 263, 2)))
    inner = T.mix(inner, '#f7dccd', ring * 0.82)
    inner = T.mix(inner, '#cc6a62', membrane * 0.4)
    inner = T.mix(inner, '#a33a3a', np.clip(vessels * 0.4 + fine * 0.18, 0, 1))
    outer = T.mix('#bf8c7e', '#d6ac9b', smoothstep(-0.7, 0.8, T.noise(v, 5, 265, 2)))
    outer = T.mix(outer, '#a35c52', vessels * 0.4)
    c = inner * (1 - outside[:, None]) + outer * outside[:, None]
    fold = np.abs(np.sin(v[:, 0] * 1.75 + 0.5 * T.noise(v, 14, 269))) ** 3 * membrane
    v, n = T.displace(v, ctx['faces'], n, (1 - outside) * (0.55 * (ring - 0.4) * (1 - membrane) + 0.42 * fold) + 0.03 * T.noise(v, 2, 267, 2))
    return v, n, c


PAINT = dict(mucosa=mucosa, cartilage=B.cartilage, vessel=T.vessel, esophagus=T.esophagus, node=T.node)
FINISH = dict(mucosa=(0.3, 0.3, 9), cartilage=(0.36, 0.25, 12), vessel=(0.36, 0.25, 14), esophagus=(0.42, 0.55, 11), node=(0.5, 0.4, 9))
PA = dict(base='#4f6596', pale='#8ea0c2', deep='#33456f')

def piped(shape, wall, *ends):
    """A vessel cut square at its drawn ends, with its lumen open there. ends: (point, outward)."""

    def f(p):
        d = shape()(p)
        for at, out in ends:
            out = np.array(out, float) / np.linalg.norm(out)
            along = (p - np.array(at, float)) @ out
            near = np.linalg.norm(p - np.array(at, float), axis=1) < 26
            d = np.where(near, np.maximum.reduce([d, along, np.where(along > -14, -(d + wall), -99)]), d)
        return d

    return f


JOBS = {
    'airway-wall': (A.wall, ((-60, 72), (-92, 111.5), (-22, 22)), 0.42, 'mucosa', {}, '#d58b7e', []),
    'rings': (A.rings, ((-54, 66), (-90, 111), (-13, 14)), 0.34, 'cartilage', dict(base='#e0dac6'), '#e9e2cb', []),
    'aorta': (piped(A.aorta, 1.9, ((-14, 6, 34), (0, -1, 0.1))), ((-34, 42), (-100, 111), (-46, 50)), 0.8, 'vessel', dict(base='#a8332c', pale='#cc7a68', deep='#7c211e'), '#c23a31', ['airway']),
    'pulmonary-artery': (piped(A.pulmonary_artery, 1.3, ((16.4, -50, 37), (0, -1, 0.1))), ((-60, 78), (-96, 26), (-24, 54)), 0.7, 'vessel', PA, '#5d7cb0', ['airway']),
    'azygos': (lambda p: A.azygos()(p), ((-30, 10), (-100, 18), (-42, 28)), 0.5, 'vessel', PA, '#5d7cb0', ['airway']),
    'vena-cava': (piped(A.cava, 1.1, ((-24.6, -38, 24.6), (0, -1, 0)), ((-24, 92, 20), (0, 1, 0))), ((-36, -12), (-56, 100), (8, 38)), 0.6, 'vessel', PA, '#5d7cb0', []),
    'esophagus': (lambda p: A.esophagus()(p), ((-8, 16), (-100, 111), (-34, -10)), 0.5, 'esophagus', {}, '#bb7468', ['airway']),
    'nodes': (A.nodes, ((-37, 51), (-46, 56), (-8, 9)), 0.35, 'node', {}, '#8c7f86', []),
}  # fmt: skip
SHADE = {'airway': lambda p: A.lumen(p) - A.WALL}


def build(name):
    t0 = time.time()
    shape, box, h, kind, look, swatch, shade = JOBS[name]
    f = B.sample(shape, box, h)
    v, faces, n = extract(f, min_area=6.0)
    ao = occlusion(f, v, n)
    for other in shade:
        d = SHADE[other]
        ao = ao * (0.5 + 0.5 * sum(w * np.clip(d(v + n * r) / r, 0, 1) for r, w in ((2.0, 0.5), (5.0, 0.5))))
    v, n, c = PAINT[kind](dict(v=v, n=n, faces=faces), **look)
    c = c * (0.35 + 0.65 * ao[:, None]) ** np.array([0.8, 1.1, 1.1])
    print(f'{name:20s} {len(faces):8d} tris {time.time() - t0:5.1f}s', flush=True)
    return name, v.astype(np.float32), faces, n.astype(np.float32), c.astype(np.float32)


def meshes(out, only):
    names = [n for n in JOBS if not only or n in only]
    with ProcessPoolExecutor(6) as pool:
        built = {r[0]: r for r in pool.map(build, names)}
    glb = Glb()
    normal, orm = T.detail_texture('tissue', 384)
    for name in names:
        _, v, faces, n, c = built[name]
        rough, scale, tile = FINISH[JOBS[name][3]]
        glb.add(name, v, faces, n, c, swatch=JOBS[name][5], roughness=rough, normal_scale=scale, tile=tile, detail=('tissue', normal, orm))
    out.mkdir(parents=True, exist_ok=True)
    glb.save(out / 'airway.glb')
    print(out / 'airway.glb', f"{(out / 'airway.glb').stat().st_size / 1e6:.1f} MB")


# ---------------------------------------------------------------- painted coronal section


def blood_vessel(p, d, wall, inside, rim):
    c = T.mix(*inside, smoothstep(-0.7, 0.8, T.noise(p, 3, 307, 2)))
    c = T.mix(c, rim, smoothstep(wall + 0.35, wall, d))
    return T.mix(c, '#5a2723', smoothstep(0.28, 0.0, d) * 0.55)


def section_rows(p):
    n = lambda s, k, o=2: T.noise(turned(p), s, k, o)  # noqa: E731
    lung = -A.lung_edge(p)
    # Lung: a sponge of alveoli in lobules, with vessels running out from the hilum.
    lobule = lobules(p, 8.5, 401)
    alveoli = lobules(p, 1.15, 403)
    sponge = T.mix('#b9685f', '#dd9d8d', smoothstep(0.04, 0.5, alveoli))
    sponge = T.mix(sponge, '#8c4440', smoothstep(0.1, 0.9, n(9, 405, 3)) * 0.5)
    sponge = T.mix(sponge, '#edc3b1', smoothstep(0.12, 0.02, lobule) * 0.55)
    # Vessels pass in and out of the plane of the cut.
    seen = smoothstep(-0.25, 0.45, n(11, 417))
    for kind, colour in ((1, '#7b2f2f'), (0, '#4d5b86')):
        d = A.lung_vessels()(p, kind)
        sponge = T.mix(sponge, '#e2b5a7', smoothstep(0.5, 0.1, d) * 0.6 * seen)
        sponge = T.mix(sponge, colour, smoothstep(0.1, -0.12, d) * 0.85 * seen)
    # Mediastinal fat in lobules between pale septa.
    border = lobules(p, 3.0, 323)
    fat = T.mix('#dcb365', '#ecd08e', smoothstep(-0.7, 0.8, n(4, 325)))
    fat = T.mix(fat, '#f5e9cc', smoothstep(0.24, 0.02, border) * 0.7)
    fat = T.mix(fat, '#c98f63', smoothstep(0.2, 1.2, n(7, 409)) * 0.35)
    c = np.where((lung > 0)[:, None], sponge, fat)
    pleura = smoothstep(0.75, 0.25, np.abs(lung))
    c = T.mix(c, '#f0ddcf', pleura * 0.9)
    left = np.ones(len(p), bool)

    def paint(d, make):
        nonlocal c
        idx = np.flatnonzero(left)
        hit = idx[d[idx] < 0]
        if len(hit):
            c[hit] = make(p[hit], -d[hit])
            left[hit] = False

    d_lumen = A.lumen(p)
    alpha = np.ones(len(p))
    alpha[d_lumen < 0] = 0
    left[d_lumen < 0] = False
    ends = A.open_ends(p) < 0
    ring = A.rings(p)
    paint(ring, lambda q, d: T.mix(T.mix('#dfe3dc', '#f6f4ea', smoothstep(-0.8, 0.8, T.noise(q, 1.6, 301))), '#b9a68e', smoothstep(0.3, 0.0, d) * 0.7))
    thick = A.wall_thickness(p)

    def cut_wall(q, _):
        inner = A.lumen(q)
        w = T.mix('#cf7f73', '#b75a53', smoothstep(-0.6, 0.8, T.noise(q, (1.4, 1.4, 1), 317)))
        w = T.mix(w, '#e9d2bf', smoothstep(0.7, 1.5, inner) * 0.6)
        return T.mix(w, '#f3b6a7', smoothstep(0.42, 0.1, inner) * 0.95)

    paint(np.where(ends, d_lumen - thick, 9), cut_wall)
    paint(A.aorta()(p), lambda q, d: blood_vessel(q, d, 1.5, ('#7a1512', '#94211b'), '#e9b7a4'))
    paint(A.pulmonary_artery()(p), lambda q, d: blood_vessel(q, d, 0.75, ('#33446f', '#43588c'), '#c9cbdc'))
    paint(A.azygos()(p), lambda q, d: blood_vessel(q, d, 0.45, ('#33446f', '#43588c'), '#c9cbdc'))
    paint(A.cava()(p), lambda q, d: blood_vessel(q, d, 0.6, ('#33446f', '#43588c'), '#c9cbdc'))
    paint(A.left_atrium()(p), lambda q, d: blood_vessel(q, d, 1.7, ('#7f1a16', '#972620'), '#cf8a77'))
    paint(A.esophagus()(p), lambda q, d: T.mix('#8f463f', '#b8695c', smoothstep(-0.5, 0.9, T.noise(q, (1, 9, 0.6), 313))))

    def node(q, d):
        g = T.mix('#8d7b80', '#b39aa0', smoothstep(-0.6, 0.8, T.noise(q, 1.5, 411)))
        g = T.mix(g, '#3b3338', smoothstep(0.25, 0.9, T.noise(q, 1.1, 413)) * 0.75)
        return T.mix(g, '#e2cdbd', smoothstep(0.55, 0.15, d) * 0.8)

    paint(A.nodes(p), node)
    # The slab fades out at its edges.
    x, y = np.abs(p[:, 0]), p[:, 1]
    wob = 3.0 * T.noise(p, 18, 415, 2)
    edge = np.minimum.reduce([74 - x + wob, y + 97 + wob, 109.5 - y + 0.4 * wob, 1.0 * (150 - 0.9 * x - np.abs(y - 6)) + wob])
    fade = smoothstep(0, 5, edge)
    return c, alpha * fade


def section(out, scale):
    from PIL import Image

    s = scale / 1.5
    y = np.arange(Y[1], Y[0], -s)
    x = np.arange(X[0], X[1], s)
    gy, gx = np.meshgrid(y, x, indexing='ij')
    p = np.stack([gx.ravel(), gy.ravel(), np.full(gy.size, -0.02)], 1)
    parts = np.array_split(np.arange(len(p)), 90)
    with ProcessPoolExecutor(8) as pool:
        done = list(pool.map(section_rows, [p[i] for i in parts]))
    c = np.concatenate([d[0] for d in done]).reshape(*gy.shape, 3)
    a = np.concatenate([d[1] for d in done]).reshape(gy.shape)
    srgb = np.where(c <= 0.0031308, c * 12.92, 1.055 * np.clip(c, 1e-6, 1) ** (1 / 2.4) - 0.055)
    img = Image.fromarray((np.clip(np.dstack([srgb, a]), 0, 1) * 255 + 0.5).astype(np.uint8), 'RGBA')
    img = img.resize((round(len(x) / 1.5), round(len(y) / 1.5)), Image.LANCZOS)
    out.mkdir(parents=True, exist_ok=True)
    img.save(out / 'section.png')
    img.save(out / 'section.webp', quality=86, method=6)
    print(img.size, f"{(out / 'section.webp').stat().st_size / 1e3:.0f} kB")


if __name__ == '__main__':
    ap = argparse.ArgumentParser()
    ap.add_argument('what', choices=['meshes', 'section'])
    ap.add_argument('--only', default='')
    ap.add_argument('--scale', type=float, default=0.085)
    ap.add_argument('--out', default='/tmp/central-airway')
    args = ap.parse_args()
    if args.what == 'meshes':
        meshes(Path(args.out), set(filter(None, args.only.split(','))))
    else:
        section(Path(args.out), args.scale)
