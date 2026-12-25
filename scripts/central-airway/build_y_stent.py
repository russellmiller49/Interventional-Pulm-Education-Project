"""Silicone Y stent that sits on the carina of the central airway model (metres, like airway.glb).

  python3 scripts/central-airway/build_y_stent.py <out dir>
"""

import sys
from pathlib import Path

import numpy as np

ROOT = Path(__file__).resolve().parents[2]
sys.path[:0] = [str(Path(__file__).parent), str(ROOT / 'scripts/tracheostomy'), str(ROOT / 'scripts/anatomy-models')]

import airway_shapes as A  # noqa: E402
import build_neck as B  # noqa: E402
import tissue as T  # noqa: E402
from glb import Glb  # noqa: E402
from surface import extract  # noqa: E402

# limb: outer radius (mm), how far it reaches along its branch
LIMBS = {'trachea': (8.3, None), 'right-main': (6.4, 21), 'left-main': (5.6, 34)}
TOP = 44.0
SHELL = 1.05


def limbs(p):
    """Distance to the outer surface, and to the studs on it."""
    outer = np.full(len(p), 60.0)
    stud = np.full(len(p), 60.0)
    for name, (radius, reach) in LIMBS.items():
        rows, tree = A._dense(name)
        _, i = tree.query(p, k=1, workers=1)
        q = p - rows[i, :3]
        _, s, angle, _ = A.branch(p, name)
        rho = np.linalg.norm(q, axis=1)
        d = rho - radius
        end = s - reach if reach else p[:, 1] - TOP
        outer = A.smin(outer, np.maximum(d, end), 2.5)
        row = (s % 5.0) - 2.5
        spoke = (((angle / (np.pi / 3) + 0.25) % 1) - 0.5) * (np.pi / 3) * radius
        free = s > 11 if reach else p[:, 1] > 9
        ball = np.sqrt(row**2 + spoke**2 + (d - 0.05) ** 2) - 0.95
        stud = np.minimum(stud, np.where(free, np.maximum(ball, end + 1.2), 60))
    return outer, stud


def shape(p):
    outer, stud = limbs(p)
    hollow = np.maximum(outer, -(outer + SHELL))
    # The ends stay open: what lies within a wall's depth of an end is cleared of its cap.
    for name, (radius, reach) in LIMBS.items():
        rows, tree = A._dense(name)
        _, i = tree.query(p, k=1, workers=1)
        rho = np.linalg.norm(p - rows[i, :3], axis=1)
        _, s, _, _ = A.branch(p, name)
        end = s - reach if reach else p[:, 1] - TOP
        hollow = np.maximum(hollow, np.where(np.abs(end) < 3, -(rho - radius + SHELL), -60))
    return A.smin(hollow, stud, 0.5)


if __name__ == '__main__':
    out = Path(sys.argv[1])
    f = B.sample(shape, ((-24, 34), (-32, 46), (-12, 12)), 0.3)
    v, faces, n = extract(f, min_area=20.0)
    c = np.repeat(np.array([[0.86, 0.87, 0.83]], np.float32), len(v), 0)
    glb = Glb()
    normal, orm = T.detail_texture('tissue', 64)
    glb.add('y-stent', v.astype(np.float32), faces, n.astype(np.float32), c, swatch='#e6e8e2', roughness=0.3, normal_scale=0.0, tile=9, detail=('tissue', normal, orm))
    out.mkdir(parents=True, exist_ok=True)
    glb.save(out / 'y-stent.glb')
    print(len(faces), 'triangles')
