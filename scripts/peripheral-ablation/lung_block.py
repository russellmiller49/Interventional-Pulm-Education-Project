"""The block of lung used by the peripheral ablation module, as branching centrelines and distances.

Frame, in millimetres: x = patient left, y = cranial, z = anterior. The block is a right upper lobe
seen from the front, so the pleura is at negative x and the hilum at positive x. The main branches
are drawn by hand so that the four lesion sites keep their distances to vessel, bronchus and pleura
(see SITES, mirrored in src/features/peripheral-ablation/engine/block.ts). Smaller branches grow
toward scattered points until they fill the lung. No surface comes from a scan.
"""

import numpy as np
from scipy.interpolate import PchipInterpolator
from scipy.spatial import cKDTree

LOW = np.array([-40.0, -34.0, -30.0])
HIGH = np.array([38.0, 36.0, 30.0])

# Visceral pleura: a sphere whose surface faces the ribs. Fissure: a gently curved sheet.
PLEURA_CENTRE = np.array([74.0, 2.0, -6.0])
PLEURA_RADIUS = 108.0
FISSURE_NORMAL = np.array([-0.42, -0.9, 0.12]) / np.linalg.norm([-0.42, -0.9, 0.12])
FISSURE_OFFSET = 33.5

SITES = {  # centre and radius of the lesion
    'clear': ((-16.0, 9.5, 1.6), 7.0),
    'vessel': ((-1.0, 8.5, 3.5), 7.5),
    'pleura': ((-26.5, 12.0, 2.0), 7.0),
    'central': ((15.4, 17.6, -3.6), 9.0),
}


def pleura(p):
    """Negative inside the lung."""
    return np.linalg.norm(p - PLEURA_CENTRE, axis=-1) - PLEURA_RADIUS


def fissure(p):
    """Positive in the lobe below."""
    s = p @ FISSURE_NORMAL
    return s - FISSURE_OFFSET - 1.4 * np.sin(p[..., 0] / 13) * np.cos(p[..., 2] / 17)


# ---------------------------------------------------------------- hand-drawn branches: x, y, z, radius

AIRWAYS = {
    'root': [(41, -13.4, -2.2, 3.0), (30, -10, -1.5, 2.9), (22, -7, -1, 2.7)],
    'target': [(22, -7, -1, 2.5), (14, -3, -0.5, 2.25), (6, 1, 0, 2.0), (0, 4, 0.2, 1.7), (-7, 7, 0.4, 1.3), (-14, 9.4, 0.8, 1.0), (-21, 11, 1.4, 0.7), (-28, 12.6, 2, 0.45)],
    'lower': [(22, -7, -1, 2.3), (15, -13, -4, 2.0), (6, -18, -8, 1.65), (-4, -20, -11, 1.25), (-14, -19, -13, 0.85), (-23, -15, -14, 0.5)],
    'front': [(15, -13, -4, 1.7), (10, -16, 5, 1.45), (1, -18, 12, 1.1), (-9, -16, 17, 0.75), (-18, -11, 20, 0.45)],
    'upper': [(22, -7, -1, 2.2), (20, 1, 5, 1.95), (14, 12, 10, 1.6), (6, 22, 13, 1.2), (-4, 29, 14, 0.75)],
    'apical': [(14, 12, 10, 1.4), (20, 23, 15, 1.1), (24, 32, 16, 0.7)],
    'back': [(6, 1, 0, 1.6), (1, 8, -9, 1.35), (-5, 17, -16, 1.0), (-13, 25, -20, 0.65)],
    'middle': [(0, 4, 0.2, 1.35), (-4, -2, 8, 1.1), (-12, -5, 15, 0.8), (-21, -4, 19, 0.5)],
}  # fmt: skip

ARTERIES = {
    'root': [(41, -6.4, -9.2, 3.8), (30, -2, -8.5, 3.6), (22, 1.5, -8, 3.4)],
    # Four millimetres across where it passes behind the 'vessel' site.
    'target': [(22, 1.5, -8, 2.7), (14, 4.6, -8.2, 2.2), (6, 7, -8.6, 2.0), (-2, 9.4, -8.9, 2.0), (-9, 14.4, -12.8, 1.45), (-17, 18.6, -15.6, 1.05), (-25, 20, -15, 0.6)],
    'lower': [(22, 1.5, -8, 2.6), (17, -7.6, -11, 2.3), (8, -13, -14, 1.8), (-3, -16, -17, 1.3), (-14, -16.6, -19, 0.9), (-23, -12, -20, 0.55)],
    'upper': [(30, -2, -8.5, 2.5), (33.4, 8, -4, 2.2), (31, 20, 3, 1.8), (24, 29, 7, 1.3), (13, 33, 8, 0.8)],
    'front': [(17, -7.6, -11, 1.9), (16, -17.6, -2, 1.65), (11, -21, 7, 1.35), (1, -22.4, 14, 1.0), (-9, -20, 20, 0.65)],
    'near': [(22, 1.5, -8, 1.9), (19.6, -1.6, 0, 1.75), (10, 7, 6.6, 1.3), (3, 14, 13, 0.95), (-6, 21, 18, 0.6)],
}  # fmt: skip

VEINS = {
    'root': [(41, -23, 8, 3.6), (30, -20.4, 9, 3.3), (20, -22, 12, 2.7), (10, -25, 11, 2.0), (-2, -25.4, 5, 1.5), (-14, -21, -2, 1.0), (-22, -15, -4, 0.6)],
    'front': [(30, -20.4, 9, 2.6), (27, -9, 14.6, 2.3), (17, -3, 18, 1.9), (5, 1, 19.6, 1.5), (-7, 4, 19.4, 1.1), (-19, 6, 15, 0.65)],
    'upper': [(27, -9, 14.6, 2.0), (28, 6, 17, 1.7), (19, 20, 20, 1.3), (8, 27, 21, 0.9), (-3, 31, 20, 0.55)],
    'back': [(41, -20, -18, 2.6), (28, -17, -20, 2.3), (14, -5, -22, 1.9), (3, 6, -23, 1.5), (-8, 17, -24, 1.0), (-17, 24, -23, 0.6)],
}  # fmt: skip


def dense(points, step=0.35):
    p = np.array(points, float)
    t = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(p[:, :3], axis=0), axis=1))])
    return PchipInterpolator(t, p, axis=0)(np.linspace(0, t[-1], max(int(t[-1] / step), 6)))


def grow(trunks, seeds, tip, reach=15.0, kill=3.2, step=1.3, rounds=60, keep=None, floor=0.12):
    """Space colonisation: branches advance toward nearby seeds until each seed has been reached."""
    pos, parent, radius = [], [], []
    for points in trunks.values():
        c = dense(points, step)
        first = len(pos)
        for i, row in enumerate(c):
            pos.append(row[:3])
            parent.append(first + i - 1 if i else -1)
            radius.append(row[3])
    fixed = len(pos)
    # A seed that all but touches a drawn branch would only leave a stub on it.
    d, near = cKDTree(np.array(pos)).query(seeds)
    seeds = seeds[d > np.array(radius)[near] + 2.4]
    for _ in range(rounds):
        if not len(seeds):
            break
        nodes = np.array(pos)
        d, near = cKDTree(nodes).query(seeds)
        live = d < reach
        pull = {}
        for i in np.flatnonzero(live):
            pull.setdefault(near[i], []).append((seeds[i] - nodes[near[i]]) / max(d[i], 1e-6))
        for n, ways in pull.items():
            way = np.mean(ways, axis=0)
            if parent[n] >= 0:  # a branch leaves its parent at an angle and then holds its course
                back = nodes[n] - nodes[parent[n]]
                way = way + 0.55 * back / max(np.linalg.norm(back), 1e-6)
            length = np.linalg.norm(way)
            if length < 0.2:
                continue
            q = nodes[n] + way / length * step
            if keep is not None and not keep(q[None])[0]:
                continue
            pos.append(q)
            parent.append(n)
            radius.append(0.0)
        d, _ = cKDTree(np.array(pos)).query(seeds)
        seeds = seeds[d > kill]
    pos, parent, radius = np.array(pos), np.array(parent), np.array(radius)
    # Drop twigs that barely leave their branch.
    kids = np.bincount(parent[parent >= 0], minlength=len(pos))
    drop = np.zeros(len(pos), bool)
    for tip_at in [i for i in range(fixed, len(pos)) if kids[i] == 0]:
        chain, i = [], tip_at
        while i >= fixed and kids[i] <= 1:
            chain.append(i)
            i = parent[i]
        if len(chain) * step < 3.5 + (radius[i] if i < fixed else 0):
            drop[chain] = True
    order = np.cumsum(~drop) - 1
    parent = np.where(parent >= 0, order[parent], -1)[~drop]
    pos, radius = pos[~drop], radius[~drop]
    # Radii of the grown twigs add up from their tips, and stay thinner than the branch they leave.
    power = np.zeros(len(pos))
    kids = np.zeros(len(pos), int)
    for i in range(len(pos) - 1, fixed - 1, -1):
        if kids[i] == 0:
            power[i] = tip**2.7
        if parent[i] >= fixed:
            power[parent[i]] += power[i]
            kids[parent[i]] += 1
    grown = np.arange(len(pos)) >= fixed
    radius[grown] = power[grown] ** (1 / 2.7)
    for i in range(fixed, len(pos)):
        radius[i] = min(radius[i], 0.6 * radius[parent[i]] if parent[i] < fixed else radius[parent[i]])
    # Twigs thin out over their last centimetre.
    ahead = np.zeros(len(pos))
    for i in range(len(pos) - 1, fixed - 1, -1):
        ahead[parent[i]] = max(ahead[parent[i]], ahead[i] + step)
    taper = 0.4 + 0.6 * np.minimum(ahead / 9.0, 1)
    radius[grown] = np.maximum(radius[grown] * taper[grown], floor)
    segments = [(pos[parent[i]], pos[i], radius[parent[i]], radius[i], i >= fixed) for i in range(len(pos)) if parent[i] >= 0]
    return segments


def cloud(segments, step=0.22):
    """Points and radii along every segment. A twig starts inside its parent at its own calibre."""
    pts, rad = [], []
    for a, b, ra, rb, grown in segments:
        n = max(int(np.linalg.norm(b - a) / step), 2)
        t = np.linspace(0, 1, n)[:, None]
        pts.append(a + (b - a) * t)
        rad.append((np.full(n, rb) if grown and ra > rb * 1.25 else ra + (rb - ra) * t[:, 0]))
    return np.concatenate(pts), np.concatenate(rad)


class Tree:
    """Distance to a branching tube. Points are kept by calibre, so that a wide branch is not missed
    where a twig's own points lie closer."""

    EDGES = (0, 0.5, 0.8, 1.2, 1.8, 2.6, 9)

    def __init__(self, segments):
        self.points, self.radius = cloud(segments)
        self.classes = []
        for lo, hi in zip(self.EDGES[:-1], self.EDGES[1:]):
            m = (self.radius >= lo) & (self.radius < hi)
            if m.any():
                self.classes.append((cKDTree(self.points[m]), self.radius[m]))

    def __call__(self, p, far=9.0, grow=None):
        """Distance to the surface and the calibre there. `grow` maps a radius to another one."""
        out, calibre = np.full(len(p), far), np.zeros(len(p))
        for tree, radius in self.classes:
            own = grow(radius) if grow else radius
            d, i = tree.query(p, k=2, workers=-1, distance_upper_bound=far + own.max())
            s = np.where(np.isfinite(d), d - np.append(own, 0)[i], far)
            best = s.argmin(1)
            row = np.arange(len(p))
            closer = s[row, best] < out
            out[closer] = s[row, best][closer]
            calibre[closer] = np.append(radius, 0)[i[row, best]][closer]
        return out, calibre


def seeds(rng, count, gap, inside):
    p = rng.random((count * 12, 3)) * (HIGH - LOW) + LOW
    p = p[inside(p)]
    kept = []
    tree = None
    for q in p:
        if tree is not None and np.min(np.linalg.norm(np.array(kept) - q, axis=1)) < gap:
            continue
        kept.append(q)
        tree = True
        if len(kept) >= count:
            break
    return np.array(kept)


def in_lobe(margin):
    return lambda p: (pleura(p) < -margin) & (fissure(p) < -margin)


def smooth_paths(trunks):
    """The hand-drawn branches as short segments."""
    out = []
    for points in trunks.values():
        c = dense(points, 0.8)
        out += [(c[i, :3], c[i + 1, :3], c[i, 3], c[i + 1, 3], False) for i in range(len(c) - 1)]
    return out


def lobe_below(rng):
    """A few vessels of the next lobe, seen beyond the fissure."""
    art = {'a': [(20, -36, -6, 1.8), (6, -33.5, -4, 1.4), (-8, -30, -2, 1.0), (-20, -25.5, 0, 0.6)]}
    vein = {'a': [(16, -36, 8, 1.4), (0, -34, 9, 1.1), (-14, -30.6, 9, 0.7), (-24, -26, 8, 0.45)]}
    return art, vein


def trees():
    rng = np.random.default_rng(20)
    lobe = in_lobe(2.2)
    s = seeds(rng, 420, 4.6, lobe)
    airway = grow(AIRWAYS, s, tip=0.34, keep=in_lobe(3.0))
    # Arteries run with the airways, so they are drawn to the same points, a little to one side.
    artery = grow(ARTERIES, s + rng.normal(0, 0.9, s.shape) + [0, 0.8, -0.8], tip=0.34, floor=0.27, kill=2.6, keep=in_lobe(1.6))
    # Veins drain the spaces between them.
    v = seeds(rng, 900, 3.4, lobe)
    bronchi = cKDTree(np.array([b for _, b, _, _, _ in airway]))
    v = v[bronchi.query(v)[0] > 4.2]
    vein = grow(VEINS, v, tip=0.34, floor=0.27, kill=2.8, keep=in_lobe(1.6))
    below_a, below_v = lobe_below(rng)
    b = seeds(rng, 60, 5.0, lambda p: (pleura(p) < -2) & (fissure(p) > 2.2))
    keep = lambda p: (pleura(p) < -1.6) & (fissure(p) > 1.6)  # noqa: E731
    artery += grow(below_a, b, tip=0.34, floor=0.27, keep=keep)
    vein += grow(below_v, b + [0, 0, 3.0], tip=0.34, floor=0.27, keep=keep)
    return dict(airway=airway, artery=artery, vein=vein)
