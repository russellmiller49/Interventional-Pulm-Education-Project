"""Airway centreline and cartilage pattern.

CT resolves the lumen, not individual rings, so ring spacing and the membranous wall are drawn from
normal anatomy: C-shaped rings about 5.5 mm apart in the trachea, a flat posterior membrane down to
the lobar bronchi, and irregular plates beyond.
"""

import numpy as np
from scipy import sparse
from scipy.sparse.csgraph import dijkstra
from scipy.spatial import cKDTree
from skimage.morphology import skeletonize

from surface import resample

SUPERIOR = np.array([0.0, 1.0, 0.0])
POSTERIOR = np.array([0.0, 0.0, -1.0])


def smoothstep(a, b, x):
    t = np.clip((x - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


def graph_of(points, h):
    pairs = cKDTree(points).query_pairs(1.8 * h, output_type='ndarray')
    n = len(points)
    d = np.linalg.norm(points[pairs[:, 0]] - points[pairs[:, 1]], axis=1)
    g = sparse.coo_matrix((d, (pairs[:, 0], pairs[:, 1])), shape=(n, n)).tocsr()
    return g.maximum(g.T)


class Centreline:
    def __init__(self, lumen, h=0.8):
        low = resample(lumen, h)
        solid = low.f < 0
        idx = np.argwhere(skeletonize(solid))
        p = idx * h + low.origin
        r = np.maximum(-low.f[tuple(idx.T)], 0.6)
        p, r = self._prune(p, r, h)
        g = graph_of(p, h)
        w = g.copy()
        w.data[:] = 1
        w = sparse.diags(1 / np.maximum(np.asarray(w.sum(1)).ravel(), 1)) @ w
        for _ in range(10):
            p = 0.5 * p + 0.5 * (w @ p)
            r = 0.5 * r + 0.5 * (w @ r)
        period = np.interp(r, [1.5, 4.0, 7.0, 9.5], [3.0, 3.9, 4.9, 5.6])
        c = g.tocoo()
        length = np.linalg.norm(p[c.row] - p[c.col], axis=1)
        root = int(np.argmax(p[:, 1]))
        phase = dijkstra(
            sparse.coo_matrix((length / (0.5 * (period[c.row] + period[c.col])), (c.row, c.col)), shape=g.shape).tocsr(),
            indices=root,
        )
        ok = np.isfinite(phase)
        dirs = np.zeros_like(p)
        for a in range(3):
            dirs[:, a] = np.bincount(
                c.row, weights=np.nan_to_num((phase[c.col] - phase[c.row]) * (p[c.col, a] - p[c.row, a])), minlength=len(p)
            )
        for _ in range(6):
            dirs = 0.5 * dirs + 0.5 * (w @ dirs)
        dirs /= np.maximum(np.linalg.norm(dirs, axis=1, keepdims=True), 1e-6)
        self.p, self.r, self.t, self.phase, self.period = p[ok], r[ok], dirs[ok], phase[ok], period[ok]
        self.tree = cKDTree(self.p)

    @staticmethod
    def _prune(p, r, h):
        """Drop skeleton spurs shorter than the local lumen radius."""
        for _ in range(3):
            g = graph_of(p, h)
            deg = np.diff(g.indptr)
            drop = np.zeros(len(p), bool)
            for leaf in np.flatnonzero(deg == 1):
                path, prev, cur = [leaf], -1, leaf
                while len(path) < 60:
                    nxt = [n for n in g.indices[g.indptr[cur] : g.indptr[cur + 1]] if n != prev and n not in path[-3:]]
                    if len(nxt) != 1:
                        break
                    prev, cur = cur, nxt[0]
                    path.append(cur)
                if len(path) < 60 and len(path) * h < 1.4 * r[path[-1]] + 1.5 and p[leaf, 1] < p[:, 1].max() - 6:
                    drop[path[:-1]] = True
            if not drop.any():
                break
            p, r = p[~drop], r[~drop]
        return p, r

    def locate(self, v, k=24):
        """Blend the nearby centreline into radius, axis, ring phase and radial direction at each point."""
        _, i = self.tree.query(v, k=min(k, len(self.p)))
        off = v[:, None] - self.p[i]
        score = np.linalg.norm(off, axis=2) - self.r[i]
        w = np.exp(-(score - score.min(1, keepdims=True)) / 0.7)
        w /= w.sum(1, keepdims=True)
        along = np.einsum('ijk,ijk->ij', off, self.t[i])
        phase = (w * (self.phase[i] + along / self.period[i])).sum(1)
        radius = (w * self.r[i]).sum(1)
        axis = np.einsum('ij,ijk->ik', w, self.t[i])
        axis /= np.maximum(np.linalg.norm(axis, axis=1, keepdims=True), 1e-6)
        centre = np.einsum('ij,ijk->ik', w, self.p[i] + along[..., None] * self.t[i])
        radial = v - centre
        radial /= np.maximum(np.linalg.norm(radial, axis=1, keepdims=True), 1e-6)
        back = POSTERIOR - (axis @ POSTERIOR)[:, None] * axis
        back /= np.maximum(np.linalg.norm(back, axis=1, keepdims=True), 1e-6)
        return dict(phase=phase, radius=radius, axis=axis, radial=radial, posterior=np.einsum('ij,ij->i', radial, back))

    def radius_near(self, v):
        _, i = self.tree.query(v)
        return self.r[i]


def cartilage(loc, wobble, patches):
    """Ring height 0..1, membrane weight 0..1 and pattern strength for located points."""
    r = loc['radius']
    ring = smoothstep(-0.45, 0.3, np.cos(2 * np.pi * (loc['phase'] + 0.1 * wobble)))
    named = smoothstep(3.0, 4.6, r)
    membrane = smoothstep(0.5, 0.72, loc['posterior'] + 0.05 * wobble) * smoothstep(2.3, 3.8, r)
    plates = smoothstep(0.0, 0.5, patches) * smoothstep(-0.7, 0.2, np.cos(2 * np.pi * loc['phase']))
    height = named * ring + (1 - named) * plates
    return height * (1 - membrane), membrane, 0.35 + 0.65 * named
