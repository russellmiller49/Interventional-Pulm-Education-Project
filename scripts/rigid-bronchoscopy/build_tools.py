"""Mesh the rigid instruments, the tooth guard and the operator's left hand.

  python3 scripts/rigid-bronchoscopy/build_tools.py [--only id,id] [--out dir]

Millimetres. Instruments have their long axis on y; parts fixed to the barrel are drawn from its
back end (y = 0) toward the operator. The hand and guard are in the head frame of head_shapes.py.
Dimensions follow published ranges for adult sets, not one maker's drawing.
"""

import argparse
import time
from concurrent.futures import ProcessPoolExecutor
from multiprocessing import get_context
from pathlib import Path

import numpy as np

import build_head as B
import head_shapes as S
import tissue as T
from airway import smoothstep
from glb import Glb
from surface import extract, occlusion

smin, smax = S.smin, S.smax


def shaft(p, a, b, ra, rb=None, round_=0.6):
    """Capped cone from a to b with rounded edges."""
    a, b = np.array(a, float), np.array(b, float)
    rb = ra if rb is None else rb
    axis = b - a
    length = np.linalg.norm(axis)
    axis = axis / length
    q = p - a
    t = q @ axis
    r = np.linalg.norm(q - t[:, None] * axis, axis=1)
    radial = r - (ra + (rb - ra) * np.clip(t / length, 0, 1)) + round_
    along = np.abs(t - length / 2) - length / 2 + round_
    return np.hypot(np.maximum(radial, 0), np.maximum(along, 0)) + np.minimum(np.maximum(radial, along), 0) - round_


def bore(p, a, b, r):
    return shaft(p, a, b, r, round_=0.05)


def knurl(p, y0, y1, r, count=36, depth=0.45):
    a = np.arctan2(p[:, 0], p[:, 2])
    d = shaft(p, (0, y0, 0), (0, y1, 0), r)
    return d + depth * (0.5 + 0.5 * np.cos(a * count)) * smoothstep(1.5, 0, np.abs(p[:, 1] - (y0 + y1) / 2) - (y1 - y0) / 2 + 2)


SIDE = ((0, 25, 0), (37, 25, 0))
OBLIQUE = ((0, 26, 0), (-29, 55, 0))
JET = ((0, 12, 0), (0, 17, -25))
BACK = 60


def ports(p):
    d = shaft(p, (0, 2, 0), (0, BACK, 0), 10.6, round_=1.2)
    d = smin(d, shaft(p, (0, -13, 0), (0, 3, 0), 6.9, 9.6, 0.8), 2.0)
    d = smin(d, shaft(p, *SIDE, 7.6, 7.3), 2.6)
    d = smin(d, shaft(p, (30, 25, 0), (33, 25, 0), 9.0), 0.6)
    d = smin(d, shaft(p, *OBLIQUE, 5.9), 2.4)
    d = smin(d, shaft(p, *JET, 3.0), 1.6)
    d = np.minimum(d, shaft(p, (0, 16.0, -19.5), (0, 17.0, -25), 4.0, round_=0.4))
    d = np.minimum(d, knurl(p, 3.5, 9.5, 12.2))
    d = smin(d, shaft(p, (0, BACK - 5, 0), (0, BACK, 0), 11.8), 0.6)
    holes = np.minimum.reduce([
        bore(p, (0, -20, 0), (0, BACK + 5, 0), 5.5),
        bore(p, (0, BACK - 16, 0), (0, BACK + 5, 0), 8.0),
        bore(p, (0, 25, 0), (45, 25, 0), 5.6),
        bore(p, (0, 26, 0), (-35, 61, 0), 4.2),
        bore(p, (0, 12, 0), (0, 18, -30), 1.4),
    ])  # fmt: skip
    return smax(d, -holes, 0.5)


def axial_cap(p):
    y0 = BACK - 1.5
    d = shaft(p, (0, y0, 0), (0, y0 + 7, 0), 13.4, round_=1.6)
    d = smin(d, shaft(p, (0, y0 + 5, 0), (0, y0 + 11, 0), 8.0, 6.4, 1.2), 2.5)
    tab = np.sqrt(((p[:, 0] - 16) / 1.0) ** 2 + ((p[:, 1] - y0 - 3) / 0.6) ** 2 + (p[:, 2] / 1.1) ** 2) - 5.0
    d = smin(d, tab, 2.0)
    inside = np.minimum(bore(p, (0, y0 - 5, 0), (0, y0 + 3.2, 0), 11.9), bore(p, (0, y0 - 5, 0), (0, y0 + 20, 0), 2.9))
    return smax(d, -inside, 0.4)


def oblique_cap(p):
    a, b = np.array(OBLIQUE[0], float), np.array(OBLIQUE[1], float)
    n = (b - a) / np.linalg.norm(b - a)
    d = shaft(p, b - n * 5, b + n * 3, 7.8, 7.4, 1.2)
    d = smin(d, shaft(p, b + n * 2, b + n * 6, 4.6, 3.8, 1.0), 1.8)
    return smax(d, -np.minimum(bore(p, b - n * 12, b + n * 0.6, 6.0), bore(p, b, b + n * 12, 1.6)), 0.4)


def elbow(p):
    """Angled swivel connector on the side port, to the anesthesia circuit."""
    a = np.array([33.0, 25, 0])
    d = shaft(p, a, a + [20, 0, 0], 10.2, round_=1.0)
    d = smin(d, shaft(p, a + [16, -1, 0], a + [16, 30, 0], 9.4, round_=1.0), 3.0)
    d = np.minimum(d, shaft(p, a + [16, 22, 0], a + [16, 30, 0], 11.2, round_=0.8))
    hole = np.minimum(bore(p, a - [2, 0, 0], a + [15, 0, 0], 7.8), bore(p, a + [16, 0, 0], a + [16, 40, 0], 7.6))
    return smax(d, -hole, 0.4)


def hose(p):
    a = np.array([49.0, 53, 0])
    t = p[:, 1] - a[1]
    mid = a + np.stack([0.0012 * t**2, t, 0 * t], 1)
    r = np.hypot(p[:, 0] - mid[:, 0], p[:, 2])
    d = r - 10.0 - 1.1 * np.cos(t * 2 * np.pi / 4.6)
    return np.maximum(np.maximum(d, 7.4 - r) * 0.72, np.abs(t - 70) - 70)


def eyepiece(p):
    y0 = BACK + 14
    d = shaft(p, (0, y0, 0), (0, y0 + 12, 0), 5.2, 9.0, 0.8)
    d = np.minimum(d, knurl(p, y0 + 12, y0 + 24, 10.4, 40, 0.35))
    d = np.minimum(d, shaft(p, (0, y0 + 24, 0), (0, y0 + 30, 0), 9.0, 13.5, 0.8))
    d = np.minimum(d, shaft(p, (0, y0 + 30, 0), (0, y0 + 34, 0), 15.8, round_=0.9))
    post = shaft(p, (0, y0 + 6, 0), (0, y0 + 13, -26), 4.2, 3.6, 0.5)
    return smin(d, np.minimum(post, shaft(p, (0, y0 + 11, -18.5), (0, y0 + 13, -26), 5.0, round_=0.5)), 1.0)


def light_cable(p):
    y0 = BACK + 14
    a = np.array([0, y0 + 13, -26.0])
    d = shaft(p, a, a + [0, 6, -22], 6.4, 5.0, 1.0)
    cable = S.tube([(0, a[1] + 5, -46, 2.7), (0, a[1] + 16, -76, 2.7), (4, a[1] + 60, -104, 2.7), (10, a[1] + 120, -112, 2.7)])(p)
    return smin(d, cable, 1.5)


def camera(p):
    y0 = BACK + 48
    ring = knurl(p, y0, y0 + 12, 18.5, 48, 0.4)
    neck = shaft(p, (0, y0 + 10, 0), (0, y0 + 20, 0), 15.5)
    c = np.abs(p - [0, y0 + 42, 0]) - [15, 24, 17]
    body = np.linalg.norm(np.maximum(c, 0), axis=1) + np.minimum(c.max(1), 0) - 4.0
    d = smin(np.minimum(ring, neck), body, 1.5)
    grip = 0.35 * (0.5 + 0.5 * np.cos(p[:, 1] * 2 * np.pi / 3.2)) * smoothstep(12, 16, np.abs(p[:, 0]))
    d = d + grip * smoothstep(18, 14, np.abs(p[:, 1] - y0 - 42))
    d = smin(d, shaft(p, (0, y0 + 66, 0), (0, y0 + 82, 0), 6.5, 4.4, 1.0), 2.0)
    return smin(d, S.tube([(0, y0 + 80, 0, 3.1), (0, y0 + 110, -10, 3.1), (-6, y0 + 160, -44, 3.1)])(p), 1.2)


def buttons(p):
    y0 = BACK + 48
    return np.minimum.reduce([shaft(p, (0, y0 + y, 20), (0, y0 + y, 22.2), 4.2, round_=0.9) for y in (32, 44, 56)])


# ---- forceps: closed jaws point to -y, hinge at y = 0


def jaw(p):
    """One spoon of the grasping forceps; the other is its mirror."""
    cup = np.sqrt((p[:, 0] / 2.6) ** 2 + ((p[:, 1] + 9.5) / 8.0) ** 2 + ((p[:, 2]) / 2.7) ** 2) * 2.6 - 2.6
    hollow = np.sqrt((p[:, 0] / 1.7) ** 2 + ((p[:, 1] + 9.8) / 6.4) ** 2 + ((p[:, 2]) / 1.8) ** 2) * 1.7 - 1.7
    arm = shaft(p, (0, -4, 1.2), (0, 2, 1.0), 1.15, round_=0.4)
    teeth = 0.28 * np.abs(((p[:, 1] / 1.3) % 1) - 0.5) * 2
    return np.maximum(smin(smax(cup, -hollow, 0.3), arm, 0.8), 0.04 - p[:, 2] + teeth * smoothstep(-2, -4, p[:, 1]))


def grip(p):
    """Ring handle of the rigid forceps, from the back end of the shaft (y = 0)."""
    d = shaft(p, (0, 0, 0), (0, 22, 0), 3.2, 4.2)

    def loop(c, r, t):
        q = p - np.array(c)
        ring = np.hypot(np.hypot(q[:, 1], q[:, 2]) - r, q[:, 0] * 1.15) - t
        return ring

    d = smin(d, S.tube([(0, 18, 0, 3.4), (0, 40, -10, 3.0), (0, 62, -26, 3.0)])(p), 3.0)
    d = smin(d, S.tube([(0, 18, 0, 3.4), (0, 40, 14, 3.0), (0, 58, 34, 3.0)])(p), 3.0)
    d = smin(d, loop((0, 76, -34), 12.5, 2.9), 2.5)
    return smin(d, loop((0, 72, 44), 12.5, 2.9), 2.5)


# ---- hand and guard, in the head frame


def guard(p):
    d = S.upper_teeth(p)
    h = S.to_head(p)
    front = smoothstep(52, 62, h[:, 1])
    return smax(np.maximum(d - 2.3 * front - 0.05, 0.25 - d), 66 - h[:, 1], 1.5)


FINGERS = {
    # knuckle to tip: x, y, z, radius
    'thumb': [(58, 214, 6, 14), (45, 196, -2, 12), (24, 178, -7, 10), (8, 168, -8.4, 8.6), (-5, 163, -8.8, 7.2)],
    'index': [(74, 190, 30, 10.5), (56, 164, 50, 9.4), (36, 139, 44, 8.6), (22, 124, 25, 7.8), (18, 117, 14, 7.2)],
    'middle': [(83, 186, 18, 10.5), (87, 156, 30, 9.6), (80, 128, 32, 8.9), (66, 110, 29, 8.0)],
    'ring': [(89, 184, 4, 10), (94, 152, 10, 9.2), (90, 124, 12, 8.4), (79, 106, 14, 7.6)],
    'little': [(92, 184, -10, 9), (97, 158, -8, 8.2), (95, 136, -5, 7.6), (88, 121, -1, 6.9)],
}


def hand(p):
    palm = S.tube([(72, 226, 8, 20), (78, 206, 8, 18), (82, 190, 8, 15)])(p)
    back = S.tube([(76, 222, 24, 14), (77, 204, 24, 13), (76, 191, 26, 11)])(p)
    heel = S.tube([(78, 224, -8, 14), (86, 205, -8, 12), (90, 188, -6, 10)])(p)
    d = smin(smin(palm, back, 10), heel, 10)
    for name, bones in FINGERS.items():
        d = smin(d, S.tube(bones)(p), 11 if name == 'thumb' else 3.4)
    wrist = S.tube([(72, 226, 8, 21), (69, 252, 10, 22), (66, 290, 14, 25)])(p)
    return np.maximum(smin(d, wrist, 14), p[:, 1] - 268)


def sleeve(p):
    d = S.tube([(69, 252, 10, 26), (66, 285, 14, 31), (62, 330, 18, 38)])(p)
    fold = 1.2 * T.noise(p, (24, 9, 24), 611, 2)
    return np.maximum(np.maximum(d + fold, -(d + fold) - 2.0), np.maximum(258 - p[:, 1], p[:, 1] - 322))


# ---- what the barrel works on, in the head frame

TUMOR_AT = (-9.2, -58.0, -1.5)


def tumor(p):
    """Pedunculated tumor on the right wall of the trachea."""
    x, y, z = TUMOR_AT
    d = S.tube([(x - 0.4, y, z, 3.6), (x + 3.0, y + 0.6, z, 3.4)])(p)
    lobes = [(5.6, 0.8, 0.2, 5.3), (6.4, 5.0, 1.8, 3.9), (7.2, -3.6, -1.6, 4.0), (6.6, 1.4, 4.2, 3.4), (5.2, -4.4, 2.6, 3.2), (6.8, 3.4, -4.0, 3.2)]
    for dx, dy, dz, r in lobes:
        d = smin(d, np.linalg.norm(p - [x + dx, y + dy, z + dz], axis=1) - r, 1.6)
    return d + 0.35 * T.noise(p, 2.4, 621, 2)


def peanut(p):
    """Half a peanut lying lengthwise; origin at its middle."""
    d = smin(S.ellipsoid(p, (0, 3.6, 0), (4.0, 4.6, 3.6)), S.ellipsoid(p, (0, -3.8, 0), (4.3, 5.0, 3.8)), 2.2)
    a = np.arctan2(p[:, 0], p[:, 2])
    return d + 0.16 * np.cos(a * 9) + 0.12 * T.noise(p, 1.6, 623, 2)


def lung(side):
    def shape(p):
        q = p * [side, 1, 1]
        d = S.ellipsoid(q, (62, -150, -14), (50, 122, 68))
        d = smax(d, -S.ellipsoid(q, (2, -158, 6), (40 if side < 0 else 46, 120, 74)), 10)
        return smax(d, -S.ellipsoid(q, (66, -322, 0), (92, 82, 96)), 8)

    return shape


# ---- painters


def growth(ctx):
    v, n = ctx['v'], ctx['n']
    c = T.mix('#b9544c', '#e0958a', smoothstep(-0.7, 0.8, T.noise(v, 3.0, 625, 3)))
    vein = smoothstep(0.62, 0.96, 1 - np.abs(T.noise(v, 2.2, 627, 3) * 2.2))
    return v, n, T.mix(c, '#7e2327', vein * 0.7)


def nut(ctx):
    v, n = ctx['v'], ctx['n']
    c = T.mix('#b98247', '#dcb27a', smoothstep(-0.7, 0.8, T.noise(v, 1.8, 629, 3)))
    return v, n, c



def plain(colour, vary=0.05, scale=9.0):
    def paint(ctx):
        v = ctx['v']
        c = T.mix(colour, '#ffffff', vary * (0.5 + 0.5 * np.clip(T.noise(v, scale, 601, 2), -1, 1)))
        return v, ctx['n'], c

    return paint


def glove(ctx):
    v, n = ctx['v'], ctx['n']
    k = np.zeros(len(v))
    for bones in FINGERS.values():
        for (x, y, z, r), (x1, y1, z1, _) in zip(bones[1:-1], bones[2:]):
            axis = np.array([x1 - x, y1 - y, z1 - z], float)
            axis /= np.linalg.norm(axis)
            q = v - [x, y, z]
            near = np.exp(-((np.linalg.norm(q, axis=1) / (r * 1.45)) ** 4))
            k += near * np.sin(q @ axis * 2 * np.pi / 3.4 + 0.8 * T.noise(v, 5, 603, 2))
    crease = 0.16 * k + 0.22 * T.noise(v, (7, 15, 7), 605, 2) + 0.05 * T.noise(v, 2.2, 607, 2)
    c = T.mix('#5f86c4', '#86a8dc', smoothstep(-0.7, 0.9, T.noise(v, 11, 609, 2) + k * 0.5))
    v, n = T.displace(v, ctx['faces'], n, crease)
    return v, n, c


JOBS = {
    # id: shape, box, voxel, painter, roughness, metallic
    'ports': (ports, ((-36, 40), (-15, 64), (-28, 15)), 0.4, plain('#d3d8dc'), 0.26, 1.0),
    'axial-cap': (axial_cap, ((-15, 23), (55, 72), (-15, 15)), 0.35, plain('#4f7fae'), 0.5, 0.0),
    'oblique-cap': (oblique_cap, ((-44, -14), (42, 70), (-10, 10)), 0.35, plain('#4f7fae'), 0.5, 0.0),
    'elbow': (elbow, ((30, 64), (12, 58), (-13, 13)), 0.45, plain('#d7ecf5'), 0.3, 0.0),
    'hose': (hose, ((34, 88), (52, 194), (-14, 14)), 0.6, plain('#a9cbdd'), 0.42, 0.0),
    'eyepiece': (eyepiece, ((-18, 18), (72, 112), (-34, 18)), 0.4, plain('#aeb5bb'), 0.3, 1.0),
    'light-cable': (light_cable, ((-6, 18), (82, 214), (-120, -22)), 0.6, plain('#23282e', 0.03), 0.55, 0.0),
    'camera': (camera, ((-24, 24), (104, 274), (-52, 24)), 0.6, plain('#2b3138', 0.03), 0.42, 0.0),
    'camera-buttons': (buttons, ((-6, 6), (134, 170), (18, 24)), 0.3, plain('#8fb7da'), 0.45, 0.0),
    'jaw': (jaw, ((-4, 4), (-19, 3), (-0.6, 4)), 0.14, plain('#dbe0e4'), 0.24, 1.0),
    'grip': (grip, ((-6, 6), (-3, 94), (-54, 62)), 0.45, plain('#cdd3d8'), 0.28, 1.0),
    'guard': (guard, ((-36, 36), (120, 176), (-60, 4)), 0.42, plain('#8fd0e4'), 0.22, 0.0),
    'hand': (hand, ((-16, 122), (96, 270), (-40, 72)), 0.75, glove, 0.5, 0.0),
    'tumor': (tumor, ((-15, 6), (-70, -46), (-10, 10)), 0.22, growth, 0.34, 0.0),
    'peanut': (peanut, ((-6, 6), (-10, 10), (-6, 6)), 0.2, nut, 0.55, 0.0),
    'lung-right': (lung(-1), ((-116, -8), (-290, -20), (-86, 58)), 2.0, plain('#e6a79c', 0.1, 30), 0.6, 0.0),
    'lung-left': (lung(1), ((8, 116), (-290, -20), (-86, 58)), 2.0, plain('#e6a79c', 0.1, 30), 0.6, 0.0),
    'sleeve': (sleeve, ((20, 114), (250, 330), (-40, 66)), 1.0, plain('#7fa6bd', 0.12, 14), 0.85, 0.0),
}  # fmt: skip


def build(name):
    t0 = time.time()
    shape, box, h, paint, *_ = JOBS[name]
    f = B.band(shape, box, h)
    v, faces, n = extract(f, min_area=20.0)
    ao = occlusion(f, v, n)
    v, n, c = paint(dict(v=v, n=n, faces=faces))
    c = c * (0.55 + 0.45 * ao[:, None])
    print(f'{name:18s} {len(faces):8d} tris {time.time() - t0:5.1f}s', flush=True)
    return name, v.astype(np.float32), faces, n.astype(np.float32), c.astype(np.float32)


def main():
    a = argparse.ArgumentParser()
    a.add_argument('--only', default='')
    a.add_argument('--out', type=Path, default=Path('.'))
    a = a.parse_args()
    names = [n for n in JOBS if not a.only or n in a.only.split(',')]
    with ProcessPoolExecutor(B.WORKERS, mp_context=get_context('fork')) as pool:
        built = list(pool.map(build, names))
    a.out.mkdir(parents=True, exist_ok=True)
    glb = Glb()
    for name, v, faces, n, c in built:
        rough, metal = JOBS[name][4:]
        glb.add(name, v, faces, n, c, swatch='#cccccc', roughness=rough, metallic=metal)
    glb.save(a.out / 'tools.glb')


if __name__ == '__main__':
    main()
