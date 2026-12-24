"""Build the three Impella pump models at the CT heart's scale (0.024 scene units per mm).

  npm run cardiac:impella

Local +Y points toward the tip. CP and 5.5 have the inlet center at the origin, RP the outlet center,
and every part keeps the name and position the placement code reads. Lengths and diameters are the
nominal ones; window shapes, impeller blades and coil pitch are illustrative.
"""

import sys
from pathlib import Path

import numpy as np

ROOT = Path(__file__).resolve().parents[2]
sys.path[:0] = [str(ROOT / 'scripts'), str(ROOT / 'scripts/anatomy-models')]

import tissue as T  # noqa: E402
from fields import Field  # noqa: E402
from glb import Glb  # noqa: E402
from scipy.interpolate import CubicSpline  # noqa: E402
from surface import extract  # noqa: E402

U = 0.024
STEEL, COIL, GOLD, SHAFT = '#c3cacf', '#8f9aa2', '#d9ab48', '#1d242c'
POLYMER, SOFT, BLADE = '#a8c6ea', '#c4d6ea', '#eef1f2'


# ------------------------------------------------------------------ shapes, all in mm


def curve(points, step=0.25):
    p = np.array(points, float) / U
    t = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(p, axis=0), axis=1))])
    s = np.linspace(0, t[-1], max(int(t[-1] / step), 2) + 1)
    if len(p) == 2:
        return p[0] + (p[1] - p[0]) * (s / t[-1])[:, None]
    return CubicSpline(t, p)(s)


def frames(path):
    """Tangent and two normals that do not twist along the path."""
    t = np.gradient(path, axis=0)
    t /= np.linalg.norm(t, axis=1, keepdims=True)
    n = np.zeros_like(t)
    first = np.cross(t[0], [0, 0, 1.0])
    n[0] = first / np.linalg.norm(first)
    for i in range(1, len(t)):
        m = n[i - 1] - t[i] * (n[i - 1] @ t[i])
        n[i] = m / np.linalg.norm(m)
    return t, n, np.cross(t, n)


def tube(path, radius, spokes=24):
    """A swept tube with rounded ends."""
    r = np.broadcast_to(np.asarray(radius, float), len(path)).copy()
    q = np.linspace(0, np.pi / 2, 6)[:-1]
    t = np.gradient(path, axis=0)
    t /= np.linalg.norm(t, axis=1, keepdims=True)
    start = path[0] - t[0] * r[0] * np.cos(q)[:, None] * 0.5
    end = path[-1] + t[-1] * r[-1] * np.cos(q[::-1])[:, None] * 0.5
    p = np.concatenate([start, path, end])
    r = np.concatenate([r[0] * np.sin(q), r, r[-1] * np.sin(q[::-1])])
    r[[0, -1]] = 1e-3
    t, n, b = frames(np.concatenate([path[:1] - t[:1] * 1e-2 * np.arange(5, 0, -1)[:, None], path, path[-1:] + t[-1:] * 1e-2 * np.arange(1, 6)[:, None]]))
    a = np.linspace(0, 2 * np.pi, spokes, endpoint=False)
    out = n[:, None] * np.cos(a)[None, :, None] + b[:, None] * np.sin(a)[None, :, None]
    v = p[:, None] + out * r[:, None, None]
    along = np.gradient(np.einsum('ij,ij->i', p - p[0], t)) + 1e-9
    slope = np.clip(np.gradient(r) / along, -8, 8)
    m = out - t[:, None] * slope[:, None, None]
    m /= np.linalg.norm(m, axis=2, keepdims=True)
    return v.reshape(-1, 3), grid_faces(len(p), spokes), m.reshape(-1, 3)


def grid_faces(rings, spokes):
    i, j = np.meshgrid(np.arange(rings - 1), np.arange(spokes), indexing='ij')
    a, b = i * spokes + j, i * spokes + (j + 1) % spokes
    c, d = a + spokes, b + spokes
    f = np.stack([np.stack([a, b, c], -1), np.stack([b, d, c], -1)], -2).reshape(-1, 3)
    return f


def lathe(profile, path=None, spokes=40):
    """Turned metal: (distance along, radius) corners, each softened by a small bevel."""
    prof = np.array(profile, float)
    pts = [prof[0]]
    for a, b, c in zip(prof[:-2], prof[1:-1], prof[2:]):
        for other in (a, c):
            way = other - b
            size = np.linalg.norm(way)
            pts.append(b + way / size * min(0.14, size / 3))
    pts.append(prof[-1])
    pts = np.array(pts)
    if path is None:
        path = np.stack([np.zeros(2), [prof[:, 0].min(), prof[:, 0].max()], np.zeros(2)], 1)
        path = path[0] + (path[1] - path[0]) * np.linspace(0, 1, 60)[:, None]
    s = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(path, axis=0), axis=1))])
    t, n, b = frames(path)
    a = np.linspace(0, 2 * np.pi, spokes, endpoint=False)
    vs, ns, fs, k = [], [], [], 0
    lo = prof[:, 0].min()
    for p, q in zip(pts[:-1], pts[1:]):  # separate vertices per band keep the edges crisp
        steps = max(int(abs(q[0] - p[0]) / 1.2), 1) + 1
        band = p + (q - p) * np.linspace(0, 1, steps)[:, None]
        dx, dr = q - p
        size = np.hypot(dx, dr)
        if size < 1e-6:
            continue
        at = band[:, 0] - lo
        c = np.stack([np.interp(at, s, path[:, i]) for i in range(3)], 1)
        T_, N_, B_ = (np.stack([np.interp(at, s, m[:, i]) for i in range(3)], 1) for m in (t, n, b))
        out = N_[:, None] * np.cos(a)[None, :, None] + B_[:, None] * np.sin(a)[None, :, None]
        vs.append((c[:, None] + out * band[:, 1][:, None, None]).reshape(-1, 3))
        ns.append((out * (dx / size) - T_[:, None] * (dr / size)).reshape(-1, 3))
        fs.append(grid_faces(steps, spokes) + k)
        k += steps * spokes
    return np.concatenate(vs), np.concatenate(fs), np.concatenate(ns)


def solid(sdf, lo, hi, h=0.11):
    lo, hi = np.array(lo, float), np.array(hi, float)
    n = np.ceil((hi - lo) / h).astype(int) + 1
    at = np.stack(np.meshgrid(*[lo[k] + np.arange(n[k]) * h for k in range(3)], indexing='ij'), -1)
    v, f, m = extract(Field(sdf(at[..., 0], at[..., 1], at[..., 2]).astype(np.float32), lo, np.full(3, h)), min_area=0.5)
    return v, f, m


def soft_max(a, b, k=0.12):
    d = np.maximum(k - np.abs(a - b), 0) / k
    return np.maximum(a, b) + d * d * k / 4


def cage(center, length, radius, windows, wall=0.42):
    """A thin metal sleeve with rounded windows cut through it."""
    ring = min(1.5, length * 0.16)

    def sdf(x, y, z):
        r = np.hypot(x, z)
        shell = soft_max(np.abs(r - (radius - wall / 2)) - wall / 2, np.abs(y - center) - length / 2)
        step = 2 * np.pi / windows
        a = (np.arctan2(z, x) + step / 2) % step - step / 2
        across, half = a * radius, radius * step / 2 - 0.42
        up, tall = y - center, length / 2 - ring
        round_ = min(half * 0.95, tall * 0.95)
        dx, dy = np.abs(across) - half + round_, np.abs(up) - tall + round_
        slot = np.hypot(np.maximum(dx, 0), np.maximum(dy, 0)) + np.minimum(np.maximum(dx, dy), 0) - round_
        return soft_max(shell, -slot)

    e = radius + 0.4
    return solid(sdf, (-e, center - length / 2 - 0.4, -e), (e, center + length / 2 + 0.4, e))


def impeller(center, length, radius):
    """Two helical blades on a tapered hub."""

    def sdf(x, y, z):
        r = np.hypot(x, z)
        u = np.clip((y - center) / length + 0.5, 0, 1)
        ends = np.abs(y - center) - length / 2
        hub = np.maximum(r - radius * (0.5 - 0.3 * u), ends)
        a = (np.arctan2(z, x) - u * 3.4) % np.pi - np.pi / 2
        blade = np.maximum(np.maximum(np.abs(a) * r * 0.75 - 0.2, r - radius), ends)
        d = np.maximum(0.35 - np.abs(hub - blade), 0) / 0.35
        return np.minimum(hub, blade) - d * d * 0.0875

    e = radius + 0.4
    return solid(sdf, (-e, center - length / 2 - 0.4, -e), (e, center + length / 2 + 0.4, e))


def band(center, radius, width=1.0, thick=0.26, along=None):
    """A ring at height `center`, square to the course `along` it when there is one."""
    c, way = np.array([0, center, 0.0]), np.array([0, 1.0, 0])
    if along is not None:
        i = np.abs(along[:, 1] - center).argmin()
        c, way = along[i], frames(along)[0][i]
    path = c + way * np.linspace(-width / 2, width / 2, 9)[:, None]
    return lathe([(0, radius - 0.1), (0, radius + thick), (width, radius + thick), (width, radius - 0.1)], path)


def coil(path, radius, pitch=1.15, wire=0.13):
    s = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(path, axis=0), axis=1))])
    t, n, b = frames(path)
    at = np.linspace(0, s[-1], int(s[-1] / pitch * 14))
    c, N_, B_ = (np.stack([np.interp(at, s, m[:, i]) for i in range(3)], 1) for m in (path, n, b))
    a = at / pitch * 2 * np.pi
    return tube(c + (N_ * np.cos(a)[:, None] + B_ * np.sin(a)[:, None]) * radius, wire, spokes=5)


# ------------------------------------------------------------------ the three pumps


class Pump:
    def __init__(self, name):
        self.name, self.glb = name, Glb()

    def add(self, part, meshes, tint, *, metal=0.0, rough=0.35, opacity=1.0, rim=None, simplify=1e-6):
        """`meshes` may be several shapes, each with its own tint."""
        if not isinstance(meshes, list):
            meshes = [(meshes, tint)]
        v, f, n, c, k = [], [], [], [], 0
        for (vi, fi, ni), shade in meshes:
            turned = np.einsum('ij,ij->i', np.cross(vi[fi[:, 1]] - vi[fi[:, 0]], vi[fi[:, 2]] - vi[fi[:, 0]]), ni[fi].mean(1))
            fi = np.where((turned < 0)[:, None], fi[:, ::-1], fi)
            v.append(vi)
            f.append(fi + k)
            n.append(ni)
            c.append(np.tile(T.rgb(shade), (len(vi), 1)))
            k += len(vi)
        # Glb writes metres; the file is in scene units.
        self.glb.add(f'{self.name}_{part}', np.concatenate(v) * U * 1000, np.concatenate(f), np.concatenate(n), np.concatenate(c), swatch=tint, roughness=rough, metallic=metal, opacity=opacity, rim=rim, simplify_mm=simplify)

    def cannula(self, points, radius, pitch=1.15):
        path = curve(points)
        self.add('ReinforcedCannula', tube(path, radius, 36), POLYMER, rough=0.18, opacity=0.42, simplify=0.3)
        self.add('ReinforcementSpiral', coil(path, radius - 0.1, pitch), COIL, metal=0.75, rough=0.3)
        return path

    def outlet(self, center, length, radius, windows):
        self.add('OutletCage', [(cage(center, length, radius, windows), STEEL), (impeller(center, length * 0.72, radius - 0.75), BLADE)], STEEL, metal=0.7, rough=0.26, simplify=0.35)

    def inlet(self, center, length, radius, windows):
        self.add('InletCage', cage(center, length, radius, windows), STEEL, metal=0.7, rough=0.26, simplify=0.35)

    def pigtail(self, points):
        path = curve(points, 0.2)
        self.add('DistalPigtail', tube(path, np.interp(np.linspace(0, 1, len(path)), [0, 0.05, 0.9, 1], [1.25, 1, 1, 0.75])), SOFT, rough=0.42)

    def motor(self, points, radius):
        path = curve(points)
        size = np.linalg.norm(np.diff(path, axis=0), axis=1).sum()
        r = radius
        profile = [(0, r * 0.6), (0, r), (size * 0.12, r), (size * 0.12, r * 0.95), (size * 0.15, r * 0.95), (size * 0.15, r), (size * 0.86, r), (size * 0.97, r * 0.72), (size, r * 0.68), (size, r * 0.3)]
        self.add('MotorHousing', lathe(profile, path), STEEL, metal=0.6, rough=0.34)

    def shaft(self, points, radius):
        self.add('ProximalShaft', tube(curve(points), radius), SHAFT, rough=0.36)


def cp():
    p, r = Pump('Impella_CP'), 14 / 3 / 2
    p.pigtail(((0, 0.14, 0), (-0.04, 0.4, 0), (-0.22, 0.72, 0), (-0.24, 1.02, 0), (-0.05, 1.08, 0), (0.18, 0.94, 0), (0.22, 0.76, 0), (0.12, 0.72, 0)))
    p.inlet(0, 0.28 / U, r * 1.1, 4)
    course = p.cannula(((0, -0.13, 0), (0.11, -0.38, 0.01), (0.13, -0.63, 0.015), (0.04, -0.82, 0.006), (0, -1.0, 0)), r)
    p.add('AorticAnnulusMarker', band(-35, r, along=course), GOLD, metal=0.8, rough=0.25)
    p.outlet(-47, 0.26 / U, r * 1.1, 4)
    p.motor(((0, -1.25, 0), (0.035, -1.56, 0), (0.02, -1.92, 0)), r)
    p.add('OpenPressureArea', band(-80, 1.6, 1.2), GOLD, metal=0.8, rough=0.25)
    p.shaft(((0.02, -1.9, 0), (0.01, -2.2, 0), (0, -2.544, 0)), 1.5)
    return p


def fifty_five():
    p, r = Pump('Impella_55'), 3.5
    p.add('DistalTip', lathe([(3.8, r * 0.7), (3.8, r * 1.05), (4.5, r * 1.02), (5.3, r * 0.8), (5.8, r * 0.45), (6.0, 0.02)]), SOFT, rough=0.4)
    p.inlet(0, 0.2 / U, r * 1.06, 5)
    course = p.cannula(((0, -0.09, 0), (0.13, -0.42, 0.015), (0.18, -0.78, 0.025), (0.06, -1.16, 0.01), (0, -1.42, 0)), r)
    p.add('AorticAnnulusMarker', band(-50, r, along=course), GOLD, metal=0.8, rough=0.25)
    p.add('FiberOpticSensor', band(-1.39 / U, r, 1.0, 0.36), GOLD, metal=0.8, rough=0.25)
    p.outlet(-65, 0.3 / U, r * 1.06, 5)
    p.motor(((0, -1.7, 0), (0.025, -1.98, 0), (0.015, -2.28, 0)), 3.15)
    p.shaft(((0.015, -2.26, 0), (0.008, -2.46, 0), (0, -2.616, 0)), 1.5)
    return p


def rp():
    p, r = Pump('Impella_RP'), 11 / 3
    p.pigtail(((0, 0.15, 0), (-0.06, 0.28, 0), (-0.02, 0.4, 0), (0.12, 0.39, 0), (0.18, 0.3, 0), (0.08, 0.24, 0)))
    p.add('OutletCage', cage(0, 0.3 / U, r * 1.06, 5), STEEL, metal=0.7, rough=0.26, simplify=0.35)
    p.cannula(((0, -0.15, 0), (0.12, -0.55, 0.025), (0.35, -1.15, 0.06), (0.58, -1.9, 0.09), (0.62, -2.7, 0.09), (0.49, -3.45, 0.06), (0.25, -4.15, 0.025), (0, -4.78, 0)), r, pitch=1.6)
    p.add('DifferentialPressureSensor', band(-4.78 / U, r), GOLD, metal=0.8, rough=0.25)
    # The RP's impeller sits at its inlet, beside the motor.
    p.add('InletCage', [(cage(-205, 0.28 / U, r * 1.06, 5), STEEL), (impeller(-205, 0.2 / U, r - 0.5), BLADE)], STEEL, metal=0.7, rough=0.26, simplify=0.35)
    p.motor(((0, -5.06, 0), (0, -5.14, 0), (0, -5.23, 0)), 3.5)
    p.shaft(((0, -5.21, 0), (0, -5.26, 0), (0, -5.312, 0)), 11 / 6)
    return p


if __name__ == '__main__':
    out = Path(sys.argv[1])
    out.mkdir(parents=True, exist_ok=True)
    for name, build in (('impella-cp', cp), ('impella-55', fifty_five), ('impella-rp', rp)):
        build().glb.save(out / f'{name}.glb')
