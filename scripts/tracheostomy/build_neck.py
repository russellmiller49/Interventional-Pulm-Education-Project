"""Mesh the tracheostomy neck model and paint its midline section.

  python3 scripts/tracheostomy/build_neck.py meshes  [--only id,id] [--out dir]
  python3 scripts/tracheostomy/build_neck.py section [--out dir]
  scripts/tracheostomy/build.sh runs both, compresses the model and rebuilds the ultrasound.

Shapes come from neck_shapes.py. Meshing, occlusion and the GLB writer are shared with
scripts/anatomy-models. The GLB is in metres in the tracheal frame (see neck_shapes.py).
"""

import argparse
import sys
import time
from concurrent.futures import ProcessPoolExecutor
from pathlib import Path

import numpy as np

ROOT = Path(__file__).resolve().parents[2]
sys.path[:0] = [str(Path(__file__).parent), str(ROOT / 'scripts/anatomy-models')]

import neck_shapes as N  # noqa: E402
import tissue as T  # noqa: E402
from airway import smoothstep  # noqa: E402
from fields import Field  # noqa: E402
from glb import Glb  # noqa: E402
from surface import extract, occlusion  # noqa: E402

LOW, HIGH = -100.0, 78.0  # the drawn length of neck

# ---------------------------------------------------------------- tissue painters: v, n, linear colour


def muscle(ctx, along=(0, 1, 0), base='#8f3f36', pale='#b9685a', deep='#6a2a26'):
    v, n = ctx['v'], ctx['n']
    a = np.array(along, float)
    a /= np.linalg.norm(a)
    m = v * np.stack([np.sign(v[:, 0]), np.ones(len(v)), np.ones(len(v))], 1)  # the right side mirrors the left
    q = m - (m @ a)[:, None] * a * (1 - 1 / 22)  # squeeze the fibre direction: long, thin features
    fibre = T.noise(q, 0.95, 201, 2)
    bundle = T.noise(q, 2.6, 211, 2)
    c = T.mix(base, pale, smoothstep(-0.2, 1.1, fibre) * 0.55)
    c = T.mix(c, deep, smoothstep(0.1, 1.2, bundle) * 0.55)
    c = T.mix(c, '#d8b7a4', smoothstep(0.55, 1.2, T.noise(v, 9, 221, 2)) * 0.07)
    v, n = T.displace(v, ctx['faces'], n, 0.10 * fibre + 0.10 * bundle)
    return v, n, c


def cartilage(ctx, base='#d9d2bd', cool='#c3cbc6'):
    v, n = ctx['v'], ctx['n']
    c = T.mix(base, cool, smoothstep(-0.7, 0.9, T.noise(v, 9, 231, 2)) * 0.55)
    c = T.mix(c, '#efe8d6', smoothstep(0.0, 1.2, T.noise(v, 3.5, 233, 2)) * 0.4)
    c = T.mix(c, '#c79d86', smoothstep(0.35, 1.2, T.noise(v, 6, 235, 2)) * 0.22)
    v, n = T.displace(v, ctx['faces'], n, 0.05 * T.noise(v, 3, 237, 2))
    return v, n, c


def bone(ctx):
    v, n = ctx['v'], ctx['n']
    c = T.mix('#d8c9a6', '#e9dfc4', smoothstep(-0.8, 0.8, T.noise(v, 6, 241, 3)))
    c = T.mix(c, '#b89a76', smoothstep(0.4, 1.2, T.noise(v, 4, 243, 2)) * 0.35)
    v, n = T.displace(v, ctx['faces'], n, 0.12 * T.noise(v, 2.6, 245, 2))
    return v, n, c


def column(ctx):
    v, n, c = bone(ctx)
    disc = smoothstep(-0.4, 0.4, N.spine(ctx['v']) - N.discs(ctx['v']))
    return v, n, c * (1 - disc[:, None]) + T.mix('#b3bdb8', '#ccd0c4', smoothstep(-0.7, 0.8, T.noise(v, 4, 247))) * disc[:, None]


def membrane(ctx):
    v, n = ctx['v'], ctx['n']
    strand = T.noise(v * np.array([1, 0.12, 1]), 0.8, 251, 2)
    c = T.mix('#c9b8a6', '#e4d9c8', smoothstep(-0.7, 0.9, strand))
    return v, n, T.mix(c, '#b98a80', smoothstep(0.2, 1.2, T.noise(v, 5, 253)) * 0.25)


def nerve(ctx):
    v = ctx['v']
    return v, ctx['n'], T.mix('#e6d27a', '#f4e7a8', smoothstep(-0.7, 0.7, T.noise(v, 2.2, 255)))


def mucosa(ctx):
    """Tracheal and laryngeal wall: fibrous outside, wet mucosa inside, pale over the rings."""
    v, n = ctx['v'], ctx['n']
    d = np.where(v[:, 1] < -98, N.bronchi(v), N.lumen_tube(v))
    outside = smoothstep(0.7, 1.2, d)
    ring = smoothstep(1.4, -0.4, N.rings(v)) * smoothstep(3.0, 0.0, v[:, 1])
    ring = np.where(v[:, 1] < -98, smoothstep(-0.1, 0.8, np.cos(v[:, 1] * 2 * np.pi / N.RING_PITCH)) * smoothstep(-6, -1, v[:, 2]), ring)
    vessels = smoothstep(0.55, 0.95, 1 - np.abs(T.noise(v, (3.4, 1.8, 3.4), 261, 3)) * 2.2)
    inner = T.mix('#cc6f66', '#df978a', smoothstep(-0.7, 0.8, T.noise(v, 5, 263, 2)))
    inner = T.mix(inner, '#eec9bb', ring * 0.62)
    inner = T.mix(inner, '#a5403f', vessels * 0.35)
    outer = T.mix('#c08e80', '#d3a797', smoothstep(-0.7, 0.8, T.noise(v, 5, 265, 2)))
    outer = T.mix(outer, '#a35c52', vessels * 0.4)
    c = inner * (1 - outside[:, None]) + outer * outside[:, None]
    cords = smoothstep(1.0, -0.4, N.folds()(v)) * smoothstep(23.0, 21.6, v[:, 1]) * smoothstep(16.5, 18.0, v[:, 1])
    c = T.mix(c, '#f3e6d8', cords * (1 - outside) * 0.9)
    v, n = T.displace(v, ctx['faces'], n, (1 - outside) * 0.28 * (ring - 0.4) * smoothstep(1, -3, v[:, 1]) + 0.03 * T.noise(v, 2, 267, 2))
    return v, n, c


def skin(ctx):
    v, n = ctx['v'], ctx['n']
    c = T.mix('#c98f74', '#dba98d', smoothstep(-0.8, 0.9, T.noise(v, 22, 271, 2)))
    c = T.mix(c, '#b8705c', smoothstep(0.0, 1.3, T.noise(v, 11, 273, 3)) * 0.35)
    c = T.mix(c, '#a96a52', smoothstep(0.75, 1.2, T.noise(v, 2.2, 275, 2)) * 0.22)
    # Two soft transverse creases.
    crease = sum(np.exp(-(((v[:, 1] - y0 - 0.0045 * v[:, 0] ** 2 - 0.8 * T.noise(v, 9, 277)) / 0.55) ** 2)) for y0 in (34.0, -4.5))
    crease = crease * smoothstep(52, 26, np.abs(v[:, 0]))
    c = T.mix(c, '#9b5a47', crease * 0.35)
    v, n = T.displace(v, ctx['faces'], n, 0.05 * T.noise(v, 1.5, 279, 2) - 0.28 * crease)
    return v, n, c


PAINT = dict(muscle=muscle, cartilage=cartilage, bone=bone, column=column, membrane=membrane, nerve=nerve, mucosa=mucosa, skin=skin, vessel=T.vessel, thyroid=T.thyroid, esophagus=T.esophagus)
FINISH = {
    # roughness, normal strength, tile (mm)
    'muscle': (0.46, 0.45, 13), 'cartilage': (0.36, 0.25, 12), 'bone': (0.6, 0.5, 14), 'column': (0.55, 0.5, 14),
    'membrane': (0.4, 0.3, 10), 'nerve': (0.4, 0.2, 10), 'mucosa': (0.3, 0.3, 9), 'skin': (0.56, 0.5, 7),
    'vessel': (0.36, 0.25, 14), 'thyroid': (0.36, 0.5, 11), 'esophagus': (0.42, 0.55, 11),
}  # fmt: skip

A, V = T.ARTERY, T.VEIN
AJV = dict(base='#53709c', pale='#8aa0c0', deep='#3d5480')


def fused_wall(p):
    return np.minimum(N.trachea_wall(p), N.laryngeal_wall(p))


# id, shape, box (x, y, z), voxel, tissue, look, swatch, structures that shade it
JOBS = {
    'skin': (N.skin, ((-76, 76), (LOW, HIGH), (-26, 74)), 0.9, 'skin', {}, '#d3a084', []),
    'anterior-jugular-veins': (lambda p: N.anterior_jugular_veins()(p), ((-30, 30), (-60, 62), (8, 42)), 0.35, 'vessel', AJV, '#5d7cb0', ['muscles']),
    'sternomastoid': (lambda p: N.sternomastoid()(p), ((-72, 72), (LOW, HIGH), (-44, 48)), 0.6, 'muscle', dict(along=(0.28, 0.85, -0.42)), '#a04a3f', ['deep']),
    'sternohyoid': (lambda p: N.sternohyoid()(p), ((-30, 30), (LOW, 58), (6, 60)), 0.4, 'muscle', dict(along=(0.06, 1, -0.2)), '#ab5445', ['airway']),
    'sternothyroid': (lambda p: N.sternothyroid()(p), ((-28, 28), (LOW, 28), (2, 60)), 0.4, 'muscle', dict(along=(0.02, 1, -0.2), base='#97483c', pale='#bd7160'), '#b5614f', ['airway']),
    'thyrohyoid-muscle': (lambda p: N.thyrohyoid_muscle()(p), ((-25, 25), (18, 60), (-2, 26)), 0.4, 'muscle', dict(along=(0.1, 1, 0)), '#b5614f', ['airway']),
    'cricothyroid-muscle': (lambda p: N.cricothyroid_muscle()(p), ((-22, 22), (-4, 22), (-4, 20)), 0.3, 'muscle', dict(along=(0.6, 0.6, -0.4)), '#b5614f', ['airway']),
    'thyroid-gland': (N.thyroid_gland, ((-31, 31), (-38, 28), (-14, 20)), 0.4, 'thyroid', {}, '#9a4035', ['airway']),
    'inferior-thyroid-veins': (lambda p: N.inferior_thyroid_veins()(p), ((-12, 12), (-76, -14), (8, 34)), 0.3, 'vessel', AJV, '#5d7cb0', ['airway']),
    'hyoid': (lambda p: N.hyoid()(p), ((-28, 28), (48, 68), (-20, 24)), 0.45, 'bone', {}, '#e2d5b5', []),
    'thyroid-cartilage': (lambda p: N.thyroid_cartilage()(p), ((-28, 28), (2, 56), (-20, 22)), 0.4, 'cartilage', {}, '#d9d2bd', []),
    'cricothyroid-membrane': (N.cricothyroid_membrane, ((-14, 14), (2, 20), (2, 18)), 0.3, 'membrane', {}, '#7fc4c0', []),
    'thyrohyoid-membrane': (N.thyrohyoid_membrane, ((-26, 26), (22, 60), (-14, 22)), 0.4, 'membrane', {}, '#cdbda9', []),
    'cricoid': (lambda p: N.cricoid()(p), ((-18, 18), (-5, 26), (-18, 18)), 0.35, 'cartilage', dict(base='#ddd0ab'), '#e8cf8f', []),
    'arytenoids': (lambda p: N.arytenoids()(p), ((-12, 12), (14, 38), (-16, 0)), 0.3, 'cartilage', {}, '#d9d2bd', []),
    'epiglottis': (lambda p: N.epiglottis()(p), ((-12, 12), (22, 68), (-12, 14)), 0.35, 'membrane', {}, '#dba08c', []),
    'tracheal-rings': (N.rings, ((-15, 15), (LOW, 2), (-13, 15)), 0.3, 'cartilage', dict(base='#e0dac6'), '#e9e2cb', []),
    'airway-wall': (fused_wall, ((-20, 20), (LOW, 70), (-20, 16)), 0.36, 'mucosa', {}, '#d58b7e', []),
    'carina': (N.carina_wall, ((-32, 38), (-134, -96), (-20, 14)), 0.45, 'mucosa', {}, '#d58b7e', []),
    'innominate-artery': (lambda p: N.innominate()(p), ((-28, 20), (-92, -32), (-2, 28)), 0.5, 'vessel', dict(base='#a8332c', pale='#cc7a68', deep='#7c211e'), '#c23a31', ['airway']),
    'innominate-artery-high': (lambda p: N.innominate_high()(p), ((-38, 20), (-92, -2), (-10, 28)), 0.5, 'vessel', dict(base='#a8332c', pale='#cc7a68', deep='#7c211e'), '#c23a31', ['airway']),
    'arteries': (lambda p: N.arteries()(p), ((-76, 76), (LOW, HIGH), (-28, 38)), 0.6, 'vessel', A, '#a2453d', ['deep']),
    'veins': (lambda p: N.veins()(p), ((-76, 76), (LOW, HIGH), (-28, 42)), 0.6, 'vessel', V, '#54698a', ['deep']),
    'esophagus': (N.esophagus, ((-14, 18), (LOW, 14), (-22, -4)), 0.45, 'esophagus', {}, '#bb7468', []),
    'recurrent-nerves': (lambda p: N.recurrent_nerves()(p), ((-24, 18), (LOW, 14), (-14, 4)), 0.3, 'nerve', {}, '#f0dc7c', []),
    'spine': (lambda p: np.minimum(N.spine(p), N.discs(p)), ((-18, 18), (LOW, HIGH), (-44, -14)), 0.7, 'column', {}, '#dccfae', []),
    'longus-colli': (lambda p: N.longus()(p), ((-22, 22), (LOW, HIGH), (-42, -14)), 0.55, 'muscle', dict(along=(0, 1, 0), base='#7f3a33'), '#8f473e', ['deep']),
    'deep-muscles': (N.deep_neck, ((-76, 76), (LOW, HIGH), (-44, 20)), 1.1, 'muscle', dict(along=(0.35, 0.9, 0.2), base='#74352f', pale='#94524a', deep='#552523'), '#7f3f38', ['vessels']),
    'manubrium': (lambda p: N.manubrium()(p), ((-40, 40), (LOW, -50), (28, 66)), 0.6, 'bone', {}, '#e2d5b5', []),
    'clavicles': (lambda p: N.clavicles()(p), ((-76, 76), (-80, -40), (4, 56)), 0.6, 'bone', {}, '#e2d5b5', []),
}  # fmt: skip

SHADE = {
    'airway': lambda p: np.minimum.reduce([N.airway_outer(p), N.cricoid()(p), N.thyroid_cartilage()(p), N.thyroid_gland(p)]),
    'vessels': lambda p: np.minimum.reduce([N.arteries()(p), N.veins()(p), N.innominate()(p)]),
    'deep': lambda p: np.minimum.reduce([N.airway_outer(p), N.thyroid_gland(p), N.spine(p), N.longus()(p)]),
    'muscles': lambda p: np.minimum.reduce([N.sternohyoid()(p), N.sternomastoid()(p)]),
}


def sample(shape, box, h, chunk=400_000):
    axes = [np.arange(lo, hi + h / 2, h) for lo, hi in box]
    gx, gy, gz = np.meshgrid(*axes, indexing='ij')
    p = np.stack([gx.ravel(), gy.ravel(), gz.ravel()], 1)
    f = np.concatenate([shape(p[i : i + chunk]) for i in range(0, len(p), chunk)])
    return Field(f.reshape(gx.shape).astype(np.float32), np.array([b[0] for b in box], float), np.full(3, float(h)))


def build(name):
    t0 = time.time()
    shape, box, h, kind, look, swatch, shade = JOBS[name]
    f = sample(shape, box, h)
    v, faces, n = extract(f, min_area=6.0)
    ao = occlusion(f, v, n)
    for other in shade:
        d = SHADE[other]
        near = sum(w * np.clip(d(v + n * r) / r, 0, 1) for r, w in ((2.0, 0.5), (5.0, 0.5)))
        ao = ao * (0.45 + 0.55 * near)
    v, n, c = PAINT[kind](dict(v=v, n=n, faces=faces), **look)
    c = c * (0.3 + 0.7 * ao[:, None]) ** np.array([0.8, 1.1, 1.1])
    print(f'{name:28s} {len(faces):8d} tris {time.time() - t0:5.1f}s', flush=True)
    return name, v.astype(np.float32), faces, n.astype(np.float32), c.astype(np.float32)


def meshes(out, only):
    names = [n for n in JOBS if not only or n in only]
    order = sorted(names, key=lambda n: -np.prod([(b - a) / JOBS[n][2] for a, b in JOBS[n][1]]))
    with ProcessPoolExecutor(5) as pool:
        built = {r[0]: r for r in pool.map(build, order)}
    glb = Glb()
    normal, orm = T.detail_texture('tissue', 384)
    for name in names:
        _, v, faces, n, c = built[name]
        rough, scale, tile = FINISH[JOBS[name][3]]
        glb.add(name, v, faces, n, c, swatch=JOBS[name][5], roughness=rough, normal_scale=scale, tile=tile, detail=('tissue', normal, orm))
    out.mkdir(parents=True, exist_ok=True)
    glb.save(out / 'neck.glb')
    print(out / 'neck.glb', f"{(out / 'neck.glb').stat().st_size / 1e6:.1f} MB")


# ---------------------------------------------------------------- painted midline section


def shade_of(name, p, d):
    """Colour of a cut surface at points p; d is the depth under the structure's own surface."""
    ctx_noise = lambda s, k, o=2: T.noise(p, s, k, o)  # noqa: E731
    if name in ('ring', 'cricoid', 'thyroid-cartilage', 'arytenoid'):
        c = T.mix('#dfe3dc', '#f3f1e6', smoothstep(-0.8, 0.8, ctx_noise(1.6, 301)))
        return T.mix(c, '#b9a68e', smoothstep(0.35, 0.0, d) * 0.75)
    if name in ('bone-sternum', 'spine', 'hyoid'):
        pores = smoothstep(0.15, 0.7, ctx_noise(0.9, 303, 2))
        c = T.mix('#d9b78c', '#a45c44', pores * 0.75)
        return T.mix(c, '#efe5cb', smoothstep(1.1, 0.5, d))
    if name == 'disc':
        return T.mix('#c9cfc4', '#a9b7b2', smoothstep(-0.6, 0.8, ctx_noise((6, 1.0, 3), 305)))
    if name in ('artery', 'innominate'):
        return T.mix(T.mix('#7a1512', '#94211b', smoothstep(-0.7, 0.8, ctx_noise(3, 307))), '#e0a493', smoothstep(1.1, 0.8, d))
    if name.startswith('vein'):
        return T.mix('#3a2c55', '#8a93b5', smoothstep(0.7, 0.4, d))
    if name == 'thyroid':
        _, border = T.cells(p, 1.5, 309)
        return T.mix('#8c2f29', '#bb6a58', smoothstep(0.32, 0.02, border) * 0.6)
    if name in ('sternohyoid', 'sternothyroid', 'thyrohyoid', 'cricothyroid', 'sternomastoid', 'longus', 'tongue'):
        return T.mix('#8c3a33', '#c0705f', smoothstep(-0.3, 0.9, ctx_noise((1, 7, 0.7), 311, 2)) * 0.7)
    if name == 'esophagus':
        return T.mix('#8f463f', '#b8695c', smoothstep(-0.5, 0.9, ctx_noise((1, 9, 0.6), 313, 2)))
    if name == 'mucosa-esophagus':
        return T.mix('#c98a7f', '#7c3f3d', smoothstep(0.55, 0.95, 1 - np.abs(ctx_noise((1, 12, 0.5), 315)) * 1.6))
    if name in ('wall', 'folds'):
        c = T.mix('#cf7f73', '#b75a53', smoothstep(-0.6, 0.8, ctx_noise((1, 2.4, 0.5), 317)))
        return T.mix(c, '#f1b3a4', smoothstep(0.32, 0.05, N.lumen(p) - 0.02) * 0.9)
    if name == 'epiglottis':
        return T.mix('#e6d9ba', '#d08a7c', smoothstep(0.45, 0.2, d))
    if name == 'membrane-ct':
        return T.mix('#d9d3c0', '#bfae98', smoothstep(-0.5, 0.8, ctx_noise((1, 5, 0.4), 319)))
    return T.mix('#d0b083', '#d0b083', np.zeros(len(p)))


def section_rows(rows):
    p, _ = rows
    colour = np.zeros((len(p), 3))
    alpha = np.zeros(len(p))
    body = N.skin(p)
    inside = body < 0
    # Fat: lobules in pale septa, with the deep fascia as fine white layers.
    _, border = T.cells(p * np.array([1, 1, 1.35]), 2.7, 323)
    fat = T.mix('#dcb365', '#ecd08e', smoothstep(-0.7, 0.8, T.noise(p, 4, 325, 2)))
    fat = T.mix(fat, '#f3e6c6', smoothstep(0.3, 0.03, border) * 0.75)
    deep = smoothstep(-6.0, -8.5, body)
    fascia = T.mix('#d9a98a', '#eed9c0', smoothstep(0.35, 0.9, 1 - np.abs(T.noise(p, (4, 11, 0.8), 327, 2)) * 1.8))
    fat = fat * (1 - 0.72 * deep[:, None]) + fascia * 0.72 * deep[:, None]
    dermis = smoothstep(-2.3, -1.7, body)
    fat = T.mix(fat, T.mix('#d79a86', '#e6b7a2', smoothstep(-0.6, 0.8, T.noise(p, 1.0, 329, 2))), dermis)
    fat = T.mix(fat, '#a5654f', smoothstep(-0.45, -0.1, body))
    colour[inside], alpha[inside] = fat[inside], 1
    left = inside.copy()
    for name, shape in N.TISSUES:
        if not left.any():
            break
        idx = np.flatnonzero(left)
        d = shape(p[idx])
        hit = d < 0
        own = idx[hit]
        if not len(own):
            continue
        left[own] = False
        if name == 'lumen':
            alpha[own] = 0
        else:
            colour[own] = shade_of(name, p[own], -d[hit])
    return colour, alpha


SECTION = dict(y=(HIGH, LOW), z=(74.0, -44.0), mm_per_px=0.085)


def section(out):
    from PIL import Image

    s = SECTION['mm_per_px'] / 1.5  # supersampled, then reduced
    y = np.arange(SECTION['y'][0], SECTION['y'][1], -s)
    z = np.arange(SECTION['z'][0], SECTION['z'][1], -s)
    gy, gz = np.meshgrid(y, z, indexing='ij')
    p = np.stack([np.full(gy.size, -0.02), gy.ravel(), gz.ravel()], 1)
    parts = np.array_split(np.arange(len(p)), 60)
    with ProcessPoolExecutor(5) as pool:
        done = list(pool.map(section_rows, [(p[i], None) for i in parts]))
    c = np.concatenate([d[0] for d in done]).reshape(*gy.shape, 3)
    a = np.concatenate([d[1] for d in done]).reshape(gy.shape)
    srgb = np.where(c <= 0.0031308, c * 12.92, 1.055 * np.clip(c, 1e-6, 1) ** (1 / 2.4) - 0.055)
    rgba = np.dstack([srgb, a])
    img = Image.fromarray((np.clip(rgba, 0, 1) * 255 + 0.5).astype(np.uint8), 'RGBA')
    img = img.resize((round(len(z) / 1.5), round(len(y) / 1.5)), Image.LANCZOS)
    out.mkdir(parents=True, exist_ok=True)
    img.save(out / 'section.png')
    img.save(out / 'section.webp', quality=88, method=6)
    print(img.size, f"{(out / 'section.webp').stat().st_size / 1e3:.0f} kB")


if __name__ == '__main__':
    ap = argparse.ArgumentParser()
    ap.add_argument('what', choices=['meshes', 'section'])
    ap.add_argument('--only', default='')
    ap.add_argument('--out', default='/tmp/trach-neck')
    args = ap.parse_args()
    if args.what == 'meshes':
        meshes(Path(args.out), set(filter(None, args.only.split(','))))
    else:
        section(Path(args.out))
