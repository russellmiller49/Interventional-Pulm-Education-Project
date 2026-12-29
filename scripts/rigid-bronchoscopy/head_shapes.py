"""Head, mouth, throat and airway for the rigid bronchoscopy module, as signed distances in mm.

The model is written in the position the rigid scope needs: head extended, mouth open, so that a
straight barrel can lie along the y axis from the incisors to the carina. The viewer bends it back
to a pillow position with the joint weights computed here.

Frame, shared with scripts/tracheostomy/neck_shapes.py: x = patient left, y = cranial along the
trachea, z = anterior, y = 0 at the lower border of the cricoid, z = 0 on the tracheal axis. Neck,
larynx and trachea come from that file. The head is drawn in its own axes and placed by `H`:
a = toward the face, u = toward the vertex, both from the skull base at the occipital condyles.

Lengths follow published adult norms (incisors to cords about 14 cm in the open, extended position,
mouth opening 38 mm between the incisors, hard palate about 50 mm). Nothing is taken from a scan.
"""

import sys
from functools import lru_cache
from pathlib import Path

import numpy as np
from scipy import ndimage as ndi
from scipy.interpolate import PchipInterpolator, splev, splprep
from scipy.spatial import cKDTree
from skimage.measure import grid_points_in_poly

ROOT = Path(__file__).resolve().parents[2]
sys.path[:0] = [str(ROOT / 'scripts/tracheostomy'), str(ROOT / 'scripts/anatomy-models')]

import neck_shapes as N  # noqa: E402

smin, smax, smooth, tube, mirrored, union = N.smin, N.smax, N.smooth, N.tube, N.mirrored, N.union

# ---------------------------------------------------------------- frames

CONDYLE = np.array([90.6, -88.7])  # y, z of the occipital condyles
LEAN = np.radians(25.0)  # the hard palate runs 25 degrees off the trachea when the head is back
FACE = np.array([np.cos(LEAN), np.sin(LEAN)])
VERTEX = np.array([np.sin(LEAN), -np.cos(LEAN)])
GAPE = np.radians(24.0)  # jaw opening held in the model
HINGE = np.array([12.0, 12.0])  # jaw joint in head axes
GLIDE = np.array([10.0, -4.0])  # the condyles slide forward as the mouth opens
JAW_JOINT = CONDYLE + HINGE[0] * FACE + HINGE[1] * VERTEX  # centre used to close the mouth
SKULL_JOINT = np.array([88.0, -80.0])  # occiput on atlas and axis
NECK_JOINT = np.array([50.0, -36.0])  # C3 to C5


def H(*rows):
    q = np.array(rows, float)
    return CONDYLE + q[:, :1] * FACE + q[:, 1:2] * VERTEX


def jaw_axes(q, gape=GAPE, glide=GLIDE):
    """A point of the closed jaw (head axes) carried to the open position."""
    v = np.asarray(q, float) - HINGE
    c, s = np.cos(gape), np.sin(gape)
    return np.stack([v[..., 0] * c + v[..., 1] * s, -v[..., 0] * s + v[..., 1] * c], -1) + HINGE + glide


def J(*rows):
    return H(*jaw_axes(np.array(rows, float)))


def to_head(p):
    """Head axes of points: x, a, u."""
    q = p[:, 1:] - CONDYLE
    return np.stack([p[:, 0], q @ FACE, q @ VERTEX], 1)


def to_jaw(p):
    """Closed-jaw head axes of points: x, a, u."""
    q = to_head(p)
    v = q[:, 1:] - HINGE - GLIDE
    c, s = np.cos(GAPE), np.sin(GAPE)
    return np.stack([q[:, 0], v[:, 0] * c - v[:, 1] * s + HINGE[0], v[:, 0] * s + v[:, 1] * c + HINGE[1]], 1)


# ---------------------------------------------------------------- shapes drawn in the midline plane


class Plate:
    """A closed outline in the y-z plane; calling it gives the signed distance at (y, z)."""

    STEP = 0.25
    PAD = 46.0

    def __init__(self, *points, sharp=False):
        pts = np.concatenate([np.atleast_2d(p) for p in points])
        if sharp:
            ring = np.concatenate([pts, pts[:1]])
            t = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(ring, axis=0), axis=1))])
            s = np.linspace(0, t[-1], max(int(t[-1] / 0.25), 16))
            self.line = np.stack([np.interp(s, t, ring[:, i]) for i in (0, 1)], 1)
        else:
            ring = np.concatenate([pts, pts[:1]])
            tck, _ = splprep(ring.T, s=0, per=True)
            length = np.linalg.norm(np.diff(ring, axis=0), axis=1).sum()
            self.line = np.array(splev(np.linspace(0, 1, max(int(length / 0.25), 16)), tck)).T
        self.lo = self.line.min(0) - self.PAD
        self.hi = self.line.max(0) + self.PAD
        self._grid = None

    def grid(self):
        if self._grid is None:
            n = np.ceil((self.hi - self.lo) / self.STEP).astype(int) + 1
            y, z = (self.lo[k] + np.arange(n[k]) * self.STEP for k in (0, 1))
            q = np.stack([g.ravel() for g in np.meshgrid(y, z, indexing='ij')], 1)
            d, _ = cKDTree(self.line).query(q, workers=2)
            inside = grid_points_in_poly(tuple(n), (self.line - self.lo) / self.STEP)
            self._grid = np.where(inside, -d.reshape(n), d.reshape(n)).astype(np.float32)
        return self._grid

    def __call__(self, yz):
        g = self.grid()
        q = (np.clip(yz, self.lo, self.hi) - self.lo) / self.STEP
        beyond = np.linalg.norm(np.maximum(self.lo - yz, 0) + np.maximum(yz - self.hi, 0), axis=1)
        return ndi.map_coordinates(g, q.T, order=1, mode='nearest') + beyond


def flat(shape):
    return lambda p: shape()(p[:, 1:])


# Back wall of the throat, from the nasopharynx down to the esophageal inlet.
BACK_WALL = [(104, -69), (100.5, -61), (95.5, -53), (89, -44), (82, -36), (74, -28.8), (66, -23.2), (60, -20), (52, -17.6)]
TONGUE_TOP = [(48, 7.8), (54, 6.9), (60, 5.6), (66, 3), (74, -3.4), (82, -10.5), (91, -17), (99, -19), (105, -14), (108.8, -5), (110, 3)]


@lru_cache(None)
def airspace():
    """Mouth, oropharynx and nasopharynx in the midline, open at the lips."""
    return Plate(
        TONGUE_TOP,
        [(110.6, 9.2)],
        J((85.5, -55), (87.6, -49.5), (89.6, -45.2), (91.4, -45.6), (93.2, -52), (95.4, -55), (97.0, -51), (101, -46.6), (108, -48)),
        [(150, 60), (190, 30), (186, -2)],
        H((111, -43), (105.4, -46), (99, -43), (97, -36), (94.6, -36), (93.0, -45), (91.4, -45.2), (88.6, -37), (85.6, -28.5), (80, -22.5), (70, -17.2), (60, -15.6), (50, -16.6), (42, -19.8)),
        H((33.5, -26.5), (28.5, -36), (26.2, -47), (23.6, -51.2), (20.6, -46), (21.4, -36), (25.6, -26), (33.5, -18.6), (40, -14.6)),
        H((36.5, -5), (31, 1.6), (23, -0.6)),
        BACK_WALL,
        [(48, -17)],
    )


@lru_cache(None)
def soft_palate():
    return Plate(H((44, -15.2), (34, -18.2), (25.6, -26), (21.4, -36), (20.6, -46), (23.6, -51.2), (26.2, -47), (28.5, -36), (33.5, -26.5), (42, -19.8)))


@lru_cache(None)
def hard_palate():
    return Plate(H((41, -13.6), (55, -12.2), (70, -12.4), (84, -13), (95, -17), (96.5, -22), (94.4, -29), (91, -33), (88.4, -33), (85, -27), (79, -20.4), (69, -16), (58, -15), (42, -17.4)))


@lru_cache(None)
def tongue():
    return Plate(
        TONGUE_TOP[1:],
        [(109.6, 8.6), (107.4, 14), (104, 18.4), (99.6, 21), (94, 25.4), (84, 25), (72, 22), (62, 17.4), (56, 12)],
    )


@lru_cache(None)
def geniohyoid():
    return Plate([(58, 17), (72, 22.4), (86, 25.4), (96, 26), (93, 32), (82, 31), (70, 28), (59, 22.4)])


@lru_cache(None)
def symphysis():
    return Plate(J((85.4, -56), (87.6, -53.4), (92.6, -53.6), (93.4, -60), (92.6, -70), (96.6, -80), (94.6, -87), (88, -90), (81.6, -86), (80.6, -76), (82.6, -66)))


@lru_cache(None)
def upper_incisor():
    return Plate(H((92.8, -45.4), (91.0, -45.2), (87.6, -36.6), (86.4, -31), (86.8, -22), (88.6, -19.6), (90.6, -22), (93.6, -31), (94.4, -37)))


@lru_cache(None)
def lower_incisor():
    return Plate(J((90.6, -44.8), (89.0, -45.2), (86.4, -53), (85.6, -58), (86.8, -66), (88.4, -67.6), (90, -66), (91.8, -58), (92.2, -52)))


PROFILE_HEAD = [
    (105.4, -46), (110.4, -42), (109.6, -35), (110.4, -28.4), (114, -24.4), (119, -22.4), (124.0, -18), (123.6, -12), (118, -3), (110, 7), (104, 15),
    (100.4, 23), (103.4, 33), (104.4, 46), (101, 66), (90, 90), (70, 110), (42, 124), (10, 129), (-24, 125), (-56, 110), (-80, 84), (-93, 52), (-96, 22), (-90, -4),
]  # fmt: skip
PROFILE_JAW = [(76, -97), (88, -97.5), (98, -93), (105, -84), (105.4, -76), (102, -66.5), (106.6, -59), (108.6, -53), (106, -47.6), (100.6, -46.4)]
NECK_FRONT = [(46, 22.6), (34, 21.8), (24, 21.4), (12, 20.6), (4, 20.8), (-13, 25.0), (-28, 29.2), (-40, 32.8), (-50, 35.4), (-60, 41.5), (-66, 47.0), (-80, 55.0), (-124, 73.0)]
NAPE = [(-124, -126), (-90, -119), (-58, -109), (-30, -100), (-8, -95), (0, -97), (3, -104)]


@lru_cache(None)
def profile():
    """Skin of the head and neck in the midline; the open mouth cuts into it."""
    return Plate(H(*PROFILE_HEAD), NAPE[::-1], NECK_FRONT[::-1], [(56, 25.4), (65, 28.6)], J(*PROFILE_JAW), H((90, -60)))


# ---------------------------------------------------------------- spine

FRONT = N.table(
    (-124, -39), (-90, -31), (-50, -25.6), (0, -23.6), (20, -23.4), (40, -24.4), (52, -27.0), (62, -31.6), (71, -37.8), (79.5, -46), (87, -56), (92.5, -67), (95.5, -78),
)  # fmt: skip


@lru_cache(None)
def _spine_line():
    """Front of the vertebral bodies as a line with arc length, 0 at y = 2.5 (middle of C6)."""
    y = np.concatenate([np.arange(-124, 40, 0.5), np.linspace(40, 95.5, 260)])
    pts = np.column_stack([y, FRONT(y)[:, 0]])
    s = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(pts, axis=0), axis=1))])
    s -= np.interp(2.5, y, s)
    t = np.gradient(pts, axis=0)
    t /= np.linalg.norm(t, axis=1, keepdims=True)
    return pts, s, t, cKDTree(pts)


def spine_axes(p):
    """Arc length up the spine and depth behind the front of the bodies."""
    pts, s, t, tree = _spine_line()
    _, i = tree.query(p[:, 1:], workers=2)
    off = p[:, 1:] - pts[i]
    # behind is to the left of the upward tangent (toward -z)
    behind = off[:, 0] * t[i, 1] - off[:, 1] * t[i, 0]
    return s[i] + (off * t[i]).sum(1), behind


C2, ATLAS = 73.5, 99.0


def vertebrae(p):
    s, b = spine_axes(p)
    n = np.clip(np.round(s / 19.0), -7, 3)
    unit = s - n * 19.0
    waist = 1.1 * np.cos(np.clip(unit / 7.2, -1, 1) * np.pi / 2)
    d = np.maximum((np.sqrt((p[:, 0] / (13.0 - waist)) ** 2 + ((b - 8.4) / (8.4 - waist)) ** 2) - 1) * 8, np.abs(unit) - 7.7)
    axis = np.maximum((np.sqrt((p[:, 0] / 10) ** 2 + ((b - 8.0) / 7.6) ** 2) - 1) * 7, np.abs(s - C2) - 9.5)
    dens = np.sqrt((p[:, 0] / 1.1) ** 2 + (b - 9.6) ** 2 + np.maximum(np.maximum(s - 101, 78 - s), 0) ** 2) - 4.6
    return smin(d, smin(axis, dens, 4.0), 0.01)


def atlas(p):
    s, b = spine_axes(p)
    front = np.sqrt((b - 1.6) ** 2 + ((s - ATLAS) / 1.7) ** 2 + (np.maximum(np.abs(p[:, 0]) - 6, 0)) ** 2) - 2.7
    back = np.sqrt((b - 37) ** 2 + ((s - ATLAS) / 1.3) ** 2 + (np.maximum(np.abs(p[:, 0]) - 6, 0)) ** 2) - 3.4
    return np.minimum(front, back)


def discs(p):
    s, b = spine_axes(p)
    unit = np.abs(np.mod(s, 19.0) - 9.5)
    d = np.maximum((np.sqrt((p[:, 0] / 12.6) ** 2 + ((b - 8.4) / 8.2) ** 2) - 1) * 8, unit - 2.0)
    return np.maximum(d, s - 62)


def spinous(p):
    s, b = spine_axes(p)
    n = np.clip(np.round((s + 5) / 19.0), -6, 3)
    unit = s - (n * 19.0 - 5) + 0.42 * (b - 30)  # they slope down
    length = np.select([n <= -1, n >= 3], [58.0, 52.0], 46.0)
    half = np.where(n >= 3, 6.4, 4.6) * (0.8 + 0.2 * smooth((b - 34) / 12))
    d = np.maximum(np.abs(unit) - half, np.maximum(30.6 - b, b - length))
    return np.maximum(d, np.abs(p[:, 0]) - 3) - 0.6


def cord(p):
    s, b = spine_axes(p)
    return np.maximum(np.sqrt(p[:, 0] ** 2 + (b - 23.6) ** 2) - 4.4, s - 122)


def canal(p):
    s, b = spine_axes(p)
    d = np.maximum(np.maximum(np.sqrt((p[:, 0] / 1.5) ** 2 + (b - 23.8) ** 2) - 6.6, s - 112), -s - 140)
    return np.minimum(d, foramen()(p[:, 1:]))


# ---------------------------------------------------------------- skull and brain, midline outlines


@lru_cache(None)
def skull_outer():
    rows = [(98.5, 26), (98, 42), (95, 62), (84.6, 86), (66, 104), (40, 117.4), (9, 122), (-23, 118), (-52, 104), (-74, 80), (-86, 50), (-88, 20), (-80, -4), (-62, -17), (-40, -10), (-20, -5), (-4, -3), (8, -4), (22, 0), (36, 5), (44, 12), (56, 18), (72, 21), (88, 21)]
    return Plate(H(*rows))


@lru_cache(None)
def cranial_cavity():
    rows = [(88, 34), (90, 52), (85, 68), (76, 85), (60, 98), (37, 110), (9, 115), (-21, 111), (-48, 98), (-67, 77), (-79, 50), (-80, 24), (-70, 4), (-54, -7), (-34, -3), (-10, 1), (4, 6), (18, 17), (24, 28), (31, 24), (36, 28), (44, 29.5), (60, 29.5), (76, 28.6)]
    return Plate(H(*rows))


@lru_cache(None)
def cerebellum():
    return Plate(H((-22, 10), (-16, 24), (-24, 36), (-42, 40), (-62, 32), (-72, 16), (-64, 2), (-50, -3), (-34, 0)))


@lru_cache(None)
def brainstem():
    return Plate(H((-6, -14), (0, 2), (8, 14), (14, 26), (16, 38), (6, 42), (-4, 38), (-10, 24), (-14, 8), (-14, -14)))


@lru_cache(None)
def foramen():
    return Plate(H((1, -12), (3, 0), (10, 10), (4, 22), (-10, 16), (-26, 4), (-29, -6), (-24, -14)))


@lru_cache(None)
def callosum():
    return Plate(H((44, 52), (50, 60), (42, 69), (18, 75), (-10, 73), (-27, 62), (-30, 53), (-22, 55), (-6, 64), (18, 66.6), (36, 61)))


@lru_cache(None)
def sphenoid_sinus():
    return Plate(H((37, 7), (52, 9), (58, 16), (52, 23), (40, 22), (33, 14)))


@lru_cache(None)
def frontal_sinus():
    return Plate(H((94.6, 26), (96, 38), (92.6, 46), (89.4, 38), (90, 28)))


@lru_cache(None)
def nasal_septum():
    return Plate(H((40, -13.4), (33, 2), (41, 6.4), (57, 8.5), (66, 19.6), (88, 20), (98, 14), (106, 4), (117, -9.6), (119, -16), (110, -20.6), (97, -15.6), (84, -12), (70, -11.4), (55, -11.2)))


# ---------------------------------------------------------------- larynx seen from above, and the throat behind it


@lru_cache(None)
def _mounds():
    fold = tube([(8.8, 55.5, 2.6, 1.5), (10.2, 50, -1.8, 1.6), (10.0, 44.5, -5.8, 1.9), (8.0, 40.6, -8.8, 2.1), (4.7, 38.0, -11.2, 2.5), (4.3, 34, -12.0, 2.9), (4.4, 27, -11.8, 2.9)])
    cuneiform = tube([(9.2, 42.6, -7.4, 2.3), (8.9, 41.4, -8.0, 2.4)])
    return mirrored(union(fold, cuneiform, k=1.0))


@lru_cache(None)
def mounds():
    """Aryepiglottic folds with the arytenoid and cuneiform mounds."""
    bridge = tube([(-3.6, 28.0, -12.0, 2.2), (0, 27.2, -12.4, 2.0), (3.6, 28.0, -12.0, 2.2)])
    return union(_mounds(), bridge, k=1.4)


THROAT = N.table((8, 5, -13.6), (14, 9, -14.4), (20, 13.2, -15.8), (28, 16.0, -17.4), (38, 17.6, -18.0), (48, 18.4, -17.8), (56, 18.8, -18.4))
LARYNX_WALL = 3.0


def larynx_tube(p):
    return smax(N.lumen(p), p[:, 1] - 58, 2)


def throat(p):
    """The space behind and beside the larynx: piriform sinuses and postcricoid."""
    half, back = THROAT(p[:, 1]).T
    front = np.interp(p[:, 1], [14, 26, 40, 50, 58], [-9, -3, 1.0, 5.0, 7.0])
    mid, deep = (front + back) / 2, (front - back) / 2
    q = (np.abs(p[:, 0] / half) ** 2.6 + np.abs((p[:, 2] - mid) / deep) ** 2.6) ** (1 / 2.6)
    d = (q - 1) * np.minimum(half, deep) * 0.9
    return np.maximum(d, 10.0 - p[:, 1])


def larynx_body(p):
    """Everything solid of the larynx that stands in the throat."""
    top = 27.5 + (p[:, 2] + 11) * 1.62
    d = smax(N.lumen_tube(p) - LARYNX_WALL, p[:, 1] - top, 3.0)
    plate = np.maximum(np.sqrt((p[:, 0] / 9.5) ** 2 + ((p[:, 2] + 8.6) / 5.4) ** 2) * 5.4 - 5.4, p[:, 1] - 24)
    return smin(smin(d, plate, 2.5), mounds()(p), 1.4)


def mouth_half(p):
    """Half width of the mouth and throat above the larynx."""
    q = to_head(p)
    lips = smooth((q[:, 1] - 90) / 14)
    in_mouth = smooth((q[:, 1] - 34) / 26)
    nose = smooth((q[:, 2] + 26) / 10) * smooth((44 - q[:, 1]) / 10)
    w = 17.8 + 9.6 * in_mouth - 4.0 * lips - 4.0 * nose
    return w * smooth((p[:, 1] - 30) / 25) + 18.4 * (1 - smooth((p[:, 1] - 30) / 25))


def upper_airspace(p):
    d = airspace()(p[:, 1:])
    w = mouth_half(p)
    x = np.abs(p[:, 0])
    # Only the uvula hangs in the midline; on either side the palate ends in an arch.
    u = to_head(p)[:, 2]
    half = 2.5 + 1.5 * np.exp(-(((u + 45) / 3.2) ** 2)) - 0.9 * smooth((-46 - u) / 4)
    side = np.maximum.reduce([soft_palate()(p[:, 1:]) - 3.0, u + 36.5 - 0.16 * np.maximum(x - 4, 0), half - x])
    d = smin(d, side, 2.0)
    d = d + 5.0 * (x / w) ** 4  # rounded where roof and floor meet the side walls
    return smax(d, x - w, 7.0)


def pillars(p):
    """The palatal arches on either side of the uvula."""
    front = tube([(10, 103, -44, 2.2), (15.4, 95, -32, 2.4), (18, 86, -19, 2.4), (18.4, 78, -8, 2.2)])
    back = tube([(8, 95, -41, 1.8), (14.4, 88, -36, 2.2), (17.6, 78, -28, 2.2), (18, 68, -20, 2.0)])
    return mirrored(union(front, back))(p)


@lru_cache(None)
def arches():
    front = tube([(9, 104, -46, 2.0), (14.6, 97, -36, 2.6), (18.4, 88, -23, 2.8), (19.0, 78, -10, 2.6)])
    back = tube([(7, 96, -43, 1.8), (13.8, 89.5, -38, 2.4), (17.8, 79, -30, 2.5), (18.4, 68, -21, 2.2)])
    return mirrored(union(front, back))


@lru_cache(None)
def tonsils():
    return mirrored(tube([(20.0, 90, -31, 3.6), (20.2, 82, -22, 4.4), (20.2, 76, -17, 3.0)]))


def lumen(p):
    """All the air from the lips to the carina, without the epiglottis or the teeth."""
    y = p[:, 1]
    below = np.minimum(N.lumen(p), 40.0)
    low = smax(np.minimum(smax(below, y - 58, 1), throat(p)), -smax(larynx_body(p), -N.lumen(p) - 0.01, 0.01), 0.8)
    out = low.copy()
    k = y > 42
    if k.any():
        up = upper_airspace(p[k])
        up = smax(up, -arches()(p[k]), 2.0)
        up = smax(up, -tonsils()(p[k]), 2.0)
        up = smax(up, -np.maximum(larynx_body(p[k]), -N.lumen(p[k])), 0.8)
        up = np.minimum(up, np.where(y[k] < 58, low[k], 99))
        w = smooth((y[k] - 43) / 9)
        out[k] = low[k] * (1 - w) + up * w
    return out


# ---------------------------------------------------------------- teeth and gums

TOOTH_WIDTHS = (8.4, 6.8, 7.6, 7.0, 6.8, 10.2, 9.6)


def _arch(depth, half, power=2.3):
    """Points along a dental arch: x, distance behind the incisors."""
    t = np.linspace(0, 1, 400)
    x = half * np.sin(t * np.pi / 2)
    back = depth * t**power
    s = np.concatenate([[0], np.cumsum(np.hypot(np.diff(x), np.diff(back)))])
    return x, back, s


def _teeth(q, tip, edge, gum, depth, half, up):
    """q: x, a, u in the frame of the arch. Crowns point toward `edge`."""
    x, back, s = _arch(depth, half)
    out = np.full(len(q), 30.0)
    ax = np.abs(q[:, 0])
    at = 0.0
    for i, w in enumerate(TOOTH_WIDTHS):
        c = at + w / 2
        at += w
        cx, cb = np.interp(c, s, x), np.interp(c, s, back)
        tx, tb = np.interp(c + 1, s, x) - np.interp(c - 1, s, x), np.interp(c + 1, s, back) - np.interp(c - 1, s, back)
        n = np.hypot(tx, tb)
        tx, tb = tx / n, tb / n
        dx, db = ax - cx, (tip - q[:, 1]) - cb
        along, across = dx * tx + db * tb, -dx * tb + db * tx
        rise = 1.2 if i == 2 else 0.0
        low = edge + up * (0.0 if i < 5 else 2.0) - up * rise * 0.6
        h = (q[:, 2] - low) * up  # 0 at the biting edge, positive toward the root
        height = 14.0 if i < 5 else 12.0
        thick = (1.1 + 3.0 * smooth(h / 8)) if i < 2 else (2.4 + 2.0 * smooth(h / 6)) if i == 2 else np.full(len(q), 4.4 if i < 5 else 5.2)
        lean = 0.10 * (h - 6) if i < 3 else 0.0
        neck = 1 - 0.16 * smooth((h - 5) / 8)
        e = np.stack([along / (w / 2 * neck), (across + lean) / np.maximum(thick, 0.8), (h - height / 2) / (height / 2)])
        m = (np.abs(e) ** 3.2).sum(0) ** (1 / 3.2)
        size = np.minimum(np.minimum(w / 2, thick), height / 2)
        out = np.minimum(out, (m - 1) * size)
    return out


def upper_teeth(p):
    return _teeth(to_head(p), 92.0, -45.2, -34, 44.0, 28.5, 1.0)


def lower_teeth(p):
    return _teeth(to_jaw(p), 90.0, -45.0, -54, 42.0, 26.0, -1.0)


def _gum(q, tip, level, depth, half, r):
    x, back, _ = _arch(depth, half)
    line = np.column_stack([x, tip - back, np.full(len(x), level)])
    line = np.concatenate([line * [-1, 1, 1], line])
    d, _ = cKDTree(line).query(q, workers=2, distance_upper_bound=40)
    return np.minimum(d, 40) - r


def upper_gum(p):
    q = to_head(p)
    return _gum(q * [1, 1, 0.62], 89.0, -30.0 * 0.62, 44.0, 28.0, 5.6)


def lower_gum(p):
    q = to_jaw(p)
    return _gum(q * [1, 1, 0.62], 88.4, -59.5 * 0.62, 42.0, 25.6, 5.2)


# ---------------------------------------------------------------- head as a solid


def ellipsoid(q, c, r):
    v = (q - np.array(c, float)) / np.array(r, float)
    a = np.linalg.norm(v, axis=1)
    b = np.linalg.norm(v / np.array(r, float), axis=1)
    return a * (a - 1) / np.maximum(b, 1e-6)


def cone(q, a, b, ra, rb):
    a, b = np.array(a, float), np.array(b, float)
    ab = b - a
    t = np.clip(((q - a) @ ab) / (ab @ ab), 0, 1)
    return np.linalg.norm(q - a - t[:, None] * ab, axis=1) - (ra + (rb - ra) * t)


def face_solid(p):
    """The head from outside, with the jaw open; the midline follows `profile`."""
    h, j = to_head(p), to_jaw(p)
    hm, jm = np.abs(h) * [1, 0, 0] + h * [0, 1, 1], np.abs(j) * [1, 0, 0] + j * [0, 1, 1]
    d = ellipsoid(h, (0, 0, 44), (77, 104, 88))
    d = smin(d, ellipsoid(h, (0, 46, -10), (64, 60, 58)), 34)
    d = smin(d, ellipsoid(hm, (40, 66, -18), (25, 25, 26)), 24)  # cheek bones
    d = smin(d, cone(hm, (0, 96, 28), (36, 82, 28), 13, 11), 16)  # brow
    d = smax(d, -ellipsoid(hm, (32, 108, 8), (18, 17, 13)), 14)
    d = smin(d, ellipsoid(hm, (32, 84, 7), (15, 14, 12)), 5)  # lids
    d = smin(d, cone(h, (0, 96, 15), (0, 114, -13), 7, 11), 9)  # nose
    d = smin(d, ellipsoid(hm, (12, 104, -17), (8.5, 11, 8.5)), 6)
    d = smin(d, ellipsoid(h, (0, 92, -36), (27, 18, 11)), 9)  # upper lip
    jaw = ellipsoid(j, (0, 74, -72), (31, 34, 26))
    jaw = smin(jaw, ellipsoid(j, (0, 88, -83), (22, 17, 15)), 16)
    jaw = smin(jaw, cone(jm, (30, 62, -78), (50, 14, -44), 13, 13), 22)
    jaw = smin(jaw, cone(jm, (50, 14, -44), (54, 8, -8), 13, 14), 16)
    jaw = smin(jaw, ellipsoid(j, (0, 93, -54), (25, 15, 9)), 8)  # lower lip
    cheek = cone(np.stack([np.abs(p[:, 0]), p[:, 1], p[:, 2]], 1), (47, *H((44, -28))[0]), (42, *J((46, -62))[0]), 12, 12)
    d = smin(d, smin(jaw, cheek, 26), 20)
    ear = ellipsoid(hm, (81, -4, 10), (9, 19, 31))
    ear = smax(ear, -ellipsoid(hm, (92, 2, 12), (9, 11, 19)), 5)
    d = smin(d, ear, 7)
    neck = np.sqrt((p[:, 0] / 1.0) ** 2 + ((p[:, 2] + 40) / 1.0) ** 2) - 55
    neck = np.maximum(neck, p[:, 1] - 66)
    d = smin(d, neck, 30)
    return smax(d - 2.0, profile()(p[:, 1:]) + 0.02 * np.abs(p[:, 0]), 5.0)


def skin(p):
    d = face_solid(p)
    k = p[:, 1] < 60
    if k.any():
        w = smooth((60 - p[k, 1]) / 24)
        d[k] = d[k] * (1 - w) + N.skin(p[k]) * w
    return d


# ---------------------------------------------------------------- joints: how far each point follows the jaw, skull and neck

FIELD = dict(y=(-126.0, 216.0), z=(-214.0, 78.0), step=1.5)


def joint_weights():
    """Smooth weights on a grid: jaw, skull on axis, neck. Fixed on bone, spread evenly through soft tissue."""
    s = FIELD['step']
    y, z = (np.arange(*FIELD[k], s) for k in 'yz')
    gy, gz = np.meshgrid(y, z, indexing='ij')
    p = np.stack([np.zeros(gy.size), gy.ravel(), gz.ravel()], 1)
    shape = gy.shape
    head_fixed = (np.minimum.reduce([skull_outer()(p[:, 1:]), hard_palate()(p[:, 1:]) - 2, nasal_septum()(p[:, 1:]) - 1, upper_incisor()(p[:, 1:]) - 1]) < 0).reshape(shape)
    h = to_head(p)
    face = ((h[:, 2] > -22) & (h[:, 1] > -60) | ((h[:, 1] > 84) & (h[:, 2] > -47.5)) | (h[:, 2] > -2)).reshape(shape)
    jaw_fixed = (symphysis()(p[:, 1:]) - 1.5 < 0).reshape(shape)
    j = to_jaw(p)
    lip = ((j[:, 1] > 84) & (j[:, 2] < -44) & (j[:, 2] > -110)).reshape(shape)
    jaw_fixed |= lip & (gz > 0)
    head_fixed |= face & ~jaw_fixed
    arc, _ = spine_axes(p)
    arc = arc.reshape(shape)
    low = (gy < 34) & (gz > -60) | (gy < -6)
    larynx = (gy < 58) & (gz > -20) & (gz < 20)
    low |= larynx

    def spread(one, zero, rounds=5000):
        w = np.where(one, 1.0, 0.0)
        w = np.where(one | zero, w, 0.5)
        free = ~(one | zero)
        for _ in range(rounds):
            m = (np.roll(w, 1, 0) + np.roll(w, -1, 0) + np.roll(w, 1, 1) + np.roll(w, -1, 1)) / 4
            m[0], m[-1], m[:, 0], m[:, -1] = w[1], w[-2], w[:, 1], w[:, -2]
            w = np.where(free, m, w)
        return ndi.gaussian_filter(w, 1.6)

    jaw = spread(jaw_fixed, head_fixed | low | (gz < -26))
    head = head_fixed | jaw_fixed
    upper_neck = arc > 68
    skull = spread(head, low | ((arc < 78) & (np.abs(gz) > 30) & (gz < 0) & (gy > 20) & ~head))
    neck = spread(head | (upper_neck & (gz < -30)), low)
    return y, z, jaw, skull, neck


# ---------------------------------------------------------------- airway below the larynx

TRACHEA_END = -97.0


def _branch(rows):
    c = N.curve(rows, 0.5)
    tree = cKDTree(c[:, :3])
    along = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(c[:, :3], axis=0), axis=1))])
    t = np.gradient(c[:, :3], axis=0)
    t /= np.linalg.norm(t, axis=1, keepdims=True)

    def f(p):
        d, i = tree.query(p, workers=2)
        off = p - c[i, :3]
        back = -(off[:, 2] - (off * t[i]).sum(1) * t[i, 2])
        r = c[i, 3]
        # the back wall of a bronchus is flattened like that of the trachea
        return smax(d - r, back - 0.74 * r, 1.6), along[i], np.arctan2(np.linalg.norm(np.cross(off, [0, 0, 1.0]), axis=1), off[:, 2])

    return f


@lru_cache(None)
def branches():
    """x, y, z, radius. Lengths and angles are adult means: right main 25 degrees and 22 mm to the
    upper lobe, left main 45 degrees and 48 mm to the lobar carina."""
    return dict(
        right=_branch([(-3.6, -94, 0, 6.6), (-7.6, -108, -1.0, 7.6), (-16, -127, -4, 7.4), (-22.5, -142, -7, 6.0), (-28, -160, -10, 5.4), (-33, -178, -14, 4.6), (-37, -194, -18, 3.9)]),
        right_upper=_branch([(-12, -121, -3, 5.0), (-23, -126, -4, 5.2), (-34, -126, -4, 4.6), (-45, -122, -3, 4.0)]),
        middle=_branch([(-26.6, -156, -9, 4.0), (-32, -165, -2, 3.7), (-39, -176, 9, 3.2)]),
        left=_branch([(3.6, -94, 0, 6.0), (9.0, -107, -1.4, 6.8), (22, -121, -6, 6.4), (37, -137, -13, 6.2), (45, -152, -17, 5.0), (50, -170, -21, 4.4), (53, -190, -25, 3.8)]),
        left_upper=_branch([(35, -134, -12, 4.8), (46, -139, -9, 4.7), (57, -139, -4, 4.2), (66, -133, 0, 3.7)]),
    )


def tree_lumen(p):
    """Trachea below the larynx with the carina, main bronchi and lobar openings."""
    q = np.stack([p[:, 0], np.maximum(p[:, 1], TRACHEA_END + 6), p[:, 2]], 1)
    d = smax(N.lumen_tube(q), TRACHEA_END - 6 - p[:, 1], 5.0)
    if (p[:, 1] < -78).any():
        k = p[:, 1] < -78
        parts = {name: f(p[k])[0] for name, f in branches().items()}
        r = smin(parts['right'], smin(parts['right_upper'], parts['middle'], 1.6), 1.8)
        left = smin(parts['left'], parts['left_upper'], 1.8)
        d[k] = smin(d[k], np.minimum(r, left), 3.0)
    return d


def tree_rings(p):
    """Signed distance to the cartilage arches of the bronchi."""
    out = np.full(len(p), 9.0)
    for name, f in branches().items():
        d, s, a = f(p)
        n = 5.2
        axial = np.abs(np.mod(s + 1.0, n) - n / 2) / 1.7
        radial = np.abs(d - 1.25) / 0.9
        ring = ((axial**2.6 + radial**2.6) ** (1 / 2.6) - 1) * 0.9
        out = np.minimum(out, np.maximum(ring, (a - 2.1) * 6))
    return np.where(p[:, 1] < TRACHEA_END - 2, out, np.minimum(N.rings(p), 9))


def airway(p):
    """The whole airway lumen, lips to lobar bronchi."""
    y = p[:, 1]
    out = np.empty(len(p))
    up = y > 1
    if up.any():
        out[up] = lumen(p[up])
    if not up.all():
        out[~up] = tree_lumen(p[~up])
    return out


# ---------------------------------------------------------------- what owns a point of the midline section

SECTION_TISSUES = [
    ('lumen', airway),
    ('tooth', lambda p: np.minimum(upper_incisor()(p[:, 1:]), lower_incisor()(p[:, 1:]))),
    ('bone-palate', flat(hard_palate)),
    ('bone-jaw', flat(symphysis)),
    ('mucosa', lambda p: np.where(p[:, 1] > 40, upper_airspace(p) - 1.3, 9.0)),
    ('palate-soft', flat(soft_palate)),
    ('septum', flat(nasal_septum)),
    ('sinus', lambda p: np.minimum(sphenoid_sinus()(p[:, 1:]), frontal_sinus()(p[:, 1:]))),
    ('cord', cord),
    ('brainstem', flat(brainstem)),
    ('canal', canal),
    ('callosum', flat(callosum)),
    ('cerebellum', flat(cerebellum)),
    ('brain', flat(cranial_cavity)),
    ('bone-spine', lambda p: np.minimum(vertebrae(p), np.minimum(atlas(p), spinous(p)))),
    ('disc', discs),
    ('bone-skull', flat(skull_outer)),
    ('tongue', flat(tongue)),
    ('hyoid', lambda p: N.hyoid()(p)),
    ('geniohyoid', flat(geniohyoid)),
    ('mounds', lambda p: np.where((p[:, 1] > 8) & (p[:, 1] < 60), larynx_body(p), 9.0)),
]
# Structures of the neck model that keep their place, used below the hyoid only.
NECK_TISSUES = [
    (name, shape)
    for name, shape in N.TISSUES
    if name not in {'epiglottis', 'tongue', 'lumen', 'hyoid', 'spine', 'disc', 'longus', 'vein-anterior-jugular', 'folds'}
]
