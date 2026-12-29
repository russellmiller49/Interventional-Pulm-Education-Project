"""Build the opened aorta and the balloon for the intra-aortic balloon pump view.

  npm run cardiac:iabp

The course, branches and balloon position come from cardiac-rig.json. The vessel is one smooth wall
with its front removed, so the lumen, the branch openings and the wall's layers all show. Drawn, not
from a patient's scan: calibers, wall thickness and the paired intercostal openings are illustrative.
"""

import json
import sys
from pathlib import Path

import numpy as np

ROOT = Path(__file__).resolve().parents[2]
sys.path[:0] = [str(ROOT / 'scripts'), str(ROOT / 'scripts/anatomy-models')]

import tissue as T  # noqa: E402
from airway import smoothstep  # noqa: E402
from fields import Field  # noqa: E402
from glb import Glb  # noqa: E402
from scipy.interpolate import CubicSpline  # noqa: E402
from scipy.spatial import cKDTree  # noqa: E402
from surface import extract, occlusion, smooth  # noqa: E402

RIG = json.loads((ROOT / 'src/features/cardiac-anatomy/content/cardiac-rig.json').read_text())
MM = 1 / 0.018  # mm per scene unit: the thoracic aorta is about 25 mm across
H = 0.5
CUT = 0.6  # the front is removed ahead of this plane, mm


def course(points, step=0.4):
    p = np.array(points, float) * MM
    t = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(p, axis=0), axis=1))])
    s = np.arange(0, t[-1] + step, step)
    return np.stack([CubicSpline(t, p[:, k])(np.minimum(s, t[-1])) for k in range(3)], 1), s / s[-1]


class Tubes:
    """Outer and lumen surfaces of joined tubes, on one grid."""

    def __init__(self, lo, hi):
        n = np.ceil((hi - lo) / H).astype(int) + 1
        self.lo, self.shape = lo, n
        self.outer = np.full(n, 30.0, np.float32)
        self.lumen = np.full(n, 30.0, np.float32)

    def add(self, path, radius, wall, blend=2.5, open_start=False, open_end=True):
        """`radius` is the outer radius along the path; an open end is cut square."""
        first, last = path[0] - path[1], path[-1] - path[-2]
        first, last = first / np.linalg.norm(first), last / np.linalg.norm(last)
        run = np.arange(1, 30)[:, None] * 0.4
        long = np.concatenate([(path[0] + first * run)[::-1] if open_start else path[:0], path, path[-1] + last * run if open_end else path[:0]])
        r = np.concatenate([np.full(29 if open_start else 0, radius[0]), radius, np.full(29 if open_end else 0, radius[-1])])
        a = np.maximum(((long.min(0) - r.max() - 5 - self.lo) / H).astype(int), 0)
        b = np.minimum(((long.max(0) + r.max() + 5 - self.lo) / H).astype(int) + 1, self.shape)
        box = tuple(slice(i, j) for i, j in zip(a, b))
        at = np.stack(np.meshgrid(*[self.lo[k] + np.arange(a[k], b[k]) * H for k in range(3)], indexing='ij'), -1)
        d, i = cKDTree(long).query(at.reshape(-1, 3), workers=8)
        d, r, i = d.reshape(at.shape[:3]), r[i].reshape(at.shape[:3]), i.reshape(at.shape[:3])
        near = (i < 60, i > len(long) - 60)  # an end's square cut must not reach another part of the course
        outer, lumen = d - r, d - r + wall
        for on, end, way, by in ((open_start, path[0], first, near[0]), (open_end, path[-1], last, near[1])):
            if on:
                outer = np.maximum(outer, np.where(by & (d < r + 6), (at - end) @ way, outer))
        for name, new in (('outer', outer), ('lumen', lumen)):
            field = getattr(self, name)[box]
            k = np.maximum(blend - np.abs(field - new), 0) / blend
            getattr(self, name)[box] = np.minimum(field, new) - k**3 * blend / 6


def taper(t, *stops):
    return np.interp(t, *zip(*stops))


def build_aorta():
    a = RIG['iabpAorta']
    trunk, t = course(a['aorta'])
    r = taper(t, (0, 14.4), (0.2, 13.6), (0.42, 12.8), (0.75, 11.6), (0.84, 9.8), (1, 9.4))
    lo = np.array([-1.72, -2.78, -0.31]) * MM
    hi = np.array([1.0, 4.04, 0.12]) * MM
    tubes = Tubes(lo, hi)
    tubes.add(trunk, r, 2.0, open_start=True, open_end=False)
    for path, radius in zip(a['archBranches'], (6.2, 4.6, 5.4)):
        p, s = course(path)
        tubes.add(p, radius + 1.8 * np.exp(-s * 9), 1.3)
    for path in a['renalBranches']:
        p, s = course(path)
        tubes.add(p, 3.9 + 1.0 * np.exp(-np.maximum(s - 0.2, 0) * 14), 1.05)
    for path in a['iliacBranches']:
        p, s = course(path)
        tubes.add(p, taper(s, (0, 8.0), (0.3, 7.2), (1, 6.4)), 1.4, blend=4.0)
    # paired intercostal openings along the back of the descending aorta
    down = trunk[(t > 0.42) & (t < 0.74)]
    for i in np.linspace(12, len(down) - 12, 8).astype(int):
        for side in (-1, 1):
            way = np.array([side * 0.42, 0.18, -0.9])
            p = down[i] + way / np.linalg.norm(way) * np.arange(6, 16, 0.3)[:, None]
            box_lo = np.maximum(((p.min(0) - 5 - lo) / H).astype(int), 0)
            box_hi = np.minimum(((p.max(0) + 5 - lo) / H).astype(int) + 1, tubes.shape)
            box = tuple(slice(i0, i1) for i0, i1 in zip(box_lo, box_hi))
            at = np.stack(np.meshgrid(*[lo[k] + np.arange(box_lo[k], box_hi[k]) * H for k in range(3)], indexing='ij'), -1)
            d = cKDTree(p).query(at.reshape(-1, 3))[0].reshape(at.shape[:3]) - 0.95
            field = tubes.lumen[box]
            k = np.maximum(1.2 - np.abs(field - d), 0) / 1.2
            tubes.lumen[box] = np.minimum(field, d) - k**3 * 0.2

    grid = Field(tubes.outer, lo, np.full(3, H))
    lumen = smooth(Field(tubes.lumen, lo, grid.h), 0.6)
    outer = smooth(grid, 0.6)
    z = lo[2] + np.arange(tubes.shape[2]) * H
    wall = Field(np.maximum(np.maximum(outer.f, -lumen.f), z[None, None, :] - CUT).astype(np.float32), lo, grid.h)
    v, faces, n = extract(wall, min_area=200, keep_largest=True)
    ao = occlusion(wall, v, n)
    inside, outside = lumen.sample(v), -outer.sample(v)
    through = np.clip(inside / np.maximum(inside + outside, 1e-3), 0, 1)  # 0 at the lumen, 1 at the outer surface

    skin = T.mix('#a9473c', '#cf8d79', smoothstep(-0.4, 1.2, T.noise(v, 11, 5, 3)) * 0.45)
    lining = T.mix('#dba592', '#c98270', smoothstep(-0.5, 1.1, T.noise(v, (7, 22, 7), 9, 3)) * 0.55)
    lamellae = 0.5 + 0.5 * np.sin(through * 2 * np.pi * 5 + T.noise(v, 6, 13))
    media = T.mix('#c4685a', '#a94a40', lamellae * 0.6)
    face = T.mix(media, T.rgb('#efd0bd')[None], smoothstep(0.2, 0.08, through))  # intima
    face = T.mix(face, T.rgb('#e2c2a4')[None], smoothstep(0.78, 0.94, through))  # adventitia
    c = T.mix(lining, skin, smoothstep(0.35, 0.65, through))
    cut = smoothstep(0.75, 0.95, n[:, 2]) * smoothstep(CUT - 0.45, CUT - 0.15, v[:, 2])
    c = T.mix(c, face, cut)
    c = c * (0.32 + 0.68 * ao[:, None]) ** np.array([0.9, 1.1, 1.1])
    print(f'aorta {len(faces)} triangles')
    return v, faces, n, c


def balloon():
    """A long slim balloon with short cones. Deflated, it is wrapped around the catheter in three folds."""
    rings, spokes = 81, 60
    y = np.linspace(-1.16, 1.16, rings)
    end = smoothstep(0, 0.13, 1.16 - np.abs(y))
    a = np.linspace(0, 2 * np.pi, spokes + 1)
    A, Y = np.meshgrid(a, y)
    E = np.repeat(end[:, None], spokes + 1, 1)
    fold = 0.5 + 0.5 * np.cos(3 * (A - 5.5 * Y))
    slack = 0.021 + E * (0.012 + 0.02 * fold**2)
    full = 0.021 + E * 0.139

    def shape(radius):
        return np.stack([np.cos(A) * radius, Y, np.sin(A) * radius], -1)

    def normals(p):
        m = np.cross(np.gradient(p, axis=0), np.gradient(p, axis=1))
        m[:, [0, -1]] = m[:, [0]] + m[:, [-1]]
        m /= np.maximum(np.linalg.norm(m, axis=2, keepdims=True), 1e-9)
        return m * np.sign((m * shape(np.ones_like(A))).sum(-1, keepdims=True).mean())

    at = np.arange(A.size).reshape(A.shape)
    q = [x.ravel() for x in (at[:-1, :-1], at[1:, :-1], at[1:, 1:], at[:-1, 1:])]
    faces = np.concatenate([np.stack([q[0], q[1], q[2]], 1), np.stack([q[0], q[2], q[3]], 1)])
    p, q = shape(slack), shape(full)
    n, m = normals(p), normals(q)
    return [x.reshape(-1, 3) for x in (p, n, q - p, m - n)] + [faces]


def rod(y0, y1, radius, spokes=28, bevel=0.25):
    """A capped, slightly rounded cylinder on the y axis."""
    b = min(bevel * radius, (y1 - y0) / 3)
    ring = [(y0, 0.0), (y0, radius - b), (y0 + b, radius), (y1 - b, radius), (y1, radius - b), (y1, 0.0)]
    a = np.linspace(0, 2 * np.pi, spokes, endpoint=False)
    v, n, faces = [], [], []
    for (ya, ra), (yb, rb) in zip(ring[:-1], ring[1:]):  # every band has its own vertices, so edges stay crisp
        slope = np.array([yb - ya, -(rb - ra)]) / np.hypot(yb - ya, rb - ra)
        start = sum(map(len, v))
        for yy, rr in ((ya, ra), (yb, rb)):
            v.append(np.stack([np.cos(a) * rr, np.full(spokes, yy), np.sin(a) * rr], 1))
            n.append(np.stack([np.cos(a) * slope[0], np.full(spokes, slope[1]), np.sin(a) * slope[0]], 1))
        i = np.arange(spokes)
        j = (i + 1) % spokes
        faces += [np.stack([i, i + spokes, j], 1) + start, np.stack([j, i + spokes, j + spokes], 1) + start]
    return np.concatenate(v), np.concatenate(faces), np.concatenate(n)


def main():
    out = Path(sys.argv[1])
    out.mkdir(parents=True, exist_ok=True)
    k = 1000  # Glb writes metres; these are scene units
    v, faces, n, c = build_aorta()
    glb = Glb()
    glb.add('IABP_Aorta_OpenLumen', v / MM * k, faces, n, c, swatch='#a9473c', roughness=0.42, normal_scale=0.22, tile=14 / MM * k, detail=('tissue', *T.detail_texture('tissue')))
    glb.save(out / 'iabp-aorta.glb')

    glb = Glb()
    p, n, inflate, turn, faces = balloon()
    glb.add('IABP_Balloon', p * k, faces, n, np.tile(T.rgb('#dfe9ec'), (len(p), 1)), swatch='#dfe9ec', roughness=0.2, opacity=0.5, two_sided=True, simplify_mm=1e-6, morphs={'Inflated': inflate * k}, morph_normals={'Inflated': turn})
    for name, y0, y1, r, tint, rough in (
        ('IABP_CentralCatheter', -1.3, 1.3, 0.0165, '#c9d0d2', 0.35),
        ('IABP_CranialMarker', 1.155, 1.2, 0.03, '#8b979c', 0.25),
        ('IABP_CaudalMarker', -1.2, -1.155, 0.03, '#8b979c', 0.25),
    ):
        p, faces, n = rod(y0, y1, r)
        glb.add(name, p * k, faces, n, np.tile(T.rgb(tint), (len(p), 1)), swatch=tint, roughness=rough, simplify_mm=1e-6)
    glb.save(out / 'iabp-balloon.glb')


if __name__ == '__main__':
    main()
