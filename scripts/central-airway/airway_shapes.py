"""Adult central airway for the therapeutic bronchoscopy module, as signed-distance functions (mm).

One tree feeds the meshes and the painted coronal section (build_airway.py) and, through
`tree.json`, the tumors, tools and cameras in the browser, so none of them can disagree.

Frame: x = patient left, y = cranial, z = anterior, with the main carina at the origin. The main
bronchi run in the coronal plane z = 0 so that one cut opens all of them. Calibers and lengths are
those of an adult: trachea 19 mm wide, right main bronchus about 2 cm to the upper lobe, left main
about 5 cm. Drawn, not scanned.
"""

import json
from functools import lru_cache
from pathlib import Path

import numpy as np
from scipy.interpolate import PchipInterpolator
from scipy.spatial import cKDTree

ROOT = Path(__file__).resolve().parents[2]
TREE = ROOT / 'src/features/therapeutic-bronchoscopy/airway/tree.json'

# id: parent, control points (x, y, z, lumen radius), first ring at, ring pitch, flat back (0-1)
BRANCHES = {
    'trachea': (None, [(0, 112, 0, 9.6), (0, 60, 0, 9.5), (0, 20, 0, 9.6), (0, 6, 0, 9.4)], 6.3, 1.0),
    'right-main': ('trachea', [(-1.5, 9, 0, 7.6), (-8, -4, 0, 7.6), (-15.5, -16.5, 0, 7.3)], 5.2, 1.0),
    'intermedius': ('right-main', [(-15.5, -16.5, 0, 6.6), (-21, -29, 0, 5.9), (-25.5, -42, 0, 5.7)], 5.0, 0.8),
    'right-lower': ('intermedius', [(-25.5, -42, 0, 5.2), (-29.5, -55, -0.5, 4.8), (-33, -68, -1, 4.2), (-37, -88, -2, 3.4)], 4.8, 0.0),
    'right-upper': ('right-main', [(-13, -14, 0, 5.0), (-22, -18.5, 0, 5.1), (-32, -19, 0, 5.0), (-39, -17.5, 0, 4.6)], 4.8, 0.0),
    'rb1': ('right-upper', [(-37, -17.5, 0, 3.4), (-45, -10, 0, 3.2), (-51, 4, 0, 2.7)], 4.4, 0.0),
    'rb2': ('right-upper', [(-37, -17.5, 0, 3.4), (-46, -17.5, -6, 3.1), (-56, -15, -14, 2.6)], 4.4, 0.0),
    'rb3': ('right-upper', [(-37, -17.5, 0, 3.4), (-46, -21, 6, 3.1), (-56, -26, 14, 2.6)], 4.4, 0.0),
    'middle': ('intermedius', [(-24.5, -40, 0, 3.4), (-27.5, -48, 7, 3.6), (-32, -58, 17, 3.2)], 4.4, 0.0),
    'rb6': ('intermedius', [(-25.5, -43, 0, 3.0), (-29, -48, -7, 3.1), (-34, -53, -17, 2.7)], 4.4, 0.0),
    'rb8': ('right-lower', [(-31, -62, 0, 3.0), (-39, -73, 0, 2.9), (-49, -88, 1, 2.4)], 4.4, 0.0),
    'left-main': ('trachea', [(1.5, 9, 0, 6.6), (9, -4.5, 0, 6.5), (22, -18, 0, 6.3), (34.5, -30.5, 0, 6.1)], 5.0, 1.0),
    'left-upper': ('left-main', [(33, -29, 0, 5.0), (43, -32.5, 0, 5.2), (52, -31.5, 0, 4.7)], 4.8, 0.0),
    'lb1': ('left-upper', [(50, -31.5, 0, 3.5), (58, -23, 0, 3.3), (63, -8, 0, 2.8)], 4.4, 0.0),
    'lb4': ('left-upper', [(50, -32, 0, 3.4), (59, -39, 0, 3.1), (68, -51, 1, 2.6)], 4.4, 0.0),
    'left-lower': ('left-main', [(33.5, -29.5, 0, 5.2), (39.5, -42, -0.5, 5.1), (44.5, -58, -1, 4.4), (48.5, -84, -2, 3.4)], 4.8, 0.0),
    'lb6': ('left-lower', [(37.5, -38, 0, 3.0), (43, -43, -7, 3.0), (49, -47, -17, 2.6)], 4.4, 0.0),
    'lb8': ('left-lower', [(43.5, -55, 0, 3.0), (52, -66, 0, 2.8), (61, -82, 1, 2.4)], 4.4, 0.0),
}
MAIN = ('trachea', 'right-main', 'left-main', 'intermedius')
WALL = 2.1


def smin(a, b, k):
    h = np.maximum(k - np.abs(a - b), 0) / k
    return np.minimum(a, b) - h * h * h * k / 6


def smax(a, b, k):
    return -smin(-a, -b, k)


def smooth(t):
    t = np.clip(t, 0, 1)
    return t * t * (3 - 2 * t)


@lru_cache(None)
def samples(step=1.0):
    """Evenly spaced samples of every branch: x, y, z, radius, distance along the branch."""
    out = {}
    for name, (_, points, _, _) in BRANCHES.items():
        p = np.array(points, float)
        t = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(p[:, :3], axis=0), axis=1))])
        fine = PchipInterpolator(t, p, axis=0)(np.linspace(0, t[-1], 2000))
        s = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(fine[:, :3], axis=0), axis=1))])
        at = np.linspace(0, s[-1], max(int(round(s[-1] / step)), 4) + 1)
        out[name] = np.column_stack([*(np.interp(at, s, fine[:, i]) for i in range(4)), at])
    return out


def write_tree():
    data = {
        name: dict(parent=BRANCHES[name][0], flat=BRANCHES[name][3], points=np.round(rows[:, :4], 3).tolist())
        for name, rows in samples(2.0).items()
    }
    TREE.write_text(json.dumps(data) + '\n')


@lru_cache(None)
def _dense(name):
    rows = samples(0.35)[name]
    return rows, cKDTree(rows[:, :3])


def branch(p, name):
    """Lumen distance of one branch, distance along it and angle from the front (rad)."""
    rows, tree = _dense(name)
    _, i = tree.query(p, k=1, workers=1)
    q = p - rows[i, :3]
    r = rows[i, 3]
    d = np.linalg.norm(q, axis=1) - r
    flat = BRANCHES[name][3]
    if flat:
        # The membranous wall closes the back of the cartilage arches.
        back = -q[:, 2] - r * (0.72 + 0.28 * (1 - flat))
        d = smax(d, back, 0.32 * r)
    t = np.gradient(rows[:, :3], axis=0)[i]
    t /= np.linalg.norm(t, axis=1, keepdims=True)
    # Angle around the branch: 0 at the front, positive toward the patient's left.
    left = np.column_stack([-t[:, 1], t[:, 0], np.zeros(len(t))])
    left /= np.maximum(np.linalg.norm(left, axis=1, keepdims=True), 1e-6)
    angle = np.arctan2((q * left).sum(1), q[:, 2])
    return d, rows[i, 4], angle, r


def lumen(p, only=None):
    d = np.full(len(p), 60.0)
    for name in only or BRANCHES:
        k = 4.0 if name in ('right-main', 'left-main') else 2.2
        d = smin(d, branch(p, name)[0], k)
    return d


def open_ends(p):
    """Positive beyond the drawn ends of the tree, so the wall is cut open there."""
    d = p[:, 1] - 110.0
    for name, rows in samples(1.0).items():
        if any(BRANCHES[b][0] == name for b in BRANCHES) and name not in ('right-lower', 'left-lower'):
            continue
        end, before = rows[-1, :3], rows[-3, :3]
        t = (end - before) / np.linalg.norm(end - before)
        q = p - end
        along = q @ t
        d = np.maximum(d, np.where(np.linalg.norm(q - along[:, None] * t, axis=1) < 9, along + 1.2, -9))
    return d


def wall_thickness(p):
    """2.1 mm centrally, thinner in the segments."""
    d = np.stack([np.abs(branch(p, n)[0]) for n in ('trachea', 'right-main', 'left-main', 'intermedius', 'right-upper', 'left-upper', 'right-lower', 'left-lower')])
    near = d.min(0)
    return WALL - 0.7 * smooth((near - 3) / 8)


def wall(p):
    d = lumen(p)
    body = np.maximum(d - wall_thickness(p), -d)
    return np.maximum(body, open_ends(p))


def rings(p):
    """C-shaped cartilage in the trachea and main bronchi, broken plates in the lobar bronchi."""
    everything = lumen(p)
    out = np.full(len(p), 9.0)
    owner = np.full(len(p), 60.0)
    for name, (_, _, pitch, flat) in BRANCHES.items():
        d, s, a, r = branch(p, name)
        mine = d < owner
        owner = np.minimum(owner, d)
        n = np.round((s - pitch * 0.5) / pitch)
        wob = 0.3 * np.sin(3 * a + 1.7 * n) + 0.2 * np.sin(5 * a - 2.3 * n)
        half = pitch * 0.33 * (1 - 0.16 * smooth((np.abs(a) - 1.2) / 0.9))
        axial = np.abs(s - (n + 0.5) * pitch - wob) / half
        thick = 0.98 if name in MAIN else 0.66
        middle = 1.28 if name in MAIN else 0.95
        radial = np.abs(everything - middle) / thick
        c = ((radial**2.6 + axial**2.6) ** (1 / 2.6) - 1) * thick
        if flat:
            c = smax(c, (np.abs(a) - 2.12) * r * 0.9, 0.8)
        else:
            gap = np.cos(2 * a + 2.1 * n) - 0.72  # irregular plates
            c = smax(c, gap * 2.2, 0.7)
        c = np.maximum(c, -s + 0.8)
        out = np.where(mine, c, out)
    ends = np.abs(p[:, 1] - 111) < 1.2
    out[ends] = np.maximum(out[ends], p[ends, 1] - 110)
    return np.maximum(out, open_ends(p) + 0.4)


# ---------------------------------------------------------------- neighbours


def tube(points, step=0.5):
    p = np.array(points, float)
    t = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(p[:, :3], axis=0), axis=1))])
    c = PchipInterpolator(t, p, axis=0)(np.linspace(0, t[-1], max(int(t[-1] / step), 8)))
    tree = cKDTree(c[:, :3])

    def f(q):
        d, i = tree.query(q, k=1, workers=1)
        return d - c[i, 3]

    return f


def union(*shapes, k=2.0):
    def f(p):
        out = shapes[0](p)
        for s in shapes[1:]:
            out = smin(out, s(p), k)
        return out

    return f


@lru_cache(None)
def aorta():
    arch = tube([(-14, 2, 34, 14.5), (-10, 26, 31, 14), (4, 41, 19, 13.4), (20, 41, 3, 12.8), (27, 28, -13, 12.3), (24, 4, -27, 12), (16, -40, -31, 11.6), (10, -110, -31, 11.2)])
    innominate = tube([(0, 48, 23, 6.5), (-6, 66, 20, 6.2), (-20, 88, 13, 6.0), (-26, 112, 10, 5.4)])
    carotid = tube([(10, 50, 16, 4.6), (15, 74, 11, 4.2), (20, 112, 8, 4.0)])
    subclavian = tube([(20, 50, 6, 5.2), (25, 76, 1, 5.0), (31, 112, -2, 4.8)])
    return union(arch, innominate, carotid, subclavian, k=5)


@lru_cache(None)
def pulmonary_artery():
    trunk = tube([(16, -62, 38, 14), (17, -34, 34, 13.4), (18, -16, 25, 13)])
    # The left artery arches over the left main bronchus and descends behind and lateral to it.
    left = tube([(18, -16, 25, 12), (26, -7, 13, 11), (34.5, -8.5, 0, 9.6), (45, -21, -10, 8.4), (52.5, -44, -9, 7.2), (57, -68, -7, 5.6), (60, -90, -6, 4.4)])
    left_upper = union(tube([(33, -4, 4, 5.4), (47, 5, 3, 4.4), (58, 20, 1, 3.2)]), tube([(50, -30, -11, 4.0), (62, -30, -9, 3.0), (72, -34, -6, 2.4)]))
    # The right artery crosses in front of the right main bronchus and comes down beside the intermedius.
    right = tube([(17, -20, 26, 11.5), (0, -20, 21, 11), (-16, -23.5, 18, 10.4), (-31, -31, 10, 8.8), (-37.5, -43, 1, 7.6), (-42, -62, -3, 5.8), (-47, -86, -4, 4.4)])
    right_upper = tube([(-16, -21, 18, 6.4), (-30, -9, 12, 5.2), (-43, 3, 6, 4.0), (-54, 16, 3, 3.0)])
    return union(trunk, left, left_upper, right, right_upper, k=4)


@lru_cache(None)
def azygos():
    return tube([(4, -100, -33, 3.8), (-1, -30, -32, 4.0), (-9, -2, -27, 4.4), (-19.5, 8, -13, 4.8), (-21, 9, 0, 5.0), (-19, 6, 13, 5.2), (-20, 4, 22, 6.0)])


@lru_cache(None)
def cava():
    return tube([(-24, 96, 20, 8.6), (-23, 40, 23, 9.2), (-24, -8, 25, 9.6), (-25, -46, 24, 10)])


@lru_cache(None)
def left_atrium():
    def f(p):
        q = np.sqrt(((p[:, 0] - 3) / 27) ** 2 + ((p[:, 1] + 68) / 25) ** 2 + ((p[:, 2] - 2) / 19) ** 2)
        body = (q - 1) * 20
        veins = np.minimum.reduce([v(p) for v in _pulmonary_veins()])
        return smin(body, veins, 7)

    return f


@lru_cache(None)
def _pulmonary_veins():
    return (
        tube([(-14, -62, 4, 6.4), (-32, -72, 1, 5.4), (-52, -92, -1, 4.0)]),
        tube([(20, -60, 5, 6.2), (34, -58, 9, 5.0), (52, -58, 14, 3.6)]),
        tube([(20, -72, 0, 6.2), (32, -84, -2, 5.4), (44, -104, -3, 4.2)]),
    )


@lru_cache(None)
def esophagus():
    return tube([(5, 112, -19, 6.4), (5.5, 50, -18.6, 6.4), (6, 8, -19, 6.6), (4, -30, -22, 6.6), (2, -110, -25, 6.6)])


NODES = [  # centre, radii: 2R, 4R, 4L, 7, 10R, 10L, 11R, 11L
    ((-15.5, 47, 2), (4.2, 7.5, 4)), ((-15.8, 22, 3), (4.4, 7, 4)), ((13.6, 13, -1), (3.2, 5.4, 3)), ((1.0, -13.5, -1), (6.2, 5.6, 5)),
    ((-22.5, -5.5, -2), (3.4, 4.4, 3)), ((13.2, -22, 0), (3.6, 3.2, 3)), ((-31.5, -28, -3), (3.6, 3.0, 3)), ((46, -40.5, -1), (3.0, 3.2, 3)),
]  # fmt: skip


def nodes(p):
    d = np.full(len(p), 60.0)
    for c, r in NODES:
        r = np.array(r, float)
        d = np.minimum(d, (np.linalg.norm((p - np.array(c)) / r, axis=1) - 1) * r.min())
    return smax(d, 0.9 - (lumen(p) - WALL), 0.8)


@lru_cache(None)
def lung_vessels():
    """Arteries and veins branching through the lung in the plane of the section."""
    rng = np.random.default_rng(12)
    kinds = ([], [])

    def grow(store, x, y, heading, r, depth):
        length = (10 + 9 * rng.random()) * (r / 2.2) ** 0.45
        bend = rng.normal(0, 0.22)
        for t in np.arange(0, length, 0.25):
            a = heading + bend * t / length
            x, y = x + 0.25 * np.cos(a), y + 0.25 * np.sin(a)
            store.append((x, y, 0.0, r * (1 - 0.18 * t / length)))
        if depth and r > 0.3:
            spread = 0.35 + 0.35 * rng.random()
            grow(store, x, y, heading + bend + spread * 0.6, r * 0.76, depth - 1)
            grow(store, x, y, heading + bend - spread, r * 0.62, depth - 1)

    fans = [(-34, -8, 2.75, 2.0), (-30, 2, 2.1, 1.7), (-36, -30, 3.3, 1.9), (-41, -52, 3.75, 2.0), (-33, 14, 1.85, 1.4), (-27, 40, 2.3, 1.1),
            (48, 2, 0.45, 2.0), (52, -14, -0.05, 1.7), (56, -44, -0.45, 1.9), (56, -60, -0.9, 1.7), (43, 18, 0.95, 1.6), (36, 56, 0.75, 1.2)]  # fmt: skip
    for x, y, a, r in fans:
        grow(kinds[0], x, y, a, r * 0.72, 5)
        grow(kinds[1], x + 3 * rng.normal(), y - 6, a - 0.12, r * 0.6, 5)
    made = []
    for store in kinds:
        c = np.array(store)
        made.append((cKDTree(c[:, :3]), c[:, 3]))

    def f(p, kind):
        tree, r = made[kind]
        d, i = tree.query(np.column_stack([p[:, :2], np.zeros(len(p))]), k=4, workers=1)
        return (d - r[i]).min(1)

    return f


def lung_edge(p):
    """Mediastinal pleura: positive in the mediastinum, negative in the lung."""
    y = p[:, 1]
    left = np.interp(y, [-112, -90, -60, -40, -28, -14, 0, 18, 40, 56, 80, 112], [36, 38, 38, 42, 47, 46, 41, 40, 38, 28, 25, 26])
    right = np.interp(y, [-112, -90, -60, -44, -28, -14, 0, 14, 30, 60, 112], [30, 30, 33, 37, 38, 32, 27, 27, 25, 25, 27])
    return np.where(p[:, 0] > 0, left - p[:, 0], right + p[:, 0])


if __name__ == '__main__':
    write_tree()
    print(TREE, TREE.stat().st_size)
