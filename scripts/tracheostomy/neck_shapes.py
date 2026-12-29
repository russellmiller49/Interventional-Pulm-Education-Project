"""Adult neck for the tracheostomy module, written as signed-distance functions in millimetres.

One set of shapes feeds the 3D meshes (build_neck.py), the painted midline section and the simulated
ultrasound (build_ultrasound.py), so the three can never disagree.

Frame, aligned with the trachea: x = patient left, y = cranial along the tracheal axis, z = anterior.
y = 0 is the lower border of the cricoid and z = 0 the axis of the tracheal lumen. The viewer tilts
this frame so that the trachea runs downward and backward from the neck into the chest.

Proportions were measured on a head-and-neck CT held in Local-Data (tracheal air column 20-22 mm
wide, cricoid 31-35 mm, carotids about 28 mm and jugular veins 35-40 mm from the midline, neck
95-115 mm wide). No surface in the model is taken from that scan.
"""

from functools import lru_cache

import numpy as np
from scipy.interpolate import PchipInterpolator
from scipy.spatial import cKDTree

RING_PITCH = 6.2
RING_COUNT = 16
RING_HEIGHT = 4.2
FIRST_RING = -4.0


def ring_y(n):
    """Centre of tracheal ring n, counted down from the cricoid."""
    return FIRST_RING - (n - 1) * RING_PITCH


# ---------------------------------------------------------------- helpers


def smin(a, b, k):
    h = np.clip(0.5 + 0.5 * (b - a) / k, 0, 1)
    return b * (1 - h) + a * h - k * h * (1 - h)


def smax(a, b, k):
    return -smin(-a, -b, k)


def table(*rows):
    rows = np.array(sorted(rows), float)
    f = PchipInterpolator(rows[:, 0], rows[:, 1:], axis=0, extrapolate=False)
    lo, hi = rows[0, 0], rows[-1, 0]
    return lambda y: f(np.clip(y, lo, hi))


def curve(points, step=0.4):
    """Dense samples along a smooth curve; extra columns (radius, ...) are interpolated with it."""
    p = np.array(points, float)
    t = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(p[:, :3], axis=0), axis=1))])
    f = PchipInterpolator(t, p, axis=0)
    return f(np.linspace(0, t[-1], max(int(t[-1] / step), 8)))


class Cloud:
    """Distance to a dense point set, less a local radius: tubes, ribbons and shells.

    Distances are exact up to FAR and held at FAR beyond it, which keeps the queries quick.
    """

    FAR = 32.0

    def __init__(self, points, radius):
        self.radius = np.broadcast_to(np.asarray(radius, float), (len(points),)).copy()
        self.tree = cKDTree(points)

    def __call__(self, p):
        reach = self.FAR + self.radius.max()
        out = np.full(len(p), self.FAR)
        near = np.flatnonzero(((p > self.tree.mins - reach) & (p < self.tree.maxes + reach)).all(1))
        if len(near):
            d, i = self.tree.query(p[near], k=3, workers=1, distance_upper_bound=reach)
            out[near] = np.minimum((d - np.append(self.radius, 0)[i]).min(1), self.FAR)
        return out


def tube(points, step=0.4):
    c = curve(points, step)
    return Cloud(c[:, :3], c[:, 3])


def ribbon(points, across=(1, 0, 0), step=0.7):
    """points: x, y, z, half width, half thickness. `across` is the width direction."""
    c = curve(points, step)
    tangent = np.gradient(c[:, :3], axis=0)
    tangent /= np.linalg.norm(tangent, axis=1, keepdims=True)
    side = np.asarray(across, float) - (tangent @ np.asarray(across, float))[:, None] * tangent
    side /= np.linalg.norm(side, axis=1, keepdims=True)
    u = np.linspace(-1, 1, int(2 * c[:, 3].max() / step) + 2)
    half = np.maximum(c[:, 3] - c[:, 4], 0.3)
    pts = c[:, None, :3] + side[:, None] * (u[None, :, None] * half[:, None, None])
    thick = c[:, 4][:, None] * (1 - 0.35 * np.abs(u) ** 3)[None]
    return Cloud(pts.reshape(-1, 3), thick.ravel())


def mirrored(shape):
    def f(p):
        q = p.copy()
        q[:, 0] = np.abs(q[:, 0])
        return shape(q)

    return f


def right(shape):
    """A shape described on the patient's left, moved to the patient's right."""

    def f(p):
        q = p.copy()
        q[:, 0] = -q[:, 0]
        return shape(q)

    return f


def union(*shapes, k=0.0):
    def f(p):
        out = shapes[0](p)
        for s in shapes[1:]:
            out = smin(out, s(p), k) if k else np.minimum(out, s(p))
        return out

    return f


def sheet(point, nu, nv, thickness):
    u, v = np.meshgrid(np.linspace(0, 1, nu), np.linspace(0, 1, nv), indexing='ij')
    pts = np.stack([np.asarray(c, float) for c in point(u.ravel(), v.ravel())], 1)
    return Cloud(pts, thickness / 2)


def smooth(t):
    t = np.clip(t, 0, 1)
    return t * t * (3 - 2 * t)


# ---------------------------------------------------------------- airway lumen and wall

# y, half width, front radius, back radius
LUMEN = table(
    (-110, 9.6, 9.0, 7.0),
    (0, 9.5, 9.0, 7.0),
    (6, 8.7, 8.8, 7.6),
    (13, 7.4, 8.6, 8.0),
    (17, 6.6, 8.4, 8.2),
    (23, 8.4, 8.6, 8.4),
    (30, 9.2, 8.6, 9.0),
    (42, 10.5, 8.2, 11.0),
    (52, 13.0, 7.0, 14.0),
    (66, 15.5, 4.0, 15.0),
    (80, 16.0, 2.0, 15.0),
)


def lumen_tube(p):
    a, front, back = LUMEN(p[:, 1]).T
    b = np.where(p[:, 2] > 0, front, back)
    q = np.sqrt((p[:, 0] / a) ** 2 + (p[:, 2] / b) ** 2)
    grad = np.sqrt((p[:, 0] / a**2) ** 2 + (p[:, 2] / b**2) ** 2) / np.maximum(q, 1e-6)
    d = (q - 1) / np.maximum(grad, 1 / a.max())
    # The membranous wall is nearly flat below the cricoid.
    flat = -p[:, 2] - 6.7
    w = smooth((2 - p[:, 1]) / 6)
    return np.where(w > 0, smax(d, flat * w + d * (1 - w), 2.2), d)


@lru_cache(None)
def folds():
    true = mirrored(tube([(0.7, 20.3, 9.2, 1.5), (3.2, 20.0, 3.5, 1.9), (6.4, 19.6, -4.2, 2.1), (6.8, 19.5, -8.0, 2.4)]))
    false = mirrored(tube([(2.4, 26.4, 8.8, 1.7), (5.2, 26.2, 3.5, 2.2), (7.8, 26.4, -3.4, 2.4), (7.6, 27.0, -8.5, 2.8)]))
    return union(true, false)


def lumen(p):
    d = lumen_tube(p)
    near = np.abs(p[:, 1] - 23) < 12
    if near.any():
        f = folds()(p[near])
        d[near] = smax(d[near], -f, 0.8)
    return d


CARINA_Y = -108.0


def bronchi(p):
    """Lumen of the distal trachea and both main bronchi, joined to the tracheal lumen."""
    q = p.copy()
    d = lumen_tube(np.stack([q[:, 0], np.maximum(q[:, 1], -100), q[:, 2]], 1))
    d = smax(d, -96.0 - q[:, 1] - 12.0 + 0.0 * d, 3.0)
    right_, left = _bronchus((-15.5, -138, -6), 7.4), _bronchus((22, -134, -8), 6.3)
    return smin(d, smin(right_(p), left(p), 1.6), 4.0)


def _bronchus(end, radius):
    side = np.sign(end[0])
    return tube([(side * 4.6, -96, 0, radius - 1.0), (side * 7.2, -110, -1.2, radius), (*end, radius)])


def carina_wall(p):
    d = bronchi(p)
    return np.maximum.reduce([d - 1.75, -d, p[:, 1] + 98.0, -132.0 - p[:, 1]])


def airway_outer(p):
    return lumen_tube(p) - 2.3


def trachea_wall(p):
    """Mucosa, membrane and fibrous wall below the cricoid; the rings are a separate shape."""
    d = lumen_tube(p)
    body = np.maximum(d - 1.75, -d)
    return np.maximum(body, p[:, 1] - 0.5)


def laryngeal_wall(p):
    d = lumen(p)
    body = np.maximum(lumen_tube(p) - 1.75, -d)
    return np.maximum(body, -p[:, 1] + 0.5)


def ring(p, n):
    """A C-shaped cartilage held in the front and sides of the wall and open behind."""
    a = np.arctan2(p[:, 0], p[:, 2])
    wob = 0.25 * np.sin(3 * a + 1.7 * n) + 0.2 * np.sin(5 * a - 2.3 * n)
    y = ring_y(n) + wob
    half = (RING_HEIGHT / 2 + (0.4 if n == 1 else 0)) * (1 - 0.16 * smooth((np.abs(a) - 1.2) / 0.9))
    radial = np.abs(lumen_tube(p) - 1.35) / 1.0
    axial = np.abs(p[:, 1] - y) / half
    d = ((radial**2.6 + axial**2.6) ** (1 / 2.6) - 1) * 1.0
    end = (np.abs(a) - 2.12) * 8.5
    return smax(d, end, 0.8)


def rings(p):
    n = np.clip(np.round((FIRST_RING - p[:, 1]) / RING_PITCH) + 1, 1, RING_COUNT)
    out = np.full(len(p), 9.0)
    for k in range(1, RING_COUNT + 1):
        m = np.abs(n - k) <= 0
        if m.any():
            out[m] = ring(p[m], k)
    return out


# ---------------------------------------------------------------- laryngeal skeleton


def _thyroid_point(w, v):
    u = np.abs(w)
    top = 21.0 - 10.5 * smooth(u / 0.24) + 1.4 * smooth((u - 0.4) / 0.5)
    bottom = 37.6 + 1.8 * np.exp(-(((u - 0.62) / 0.16) ** 2)) - 1.4 * np.exp(-(((u - 0.0) / 0.2) ** 2))
    depth = top + (bottom - top) * v
    peak = 2.4 * np.exp(-((u / 0.15) ** 2)) * np.exp(-(((depth - 24.5) / 5.5) ** 2))
    x = np.sign(w) * 21.8 * u**0.8 * (1 + 0.05 * np.sin(np.pi * v))
    return x, 51.5 - depth, 13.0 - 25.5 * u**1.12 + peak


@lru_cache(None)
def thyroid_cartilage():
    plate = sheet(lambda a, b: _thyroid_point(2 * a - 1, b), 170, 90, 2.6)
    x, y, z = (float(c) for c in _thyroid_point(np.array(1.0), np.array(0.5)))
    horns = [
        tube([(x, 36, z + 1, 2.0), (x + 0.4, 43, z - 0.8, 1.7), (x, 49, z - 2.2, 1.4), (x - 1.2, 52, z - 2.8, 1.2)]),
        tube([(x, 15, z + 1, 2.0), (x - 2.4, 9.5, z + 1.6, 1.8), (x - 5.4, 6.5, z + 3.0, 1.7)]),
    ]
    return union(plate, mirrored(union(*horns)), k=1.2)


@lru_cache(None)
def cricoid():
    """A signet ring: a low arch in front and a tall lamina behind."""

    def f(p):
        a = np.arctan2(p[:, 0], p[:, 2])
        behind = smooth((-np.cos(a) - 0.05) / 0.75)
        top, bottom = 6.0 + 14.5 * behind, 0.0 - 0.8 * behind
        wall = 3.0 + 1.6 * behind
        mid = 0.9 + wall / 2
        radial = np.abs(lumen_tube(p) - mid) / (wall / 2)
        axial = np.abs(p[:, 1] - (top + bottom) / 2) / ((top - bottom) / 2)
        return ((radial**3 + axial**3) ** (1 / 3) - 1) * 1.6

    return f


@lru_cache(None)
def arytenoids():
    body = tube([(5.4, 21, -9.4, 3.0), (4.6, 26, -10.2, 2.4), (3.6, 32, -10.6, 1.4), (3.2, 34, -10.4, 1.1)])
    vocal = tube([(5.4, 20.5, -9.0, 1.8), (6.0, 20.0, -4.6, 1.0)])
    return mirrored(union(body, vocal, k=1.0))


@lru_cache(None)
def epiglottis():
    def point(a, b):
        w = 2 * a - 1
        y = 28 + 35 * b
        half = 1.3 + 7.9 * smooth((b - 0.14) / 0.42) * (1 - 0.4 * smooth((b - 0.72) / 0.28))
        lean = 8.8 - 9.6 * smooth((b - 0.06) / 0.98)
        return w * half, y, lean - 4.0 * w * w * (half / 9.2)

    return sheet(point, 50, 90, 1.9)


@lru_cache(None)
def hyoid():
    body = tube([(0, 56, 15.6, 3.6), (6, 56, 14.8, 3.6), (11.7, 56, 11.4, 3.0)])
    horn = tube([(11.7, 56, 11.4, 2.6), (16, 56.5, 5.5, 2.3), (19.6, 57.5, -4, 1.9), (21.6, 59, -14, 1.7)])
    lesser = tube([(11.7, 57, 11.4, 1.6), (12.6, 60.5, 10.8, 1.2), (12.2, 63, 9.6, 0.7)])
    return mirrored(union(body, horn, lesser, k=1.0))


@lru_cache(None)
def membranes():
    """Cricothyroid membrane (median ligament) and thyrohyoid membrane."""

    def ct(a, b):
        w = (2 * a - 1) * 0.36
        x1, y1, z1 = _thyroid_point(w, np.ones_like(w))
        ang = np.radians(110 * w)
        x2, y2, z2 = 11.6 * np.sin(ang), np.full_like(w, 5.4), 11.4 * np.cos(ang)
        return x1 + (x2 - x1) * b, y1 + (y2 - y1) * b, z1 + (z2 - z1) * b - 0.5

    def th(a, b):
        w = 2 * a - 1
        x1, y1, z1 = _thyroid_point(w * 0.94, np.zeros_like(w))
        ang = w * 1.75
        x2, y2, z2 = 19.0 * np.sin(ang), np.full_like(w, 54.5), 14.5 * np.cos(ang)
        return x1 + (x2 - x1) * b, y1 + (y2 - y1) * b, z1 + (z2 - z1) * b

    return sheet(ct, 60, 30, 1.2), sheet(th, 110, 60, 1.2)


def cricothyroid_membrane(p):
    return membranes()[0](p)


def thyrohyoid_membrane(p):
    return membranes()[1](p)


def tongue_base(p):
    d = (np.sqrt((p[:, 0] / 20) ** 2 + ((p[:, 1] - 82) / 24) ** 2 + ((p[:, 2] - 15) / 17) ** 2) - 1) * 17
    return smax(d, 0.6 - hyoid()(p), 1.0)


# ---------------------------------------------------------------- thyroid gland


@lru_cache(None)
def _lobe():
    return tube(
        [(15.5, 21, 1.0, 3.6), (17.6, 10, 1.0, 6.4), (18.4, -4, 1.2, 8.0), (17.6, -18, 1.6, 7.6), (15.6, -29, 2.0, 4.6)]
    )


def thyroid_gland(p):
    q = p.copy()
    q[:, 0] = np.abs(q[:, 0])
    lobe = _lobe()(q * np.array([1.0, 1.0, 0.86]) + np.array([0, 0, 0.0]))
    wall = lumen_tube(p) - 2.0
    shell = np.abs(wall - 2.9) - 2.5
    top, bottom = -7.6 - 0.02 * q[:, 0] ** 2, -21.4 + 0.012 * q[:, 0] ** 2
    band = np.maximum.reduce([p[:, 1] - top, bottom - p[:, 1], -p[:, 2] - 1])
    isthmus = smax(shell, band, 2.4)
    d = smin(lobe, isthmus, 5.0)
    clear = np.minimum.reduce([wall - 0.3, cricoid()(p) - 0.4, thyroid_cartilage()(p) - 0.5])
    return smax(d, -clear, 0.6)


# ---------------------------------------------------------------- front surface that the muscles drape over


@lru_cache(None)
def _front():
    """Height map of the most anterior point of the airway, larynx and gland, softly dilated."""
    x = np.arange(-46, 46.1, 1.0)
    y = np.arange(-108, 80.1, 1.0)
    z = np.arange(30, -20, -0.5)
    gx, gy = np.meshgrid(x, y, indexing='ij')
    top = np.full(gx.shape, -14.0)
    open_ = np.ones(gx.shape, bool)
    body = lambda p: np.minimum.reduce([airway_outer(p), cricoid()(p), thyroid_cartilage()(p), hyoid()(p), thyroid_gland(p)])  # noqa: E731
    for h in z:
        if not open_.any():
            break
        p = np.stack([gx[open_], gy[open_], np.full(open_.sum(), h)], 1)
        hit = body(p) < 0
        idx = np.argwhere(open_)[hit]
        top[idx[:, 0], idx[:, 1]] = h
        open_[idx[:, 0], idx[:, 1]] = False
    from scipy import ndimage as ndi

    wide = ndi.gaussian_filter(ndi.maximum_filter(top, 7), 3.0)
    return x, y, np.maximum(wide, ndi.gaussian_filter(top, 1.6))


def front_z(x, y):
    from scipy.interpolate import RegularGridInterpolator

    gx, gy, h = _front()
    f = RegularGridInterpolator((gx, gy), h, bounds_error=False, fill_value=None)
    return f(np.stack(np.broadcast_arrays(np.asarray(x, float), np.asarray(y, float)), -1))


def draped(points, lift):
    """points: x, y, half width, half thickness. The strip lies `lift` mm in front of the viscera."""
    c = np.array(points, float)
    t = np.linspace(0, 1, 26)
    s = np.linspace(0, 1, len(c))
    c = PchipInterpolator(s, c, axis=0)(t)
    z = front_z(c[:, 0], c[:, 1]) + lift
    # Low in the neck the straps pass forward to the back of the manubrium.
    z = np.maximum(z, np.interp(-c[:, 1], [30, 48, 66, 90], [-20, 19.5 + lift, 29 + lift, 40 + lift]))
    return ribbon(np.column_stack([c[:, 0], c[:, 1], z, c[:, 2], c[:, 3]]))


@lru_cache(None)
def sternohyoid():
    return mirrored(draped([(7.0, 54, 5.4, 1.2), (8.6, 25, 6.0, 1.3), (9.6, 0, 6.6, 1.4), (11.2, -20, 7.2, 1.5), (14, -42, 8.0, 1.5), (17, -72, 8.6, 1.4)], 4.4))


@lru_cache(None)
def sternothyroid():
    return mirrored(draped([(15.5, 21, 5.2, 1.0), (14.2, 4, 7.0, 1.0), (13.0, -14, 8.2, 1.0), (11.4, -38, 8.2, 1.1), (10.6, -76, 8.0, 1.1)], 1.9))


@lru_cache(None)
def thyrohyoid_muscle():
    return mirrored(draped([(15.0, 24, 5.0, 1.1), (13.4, 38, 5.4, 1.2), (12.0, 53, 4.6, 1.0)], 1.7))


@lru_cache(None)
def cricothyroid_muscle():
    return mirrored(
        ribbon([(5.8, 2.6, 13.2, 2.6, 1.3), (9.6, 7.0, 11.2, 3.6, 1.4), (14.6, 13.4, 6.6, 4.2, 1.2)], across=(0.35, -0.75, 0.2))
    )


@lru_cache(None)
def sternomastoid():
    main = ribbon(
        [(55, 78, -28, 13, 5.2), (50, 50, -17, 13, 5.6), (42.5, 20, -3, 12.5, 5.4), (32.5, -12, 11, 11, 4.8), (20, -42, 27, 7.0, 3.8), (12.5, -64, 40.5, 4.4, 2.8)],
        across=(0.74, 0.22, -0.64),
    )
    head = ribbon([(48, 44, -14, 7, 2.6), (46.5, 28, -8.5, 8, 3.0), (44.6, 8, -3, 9, 3.4), (40.5, -20, 8, 9, 3.4), (35, -46, 22, 9, 3.0), (31, -62, 32, 9, 2.6)], across=(0.86, 0.1, -0.5))
    return mirrored(union(main, head, k=3.0))


# ---------------------------------------------------------------- vessels, nerves, esophagus


@lru_cache(None)
def innominate():
    return tube([(9, -84, 13, 6.6), (6, -72, 16.5, 6.3), (0, -59, 17.6, 6.2), (-9, -49, 14.5, 6.0), (-17, -43, 8.5, 5.6)])


@lru_cache(None)
def innominate_high():
    """A high-riding innominate artery: it crosses the front of the trachea at rings 4 and 5."""
    return tube([(9, -84, 13, 6.4), (7, -60, 17.0, 5.8), (3.5, -39, 16.8, 5.2), (-3, -27, 16.4, 4.9), (-13, -19, 14.6, 4.8), (-23.5, -14, 7, 4.6), (-29.4, -8, -2, 4.2)])


@lru_cache(None)
def arteries():
    arch = tube([(-16, -112, 22, 12), (-6, -98, 21, 12), (9, -92, 13, 12), (20, -95, 0, 11.5), (25, -112, -10, 11)])
    right_carotid = tube([(-17, -43, 8.5, 5.0), (-24, -30, 1, 4.0), (-28.5, -10, -6, 3.7), (-29.5, 20, -11, 3.6), (-30, 80, -17, 3.6)])
    right_subclavian = tube([(-17, -43, 8.5, 5.0), (-28, -42, 2, 4.8), (-46, -50, -4, 4.6), (-80, -66, -6, 4.4)])
    left_carotid = tube([(17, -88, 7, 4.6), (23, -64, 1, 4.0), (28, -34, -4, 3.7), (29.5, 0, -9, 3.6), (30, 80, -17, 3.6)])
    left_subclavian = tube([(23, -90, -3, 5.2), (29, -66, -9, 4.9), (44, -54, -10, 4.7), (80, -64, -10, 4.4)])
    return union(arch, right_carotid, right_subclavian, left_carotid, left_subclavian, k=2.0)


@lru_cache(None)
def veins():
    right_jugular = tube([(-39, 80, -14, 6.2), (-38.5, 30, -7, 6.6), (-38, -5, -1, 7.0), (-37, -34, 5, 7.2), (-34, -56, 11, 7.0), (-26, -82, 20, 7.6), (-22, -112, 20, 9)])
    left_jugular = tube([(38, 80, -14, 5.0), (37, 30, -7, 5.2), (36.5, -5, -1, 5.4), (37, -34, 5, 5.6), (36, -56, 11, 6.0)])
    left_brachiocephalic = tube([(36, -56, 11, 6.0), (22, -68, 25, 6.0), (4, -76, 30, 6.0), (-14, -84, 28, 6.4), (-24, -92, 21, 7.4)])
    subclavian = union(tube([(-34, -56, 11, 5.6), (-56, -62, 10, 5.4), (-80, -70, 6, 5.2)]), tube([(36, -56, 11, 5.6), (56, -62, 10, 5.4), (80, -70, 6, 5.2)]))
    return union(right_jugular, left_jugular, left_brachiocephalic, subclavian, k=2.0)


@lru_cache(None)
def inferior_thyroid_veins():
    left = tube([(6, -20, 13.6, 1.3), (5.5, -34, 13.6, 1.4), (6.5, -50, 24.5, 1.5), (7, -70, 27.5, 1.6)])
    right_ = tube([(-6, -20, 13.6, 1.3), (-4.5, -36, 13.6, 1.4), (-5, -50, 24.5, 1.5), (-3, -72, 28, 1.6)])
    bridge = tube([(5.6, -30, 13.7, 1.0), (0, -32, 13.6, 1.0), (-5, -33, 13.7, 1.0)])
    return union(left, right_, bridge)


def skin_depth_path(points, depth):
    """x, y, radius -> a path held `depth` mm under the skin."""
    c = np.array(points, float)
    c = PchipInterpolator(np.linspace(0, 1, len(c)), c, axis=0)(np.linspace(0, 1, 40))
    z = skin_front(c[:, 0], c[:, 1]) - depth
    return tube(np.column_stack([c[:, 0], c[:, 1], z, c[:, 2]]))


@lru_cache(None)
def anterior_jugular_veins():
    left = skin_depth_path([(12, 58, 1.4), (11, 30, 1.6), (10.5, 0, 1.7), (11.5, -26, 1.8), (13, -46, 1.9), (22, -54, 1.9)], 4.6)
    right_ = skin_depth_path([(-11, 58, 1.2), (-9.5, 30, 1.4), (-8.6, 0, 1.5), (-10.5, -26, 1.7), (-13, -46, 1.9), (-22, -54, 1.9)], 4.6)
    arch = skin_depth_path([(13, -46, 1.7), (5, -49.5, 1.7), (-5, -49.5, 1.7), (-13, -46, 1.7)], 5.0)
    return union(left, right_, arch, k=0.6)


@lru_cache(None)
def recurrent_nerves():
    left = tube([(12.5, -100, -8, 0.9), (11.0, -60, -8.2, 0.9), (10.6, -20, -8.8, 0.9), (11.4, 2, -10.4, 0.8), (13, 10, -9.6, 0.7)])
    right_ = tube([(-19, -44, 0, 0.9), (-14, -34, -7, 0.9), (-11.2, -14, -8.8, 0.9), (-11.6, 2, -10.4, 0.8), (-13, 10, -9.6, 0.7)])
    return union(left, right_)


ESOPHAGUS = table((-112, 4.6, -12.6), (-30, 4.2, -12.4), (0, 2.0, -13.4), (10, 0.4, -15.4))


def esophagus_frame(p):
    cx, cz = ESOPHAGUS(p[:, 1]).T
    return p[:, 0] - cx, p[:, 2] - cz


def esophagus(p):
    x, z = esophagus_frame(p)
    q = np.sqrt((x / 8.4) ** 2 + (z / 4.3) ** 2)
    d = (q - 1) * 4.3
    d = smax(d, -(lumen_tube(p) - 1.9), 0.6)
    return np.maximum(d, p[:, 1] - 11)


def esophageal_mucosa(p):
    x, z = esophagus_frame(p)
    return (np.sqrt((x / 5.4) ** 2 + (z / 1.6) ** 2) - 1) * 1.6


def deep_neck(p):
    """The scalene and paraspinal muscle mass that closes the back of the dissection."""
    d = smax(skin(p) + 11.0, p[:, 2] + 15 + 0.012 * np.abs(p[:, 0]) ** 1.5, 5.0)
    d = smax(d, 17.5 - np.abs(p[:, 0]), 4.0)
    clear = np.minimum.reduce([arteries()(p), veins()(p), sternomastoid()(p), innominate()(p)])
    return smax(d, 0.7 - clear, 1.5)


# ---------------------------------------------------------------- bone


def vertebra_front(y):
    return -23.5 - 0.0012 * (y + 10) ** 2


def spine(p):
    zf = vertebra_front(p[:, 1])
    unit = np.mod(p[:, 1] + 7, 19.0) - 9.5
    body = np.maximum(np.abs(unit) - 7.2, 0)
    waist = 1.4 * np.cos(np.clip(unit / 7.2, -1, 1) * np.pi / 2)
    x, z = p[:, 0], p[:, 2] - (zf - 12)
    d = (np.sqrt((x / (13.5 - waist)) ** 2 + (z / (12 - waist)) ** 2) - 1) * 11
    return np.maximum(d, np.abs(unit) - 7.6)


def discs(p):
    zf = vertebra_front(p[:, 1])
    unit = np.abs(np.mod(p[:, 1] + 7, 19.0) - 9.5)
    x, z = p[:, 0], p[:, 2] - (zf - 12)
    d = (np.sqrt((x / 13.2) ** 2 + (z / 11.8) ** 2) - 1) * 11
    return np.maximum(d, 7.1 - unit)


@lru_cache(None)
def longus():
    return mirrored(ribbon([(8, 80, -30, 7, 3), (9, 30, -24, 8, 3.4), (9.5, -20, -22, 8, 3.4), (9, -112, -30, 7, 3)]))


@lru_cache(None)
def manubrium():
    def f(p):
        x = np.abs(p[:, 0])
        top = -61 + 0.010 * x**2 - 0.00012 * x**3
        width = np.interp(-p[:, 1], [60, 74, 96, 115], [29, 31, 23, 19])
        centre = 38 + 0.42 * (-p[:, 1] - 60) + 3.0 * (x / 30) ** 2 * -1
        d = np.sqrt(np.maximum(np.abs(p[:, 2] - centre) - 2.6, 0) ** 2 + np.maximum(x - width + 3, 0) ** 2 + np.maximum(p[:, 1] - top + 3, 0) ** 2)
        return d - 3.0

    return f


@lru_cache(None)
def clavicles():
    return mirrored(tube([(17, -62, 41, 6.6), (24, -59, 40, 6.2), (40, -55, 36, 5.2), (60, -52, 27, 5.0), (84, -54, 12, 5.6)]))


# ---------------------------------------------------------------- skin and fat

# y: midline skin position, half width of the neck, extra subcutaneous fat is added by the caller
SKIN = table(
    (90, 60, 66),
    (80, 53, 63),
    (72, 43, 60),
    (64, 32, 57),
    (56, 25.0, 55),
    (46, 22.4, 53),
    (34, 21.8, 52),
    (24, 21.4, 52),
    (12, 20.6, 52),
    (4, 20.8, 53),
    (-13, 25.0, 55),
    (-28, 29.2, 61),
    (-40, 32.8, 74),
    (-50, 35.4, 100),
    (-60, 41.5, 122),
    (-66, 47.0, 132),
    (-80, 55.0, 142),
    (-112, 68.0, 150),
)
BACK = -34.0


def _skin_column(p, fat):
    zf, w = SKIN(p[:, 1]).T
    zf, w = zf + fat, w + 0.6 * fat
    b = np.where(p[:, 2] > BACK, zf - BACK, 40)
    x, z = np.abs(p[:, 0]) / w, np.abs(p[:, 2] - BACK) / b
    q = (x**2.25 + z**2.25) ** (1 / 2.25)
    return (q - 1) * np.minimum(w, b) * 0.92


def skin(p, fat=0.0):
    d = _skin_column(p, fat)
    d = smin(d, sternomastoid()(p) - 4.6 - 0.5 * fat, 9.0)
    d = smin(d, clavicles()(p) - 3.6 - 0.6 * fat, 8.0)
    d = smin(d, manubrium()(p) - 4.2 - 0.6 * fat, 9.0)
    d = smin(d, thyroid_cartilage()(p) - 3.4 - fat, 7.0)
    d = smin(d, cricoid()(p) - 4.6 - fat, 6.0)
    return d


@lru_cache(None)
def _skin_map(fat=0.0):
    x = np.arange(-64, 64.1, 1.0)
    y = np.arange(-112, 90.1, 1.0)
    gx, gy = (g.ravel() for g in np.meshgrid(x, y, indexing='ij'))
    z = np.full(gx.shape, 90.0)
    for _ in range(26):  # sphere-trace from in front
        z = z - np.clip(skin(np.stack([gx, gy, z], 1), fat), -4, 12) * 0.8
    return x, y, np.maximum(z, -40).reshape(len(x), len(y))


def skin_front(x, y, fat=0.0):
    from scipy.interpolate import RegularGridInterpolator

    gx, gy, h = _skin_map(fat)
    f = RegularGridInterpolator((gx, gy), h, bounds_error=False, fill_value=None)
    return f(np.stack(np.broadcast_arrays(np.asarray(x, float), np.asarray(y, float)), -1))


# ---------------------------------------------------------------- priority order for sections and ultrasound

TISSUES = [
    # name, shape; the first shape that contains a point owns it
    ('epiglottis', lambda p: epiglottis()(p)),
    ('tongue', tongue_base),
    ('lumen', lumen),
    ('mucosa-esophagus', esophageal_mucosa),
    ('ring', rings),
    ('cricoid', lambda p: cricoid()(p)),
    ('thyroid-cartilage', lambda p: thyroid_cartilage()(p)),
    ('arytenoid', lambda p: arytenoids()(p)),
    ('hyoid', lambda p: hyoid()(p)),
    ('folds', lambda p: np.maximum(folds()(p), lumen_tube(p) - 1.5)),
    ('wall', lambda p: np.minimum(trachea_wall(p), laryngeal_wall(p))),
    ('membrane-ct', cricothyroid_membrane),
    ('innominate', lambda p: innominate()(p)),
    ('artery', lambda p: arteries()(p)),
    ('vein', lambda p: veins()(p)),
    ('vein-inferior-thyroid', lambda p: inferior_thyroid_veins()(p)),
    ('vein-anterior-jugular', lambda p: anterior_jugular_veins()(p)),
    ('nerve', lambda p: recurrent_nerves()(p)),
    ('esophagus', esophagus),
    ('thyroid', thyroid_gland),
    ('bone-sternum', lambda p: np.minimum(manubrium()(p), clavicles()(p))),
    ('sternohyoid', lambda p: sternohyoid()(p)),
    ('sternothyroid', lambda p: sternothyroid()(p)),
    ('thyrohyoid', lambda p: thyrohyoid_muscle()(p)),
    ('cricothyroid', lambda p: cricothyroid_muscle()(p)),
    ('sternomastoid', lambda p: sternomastoid()(p)),
    ('spine', spine),
    ('disc', discs),
    ('longus', lambda p: longus()(p)),
]
