"""Adult right hemithorax for the medical thoracoscopy simulator, as signed-distance functions in mm.

One set of shapes feeds the meshes, the painted textures, the collision field, the port sites and the
structure map (build_chest.py), so the picture on the scope and the engine can never disagree.

Frame: x = patient left, y = cranial, z = anterior. x = 0 is the midline, y = 0 the level of the right
hilum. The right hemithorax lies at negative x. In the left lateral decubitus position gravity is +x.

Proportions follow an average adult chest (internal width 27 cm, depth 18 cm). Nothing is patient data.
"""

import numpy as np
from scipy.interpolate import PchipInterpolator
from scipy.spatial import cKDTree

LO = np.array([-152.0, -176.0, -108.0])
HI = np.array([16.0, 134.0, 100.0])


def smoothstep(a, b, x):
    t = np.clip((x - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


def smin(a, b, k):
    h = np.clip(0.5 + 0.5 * (b - a) / k, 0, 1)
    return b * (1 - h) + a * h - k * h * (1 - h)


def smax(a, b, k):
    return -smin(-a, -b, k)


def curve(points, step=0.7):
    """Dense samples along a smooth curve through x, y, z, radius rows."""
    p = np.array(points, float)
    t = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(p[:, :3], axis=0), axis=1))])
    return PchipInterpolator(t, p, axis=0)(np.linspace(0, t[-1], max(int(t[-1] / step), 8)))


class Tube:
    def __init__(self, points, step=0.7):
        self.c = curve(points, step)
        self.tree = cKDTree(self.c[:, :3])

    def __call__(self, p):
        d, i = self.tree.query(p, workers=-1)
        return d - self.c[i, 3]


def ellipsoid(p, centre, radii):
    q = (p - np.array(centre, float)) / np.array(radii, float)
    k0 = np.linalg.norm(q, axis=1)
    k1 = np.linalg.norm(q / np.array(radii, float), axis=1)
    return k0 * (k0 - 1) / np.maximum(k1, 1e-6)


# ---------------------------------------------------------------- rib cage

#            y     half-width  back   front
_CAGE = np.array([
    (-180,     131,       -92,   58),
    (-150,     135,       -95,   72),
    (-110,     138,       -98,   84),
    (-60,      137,       -99,   88),
    (0,        130,       -96,   84),
    (40,       116,       -89,   72),
    (70,        98,       -79,   57),
    (92,        77,       -68,   38),
    (108,       54,       -57,   18),
    (118,       34,       -47,    2),
    (124.5,      9,       -34,  -12),
    (135,        2,       -28,  -18),
], float)  # fmt: skip
_cage = PchipInterpolator(_CAGE[:, 0], _CAGE[:, 1:], axis=0)
POWER = 2.3


def cage(y):
    """Half-width, centre depth and half-depth of the inner chest wall at a level."""
    a, back, front = _cage(np.clip(y, -180, 135)).T
    return a, (back + front) / 2, (front - back) / 2


def rib_shell(p):
    """Negative inside the rib cage."""
    a, zc, b = cage(p[:, 1])
    x, z = np.abs(p[:, 0]) / a, np.abs(p[:, 2] - zc) / b
    r = (x**POWER + z**POWER) ** (1 / POWER)
    return smax((r - 1) * np.minimum(a, b) * 0.96, p[:, 1] - 122.5, 5)


def wall_t(p):
    """Position round the right chest wall: 0 at the spine, 0.5 in the mid-axillary line, 1 at the sternum."""
    a, zc, b = cage(p[:, 1])
    return np.arctan2((p[:, 2] - zc) / b, -p[:, 0] / a) / np.pi + 0.5


def wall_point(t, y):
    """The point of the smooth inner chest wall at t and level y."""
    a, zc, b = cage(y)
    th = (t - 0.5) * np.pi
    c, s = np.cos(th), np.sin(th)
    r = (np.abs(c) ** POWER + np.abs(s) ** POWER) ** (-1 / POWER)
    return np.stack([-a * r * c, y, zc + b * r * s], -1)


_POST = 111 - 21.5 * np.arange(12)
_DROP = np.array([44, 58, 62, 65, 71, 77, 80, 80, 74, 64, 48, 30], float)
_RISE = np.array([0, 2, 6, 14, 26, 38, 48, 54, 50, 0, 0, 0], float)
RIB_END = np.array([0.93, 0.95, 0.96, 0.96, 0.96, 0.96, 0.95, 0.9, 0.85, 0.74, 0.56, 0.4])
CARTILAGE = np.array([0.86, 0.87, 0.86, 0.85, 0.83, 0.81, 0.78, 0.75, 0.73, 0.7, 0.55, 0.39])


def rib_height(t):
    """Height of the centre of each right rib at t: array [..., 12]."""
    t = np.asarray(t)[..., None]
    return _POST - _DROP * smoothstep(0.06, 0.74, t) + _RISE * smoothstep(0.74, 0.97, t)


def rib_index(p):
    """Continuous rib number: 5.0 on the centre of rib 5, 5.5 half-way to rib 6."""
    h = rib_height(wall_t(p))
    y = p[:, 1]
    s = np.full(len(p), 0.0)
    s = np.where(y >= h[:, 0], 1 - (y - h[:, 0]) / 20, s)
    for i in range(11):
        hit = (y < h[:, i]) & (y >= h[:, i + 1])
        s = np.where(hit, i + 1 + (h[:, i] - y) / np.maximum(h[:, i] - h[:, i + 1], 1), s)
    return np.where(y < h[:, 11], 12 + (h[:, 11] - y) / 20, s)


def rib_mask(p, edge=0.09):
    """1 over a rib, 0 in an interspace."""
    s = rib_index(p)
    t = wall_t(p)
    near = np.clip(np.round(s), 1, 12)
    end = RIB_END[near.astype(int) - 1]
    f = np.abs(s - near)
    return smoothstep(0.31 + edge, 0.31 - edge, f) * smoothstep(end + 0.02, end - 0.02, t)


# ---------------------------------------------------------------- mediastinum

SVC = [(-17, 100, 0, 8), (-23, 74, 9, 9), (-27, 45, 13, 10), (-29, 18, 14, 10.5), (-30, 0, 14, 11), (-28, -14, 16, 12)]
AZYGOS = [
    (-9, -172, -35, 2.6), (-10, -110, -36, 3.2), (-11, -50, -37, 3.8), (-13, -8, -39, 4.2), (-17, 12, -41, 4.6),
    (-25, 25, -36, 5), (-33, 32, -24, 5.2), (-35, 32, -10, 5.4), (-31, 28, 4, 5.8), (-27, 24, 12, 6),
]  # fmt: skip
ESOPHAGUS = [(-3, 100, -30, 7), (-6, 50, -31, 8), (-9, 0, -29, 9), (-12, -60, -25, 9.5), (-7, -120, -16, 10)]
TRACHEA = [(1, 125, -18, 11), (-1, 70, -17, 11), (-4, 18, -15, 11)]
IVC = [(-24, -60, 6, 12), (-25, -90, 3, 13), (-26, -130, 0, 14)]
SUBCLAVIAN = [(-7, 78, -8, 6.5), (-15, 99, -13, 6), (-29, 113.5, -14, 5.6), (-46, 113.5, -7, 5.2), (-64, 103, 5, 5)]
HILUM = (-42.0, -3.0, -9.0)

_tubes = {k: Tube(v) for k, v in dict(svc=SVC, azygos=AZYGOS, esophagus=ESOPHAGUS, trachea=TRACHEA, ivc=IVC, subclavian=SUBCLAVIAN).items()}


def heart(p):
    c, s = np.cos(0.42), np.sin(0.42)
    q = p - np.array([10.0, -44.0, 27.0])
    q = np.stack([q[:, 0] * c + q[:, 1] * s, -q[:, 0] * s + q[:, 1] * c, q[:, 2]], 1)
    return ellipsoid(q, (0, 0, 0), (66, 53, 45))


def spine_z(y):
    return -60 - 6 * np.exp(-(((y - 10) / 75) ** 2)) + 5 * smoothstep(-90, -170, y)


def spine(p):
    y = p[:, 1]
    disc = 1.4 * np.cos((y - 100) * 2 * np.pi / 21.5)
    return np.hypot(p[:, 0], (p[:, 2] - spine_z(y)) * 0.96) - (21.5 + disc)


def core(p):
    """Everything medial of the mediastinal sheet, which lies just right of the midline."""
    y, z = p[:, 1], p[:, 2]
    half = 12 + 5 * smoothstep(20, 60, z) + 3 * smoothstep(70, 105, y)
    return -(p[:, 0] + half)


def fat_pad(p):
    lumps = [((-38, -84, 52), (20, 15, 17)), ((-45, -92, 40), (15, 12, 14)), ((-30, -70, 64), (15, 17, 12))]
    d = np.full(len(p), 99.0)
    for c, r in lumps:
        d = smin(d, ellipsoid(p, c, r), 5)
    return d


def hilum(p):
    root = ellipsoid(p, HILUM, (21, 23, 13))
    ligament = ellipsoid(p, (-31, -46, -14), (13, 34, 3.4))
    return smin(root, ligament, 6)


PARTS = {
    'fat': core, 'spine': spine, 'heart': heart, 'svc': _tubes['svc'], 'azygos': _tubes['azygos'],
    'esophagus': _tubes['esophagus'], 'trachea': _tubes['trachea'], 'ivc': _tubes['ivc'],
    'subclavian': _tubes['subclavian'], 'hilum': hilum, 'pad': fat_pad,
}  # fmt: skip
_BLEND = dict(spine=12, heart=9, svc=6, azygos=3.0, esophagus=7, trachea=8, ivc=7, subclavian=5, hilum=9, pad=4)


def mediastinum(p, parts=None):
    parts = parts or {k: f(p) for k, f in PARTS.items()}
    d = parts['fat']
    for name, k in _BLEND.items():
        d = smin(d, parts[name], k)
    return d


# ---------------------------------------------------------------- diaphragm and the space

DOME = (-68.0, -156.0, -4.0)
DOME_RADII = (80.0, 88.0, 96.0)


def dome(p):
    """Negative below the diaphragm."""
    d = ellipsoid(p, DOME, DOME_RADII)
    ripple = 0.8 * np.sin(np.arctan2(p[:, 2] - DOME[2], p[:, 0] - DOME[0]) * 13 + 1.3)
    return smin(d, p[:, 1] + 166, 6) + ripple * smoothstep(40, 75, np.hypot(p[:, 0] - DOME[0], p[:, 2] - DOME[2]))


def relief(p):
    """Ribs lift the pleura; the interspaces fall away behind it (mm toward the space)."""
    t = wall_t(p)
    fade = smoothstep(1.0, 0.84, t) * smoothstep(0.03, 0.16, t) * smoothstep(122, 88, p[:, 1])
    return (rib_mask(p, 0.2) * 2.7 - 1.3) * fade


def parts_of_space(p):
    """The three walls, each negative on the side of the pleural space."""
    return rib_shell(p) + relief(p), -mediastinum(p), -dome(p)


def cavity(p):
    """Negative inside the right pleural space."""
    a, b, c = parts_of_space(p)
    return smax(smax(a, b, 6), c, 3.5)


def hemithorax(p):
    """The space with the lung root left out: what the lung fills, since it grows from the root."""
    parts = {k: f(p) for k, f in PARTS.items() if k != 'hilum'}
    d = parts['fat']
    for name, k in _BLEND.items():
        if name != 'hilum':
            d = smin(d, parts[name], k)
    return smax(smax(rib_shell(p) + relief(p), -d, 6), -dome(p), 3.5)


# ---------------------------------------------------------------- lung

LUNG_CENTRE = np.array([-52.0, -4.0, -8.0])


def oblique_fissure(p):
    """Positive above and in front of the oblique fissure."""
    n = np.array([0.05, 0.66, 0.75])
    n /= np.linalg.norm(n)
    bow = 5 * np.sin((p[:, 0] + 60) / 38)
    return (p - np.array([-60.0, -14.0, -6.0])) @ n + bow


def horizontal_fissure(p):
    """Positive above the horizontal fissure."""
    return p[:, 1] - (-12 + 0.07 * (p[:, 0] + 60) + 3 * np.sin(p[:, 2] / 24))


def collapsed_reach(u):
    """How far the fallen lung reaches from its centre in each direction."""
    r = np.where(u[:, 0] < 0, 33.0, 27.0), np.where(u[:, 1] > 0, 40.0, 50.0), np.where(u[:, 2] > 0, 38.0, 32.0)
    return 1 / np.sqrt(sum((u[:, a] / r[a]) ** 2 for a in range(3)))


# ---------------------------------------------------------------- lines on the surfaces

PHRENIC = [(98, -4), (74, 4), (46, 14), (18, 19), (0, 23), (-22, 27), (-46, 26), (-68, 20), (-84, 12)]  # y, z
INTERNAL_THORACIC = [(78, -17), (40, -20), (0, -22), (-40, -24), (-74, -30)]  # y, x
SYMPATHETIC_T = 0.088


def on_mediastinum(yz, lift=0.0):
    """Points of the mediastinal surface seen from the side at (y, z)."""
    c = PchipInterpolator(np.arange(len(yz)), np.array(yz, float), axis=0)(np.linspace(0, len(yz) - 1, 160))
    x = np.arange(-95, 0, 0.5)
    out = []
    for y, z in c:
        p = np.stack([x, np.full_like(x, y), np.full_like(x, z)], 1)
        d = mediastinum(p)
        i = np.argmax(d < 0)
        x0 = x[i - 1] + 0.5 * d[i - 1] / max(d[i - 1] - d[i], 1e-6)
        out.append((x0 - lift, y, z))
    return np.array(out)


def on_wall(t, y, lift=0.0):
    p = wall_point(np.asarray(t, float), np.asarray(y, float))
    inward = np.stack([-p[:, 0], np.zeros(len(p)), -p[:, 2]], 1)
    inward /= np.linalg.norm(inward, axis=1, keepdims=True)
    return p + inward * (relief(p) + lift)[:, None]


def rib_line(i, n=90, lift=0.0):
    """Centre line of rib i (1-12) on the pleura."""
    t = np.linspace(0.07, RIB_END[i - 1], n)
    return on_wall(t, rib_height(t)[:, i - 1], lift)


def bundle_line(i, n=90):
    """The intercostal vessels and nerve under the lower border of rib i."""
    t = np.linspace(0.07, min(RIB_END[i - 1], 0.86), n)
    h = rib_height(t)
    below = h[:, i] if i < 12 else h[:, 11] - 20
    # Near the spine the artery lies free in the space; from the angle of the rib it is in the groove.
    f = 0.36 + 0.2 * smoothstep(0.24, 0.12, t)
    return on_wall(t, h[:, i - 1] * (1 - f) + below * f)


def sympathetic_line():
    y = np.linspace(96, -140, 220)
    return on_wall(np.full_like(y, SYMPATHETIC_T), y)


def internal_thoracic_line():
    c = np.array(INTERNAL_THORACIC, float)
    y = np.linspace(c[0, 0], c[-1, 0], 140)
    x = np.interp(-y, -c[:, 0], c[:, 1])
    a, zc, b = cage(y)
    z = zc + b * (1 - (np.abs(x) / a) ** POWER) ** (1 / POWER)
    return np.stack([x, y, z - 0.6], 1)
