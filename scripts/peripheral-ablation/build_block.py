"""Mesh the lung block of the peripheral ablation module and sample it onto a grid.

  python3 scripts/peripheral-ablation/build_block.py --out <dir>
  scripts/peripheral-ablation/build.sh compresses the result into public/peripheral-ablation.

block.glb   airway tree, arteries and veins, in metres
volume.bin  signed distances to airway lumen, artery and vein, and the calibre of the nearest vessel;
            four bytes per voxel, x fastest. The page draws the cut surface, the CT planes and the
            blood flow of the heat calculation from this one grid, so they cannot disagree.
"""

import argparse
import json
import sys
from concurrent.futures import ProcessPoolExecutor
from pathlib import Path

import numpy as np

ROOT = Path(__file__).resolve().parents[2]
sys.path[:0] = [str(Path(__file__).parent), str(ROOT / 'scripts/anatomy-models')]

import lung_block as B  # noqa: E402
import tissue as T  # noqa: E402
from airway import smoothstep  # noqa: E402
from fields import Field  # noqa: E402
from glb import Glb  # noqa: E402
from surface import extract, occlusion, smooth  # noqa: E402

MESH_STEP = 0.28
GRID_STEP = 0.8
RANGE = 4.0  # mm of signed distance held in a byte, each way


def wall(r):
    """Thickness of a bronchial wall by lumen radius."""
    return np.interp(r, [0.3, 1, 2, 3], [0.22, 0.42, 0.75, 1.0])


def grid(h):
    axes = [np.arange(B.LOW[k], B.HIGH[k] + h / 2, h) for k in range(3)]
    g = np.meshgrid(*axes, indexing='ij')
    return np.stack([a.ravel() for a in g], 1).astype(np.float32), tuple(len(a) for a in axes)


def bronchus(ctx):
    v, n = ctx['v'], ctx['n']
    d, r = ctx['tree'](v)
    outer = smoothstep(0.25, 0.75, d / wall(r))
    big = smoothstep(0.8, 1.8, r)
    plates = smoothstep(-0.05, 0.5, T.noise(v, 2.1, 401, 1)) * big
    skin = T.mix('#c99384', '#dcb09f', smoothstep(-0.8, 0.9, T.noise(v, 3.2, 403, 2)))
    skin = T.mix(skin, '#f0e7d6', plates * 0.85)
    skin = T.mix(skin, '#a35a50', smoothstep(0.62, 0.98, 1 - np.abs(T.noise(v, 2.0, 405, 2)) * 2.4) * 0.35)
    inner = T.mix('#c4665d', '#de978a', smoothstep(-0.7, 0.8, T.noise(v, 2.4, 407, 2)))
    c = inner * (1 - outer[:, None]) + skin * outer[:, None]
    v, n = T.displace(v, ctx['faces'], n, outer * (0.13 * plates * big - 0.03) + 0.02 * T.noise(v, 1.2, 409, 2))
    return v, n, c


def build(args):
    name, segments = args
    tree = B.Tree(segments)
    p, shape = grid(MESH_STEP)
    d, _ = tree(p, grow=(lambda r: r + wall(r)) if name == 'airway' else None)
    if name == 'airway':
        # Bronchi too fine to show their lumen are drawn solid.
        d = np.maximum(d, -tree(p, grow=lambda r: r - 1.2 * smoothstep(0.95, 0.7, r))[0])
    clear = np.maximum(B.pleura(p) + 0.4, d)
    f = Field(clear.reshape(shape).astype(np.float32), B.LOW.copy(), np.full(3, MESH_STEP))
    f = smooth(f, 0.22 if name == 'airway' else 0.4)
    v, faces, n = extract(f, min_area=4.0)
    ao = occlusion(f, v, n, scales=(0.8, 2.0, 5.0))
    ctx = dict(v=v, n=n, faces=faces, tree=tree)
    if name == 'airway':
        v, n, c = bronchus(ctx)
    else:
        v, n, c = T.vessel(ctx, **(T.PULMONARY_ARTERY if name == 'artery' else T.PULMONARY_VEIN))
    c = c * (0.42 + 0.58 * ao[:, None])
    print(f'{name}: {len(faces)} triangles', flush=True)
    q, size = grid(GRID_STEP)
    s, calibre = tree(q)
    return name, v, faces, n, c, s.reshape(size), calibre.reshape(size)


def main(out):
    out.mkdir(parents=True, exist_ok=True)
    trees = B.trees()
    with ProcessPoolExecutor(3) as pool:
        built = {r[0]: r for r in pool.map(build, trees.items())}
    glb = Glb()
    normal, orm = T.detail_texture('tissue', 256)
    for name, (_, v, faces, n, c, _, _) in built.items():
        glb.add(name, v.astype(np.float32), faces, n, c, swatch='#cccccc', roughness=0.42, normal_scale=0.25, tile=9, detail=('tissue', normal, orm), two_sided=name == 'airway')
    glb.save(out / 'block.glb')
    code = lambda d: np.clip((d + RANGE) / (2 * RANGE) * 255 + 0.5, 0, 255).astype(np.uint8)  # noqa: E731
    air, art, vein = (built[k][5] for k in ('airway', 'artery', 'vein'))
    calibre = np.where(art < vein, built['artery'][6], built['vein'][6])
    size = air.shape
    volume = np.stack([code(air), code(art), code(vein), np.clip(calibre / RANGE * 255, 0, 255).astype(np.uint8)], -1)
    (out / 'volume.bin').write_bytes(volume.transpose(2, 1, 0, 3).tobytes())
    meta = dict(size=size, step=GRID_STEP, low=B.LOW.tolist(), range=RANGE)
    (out / 'volume.json').write_text(json.dumps(meta))
    for site, (centre, radius) in B.SITES.items():
        around = {}
        for name, segments in trees.items():
            t = B.Tree(segments)
            wide = t.radius >= (1.5 if name != 'airway' else 0.5)
            gap = np.linalg.norm(t.points[wide] - centre, axis=1) - t.radius[wide] - radius
            i = gap.argmin()
            around[name] = (round(float(gap[i]), 1), round(2 * float(t.radius[wide][i]), 1))
        print(site, around, 'pleura', round(float(-B.pleura(np.array(centre)) - radius), 1))
    print(meta)


if __name__ == '__main__':
    ap = argparse.ArgumentParser()
    ap.add_argument('--out', required=True)
    main(Path(ap.parse_args().out))
