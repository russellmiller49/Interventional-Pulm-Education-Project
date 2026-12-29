"""Build the shared teaching heart (hemodynamics and mechanical support) as realistic tissue.

  python3 scripts/cardiac-assets/build-heart-tissue.py [--only CT_Aorta,CT_SVC] [--out file.glb]

Source: the Slicer CT segmentation named in cardiac-ct-config.json (0.47 mm). The surfaces stay in the
frame the catheter and pump routes were traced in, so no route moves. Surface work is shared with the
anatomy viewer models (scripts/anatomy-models). Run finish-heart-tissue.mjs on the result.

From the CT: every structure's shape and position, except the aortic leaflets, which are drawn to fit
the CT root, and the arch branches above their origins, where the scan ends. Also illustrative: color (blue to the lungs, red from
them), surface grain, the fat in the grooves between chambers, and all motion.
"""

import argparse
import json
import os
import sys
import time
from concurrent.futures import ProcessPoolExecutor
from pathlib import Path, PurePosixPath

import numpy as np
from scipy import ndimage as ndi
from scipy.sparse import csr_matrix
from scipy.sparse.csgraph import connected_components
from scipy.spatial import cKDTree

ROOT = Path(__file__).resolve().parents[2]
sys.path[:0] = [str(ROOT / 'scripts'), str(ROOT / 'scripts/anatomy-models')]

import tissue as T  # noqa: E402
from airway import smoothstep  # noqa: E402
from fields import Field, load_sdf, mask_to_sdf, read_segmentation  # noqa: E402
from glb import Glb  # noqa: E402
from local_data import local_data_path  # noqa: E402
from surface import extract, neighbour_mean, occlusion, resample, smooth  # noqa: E402

CONFIG = json.loads((Path(__file__).parent / 'cardiac-ct-config.json').read_text())
SOURCE = Path(local_data_path('raw-assets', '3d-assets', *PurePosixPath(CONFIG['sourceDetailedSegmentation']).parts[1:]))
CACHE = Path(local_data_path('raw-assets', 'anatomy', 'viewer-models-v2')) / 'cache' / 'heart'

_l, _p, _s = CONFIG['centerLpsMm']
CENTER = np.array([_l, _s, -_p])  # the scene's origin, in the viewer frame (left, superior, anterior), mm
SCALE = CONFIG['webUnitsPerMm']

# ---------------------------------------------------------------- structures

ARTERY = dict(base='#a83c34', pale='#d08f7e', deep='#74241f')
VEIN = dict(base='#48699a', pale='#8ba3c2', deep='#2f4a74')
PULM_ARTERY = dict(base='#3f689f', pale='#86a4c8', deep='#284a7c')
PULM_VEIN = dict(base='#b5616a', pale='#d59d9d', deep='#863e49')
FAT = '#dcc190'

# node name -> segments joined into it
PARTS = {
    # The CT's cusp labels are the sinus walls the leaflets hang from.
    'CT_Aorta': ['aorta', 'right-coronary-cusp', 'non-coronary-cusp', 'left-coronary-cusp'],
    'CT_Aorta_Brachiocephalic': ['brachiocephalic-trunk'],
    'CT_Aorta_LeftCarotid': ['left-common-carotid-artery'],
    'CT_Aorta_LeftSubclavian': ['left-subclavian-artery'],
    'CT_SVC': ['superior-vena-cava'],
    'CT_IVC': ['inferior-vena-cava'],
    'CT_PulmonaryArteries': ['central-pa'],
    'CT_RightPulmonaryVeins': ['right-pv'],
    'CT_LeftPulmonaryVeins': ['left-pv'],
    'CT_LA_Cavity': ['left-atrium', 'left-atrial-appendage'],
    'CT_RA_Cavity': ['right-atrium'],
    'CT_RV_Cavity': ['right-ventricle'],
    'CT_LV_Myocardium': ['lv-wall', 'left-ventricle', 'left-ventricular-outflow-tract'],
    'CT_LV_Cavity': ['left-ventricle'],
    'CT_LVOT': ['left-ventricular-outflow-tract'],
}
# Touching structures the CT labels leave a few millimetres apart: the pulmonary valve ring.
BRIDGES = [
    ('CT_RV_Cavity', 'CT_PulmonaryArteries', 7.0),
]
# The scan ends just above the arch, so each branch is drawn from its CT origin as a short vessel:
# (lean per mm of height, in the viewer frame; radius from the CT cross-section, mm).
ARCH_BRANCHES = {
    'CT_Aorta_Brachiocephalic': ((-0.42, 1.0, 0.10), 5.9),
    'CT_Aorta_LeftCarotid': ((0.16, 1.0, -0.06), 3.6),
    'CT_Aorta_LeftSubclavian': ((0.34, 1.0, -0.30), 4.9),
}
ARCH_TOP = -81.0
# Structures that open into each other: no wall is drawn across the opening. Chambers that only share
# a wall, or whose valve the CT does not show, keep theirs.
OPENINGS = [
    ('CT_RV_Cavity', 'CT_PulmonaryArteries'),
    ('CT_SVC', 'CT_RA_Cavity'),
    ('CT_IVC', 'CT_RA_Cavity'),
    ('CT_LeftPulmonaryVeins', 'CT_LA_Cavity'),
    ('CT_RightPulmonaryVeins', 'CT_LA_Cavity'),
    *[('CT_Aorta', f'CT_Aorta_{b}') for b in ('Brachiocephalic', 'LeftCarotid', 'LeftSubclavian')],
]
OUTER = [n for n in PARTS if n not in ('CT_LV_Cavity', 'CT_LVOT')]
CUSPS = {'RCC': 'right-coronary-cusp', 'NCC': 'non-coronary-cusp', 'LCC': 'left-coronary-cusp'}
SEGMENTS = sorted({s for parts in PARTS.values() for s in parts})

CHAMBER = dict(tissue='heart', h=0.8, sigma=1.5, one=True)
VESSEL = dict(tissue='vessel', h=0.7, sigma=1.0)
STUMP = dict(tissue='vessel', h=0.4, sigma=0.7)
JOBS = [
    dict(id='CT_Aorta', look=ARTERY, ends='bottom', wall=1.6, one=True, **VESSEL),
    dict(id='CT_Aorta_Brachiocephalic', look=ARTERY, ends='top', wall=0.9, depth=6.0, one=True, **STUMP),
    dict(id='CT_Aorta_LeftCarotid', look=ARTERY, ends='top', wall=0.9, depth=6.0, one=True, **STUMP),
    dict(id='CT_Aorta_LeftSubclavian', look=ARTERY, ends='top', wall=0.9, depth=6.0, one=True, **STUMP),
    dict(id='CT_SVC', look=VEIN, ends='top', wall=1.0, one=True, **VESSEL),
    dict(id='CT_IVC', look=VEIN, ends='bottom', wall=1.0, one=True, **VESSEL),
    dict(id='CT_PulmonaryArteries', look=PULM_ARTERY, min_area=160, **VESSEL),
    dict(id='CT_RightPulmonaryVeins', look=PULM_VEIN, min_area=120, **VESSEL),
    dict(id='CT_LeftPulmonaryVeins', look=PULM_VEIN, min_area=120, **VESSEL),
    dict(id='CT_LA_Cavity', look=dict(base='#a84c47', deep='#7c302e'), **CHAMBER),
    dict(id='CT_RA_Cavity', look=dict(base='#4e6796', deep='#364a73', streak='#6f86b0'), **CHAMBER),
    dict(id='CT_RV_Cavity', look=dict(base='#566a95', deep='#3b4b74', streak='#7a8fb8'), **CHAMBER),
    dict(id='CT_LV_Myocardium', look=dict(base='#9a3d33', deep='#6b2620'), **CHAMBER),
    dict(id='CT_LV_Cavity', look=dict(base='#b9564c', deep='#86332d'), **CHAMBER),
    dict(id='CT_LVOT', look=dict(base='#b9564c', deep='#86332d'), **(CHAMBER | dict(h=0.6, sigma=1.0))),
]  # fmt: skip


# ---------------------------------------------------------------- source fields


def crop_segments():
    """The layered source takes most of a minute to read, so each structure is cropped and kept."""
    if all((CACHE / f'{s}.mask.npz').exists() for s in SEGMENTS):
        return
    CACHE.mkdir(parents=True, exist_ok=True)
    source = read_segmentation(SOURCE)
    for name in SEGMENTS:
        mask, origin, step = source[name]
        at = np.argwhere(mask)
        lo, hi = at.min(0), at.max(0) + 1
        np.savez_compressed(CACHE / f'{name}.mask.npz', m=mask[tuple(slice(a, b) for a, b in zip(lo, hi))], origin=origin + lo * step, step=step)


def save_field(path, field, h):
    """Written whole, then renamed: several workers may want the same one."""
    partial = path.with_name(f'{path.stem}.{os.getpid()}.npz')
    np.savez(partial, f=field.f.astype(np.float16), origin=field.origin, h=h)
    partial.replace(path)


def segment_sdf(name, h):
    path = CACHE / f'{name}-{h}.npz'
    if not path.exists():
        z = np.load(CACHE / f'{name}.mask.npz')
        f = mask_to_sdf(z['m'], z['origin'], z['step'], h, pad=10.0)
        save_field(path, f, h)
    return load_sdf(path)


def arch_branch(name, h):
    (dx, dy, dz), radius = ARCH_BRANCHES[name]
    z = np.load(CACHE / f'{PARTS[name][0]}.mask.npz')
    origin = (np.argwhere(z['m']) * z['step'] + z['origin']).mean(0)
    heights = np.linspace(-107.0, ARCH_TOP, 40)
    rise = np.maximum(heights - origin[1], 0)
    path = np.stack([origin[0] + dx * rise, heights, origin[2] + dz * rise], 1)
    lo = path.min(0) - radius - 6
    axes = [lo[k] + np.arange(int((path[:, k].max() + radius + 6 - lo[k]) / h)) * h for k in range(3)]
    at = np.stack(np.meshgrid(*axes, indexing='ij'), -1)
    away = cKDTree(path).query(at.reshape(-1, 3))[0].reshape(at.shape[:3])
    flare = 1.6 * np.exp(-np.maximum(at[..., 1] + 99.0, 0) / 3.0)  # the vessel widens into the arch
    tube = Field(np.maximum(away - radius - flare, at[..., 1] - ARCH_TOP).astype(np.float32), lo, np.full(3, h))
    arch = resample(joined('CT_Aorta', 0.7), h, like=tube, fill=30.0).f
    return Field(np.maximum(tube.f, -arch - 1.2), tube.origin, tube.h)


def joined(name, h):
    """A structure's segments on a common grid."""
    if name in ARCH_BRANCHES:
        return arch_branch(name, h)
    fields = [segment_sdf(s, h) for s in PARTS[name]]
    if len(fields) == 1:
        return fields[0]
    lo = np.min([f.origin for f in fields], axis=0)
    hi = np.max([f.origin + np.array(f.f.shape) * h for f in fields], axis=0)
    grid = Field(np.zeros(np.ceil((hi - lo) / h).astype(int), np.float32), lo, np.full(3, h))
    # A thin gap between touching segments is closed, never bridged: 0.4 mm a side.
    return Field(np.min([resample(f, h, like=grid).f for f in fields], axis=0), lo, grid.h)


def grid_over(fields, h):
    lo = np.min([f.origin for f in fields], axis=0)
    hi = np.max([f.origin + np.array(f.f.shape) * h for f in fields], axis=0)
    return Field(np.zeros(np.ceil((hi - lo) / h).astype(int), np.float32), lo, np.full(3, h))


def part(name, h):
    """One displayed structure, carried across the unlabelled gap to a neighbour it opens into."""
    path = CACHE / f'joined-{name}-{h}.npz'
    if path.exists():
        return load_sdf(path)
    own = joined(name, h)
    for a, b, r in BRIDGES:
        if name not in (a, b):
            continue
        other = joined(b if name == a else a, h)
        grid = grid_over([own, other], h)
        d0, d1 = (resample(f, h, like=grid, fill=30.0).f for f in (own, other))
        solid = np.minimum(d0, d1) < 0
        near = ndi.distance_transform_edt(~solid, sampling=h) < r
        closed = r - ndi.distance_transform_edt(near, sampling=h)  # closing by a ball of radius r
        bridge = np.max([closed, d0 - 1.6 * r, d1 - 1.6 * r, d0 - d1], axis=0)
        own = Field(np.minimum(d0, bridge).astype(np.float32), grid.origin, grid.h)
    save_field(path, own, h)
    return load_sdf(path)  # as every later reader gets it


def rest_of(name, like, h, cap=12.0):
    out = np.full(like.f.shape, cap, np.float32)
    end = like.origin + np.array(like.f.shape) * h
    for other in OUTER:
        if other == name:
            continue
        g = part(other, max(h, 0.7))
        if np.all(g.origin < end) and np.all(g.origin + np.array(g.f.shape) * h > like.origin):
            out = np.minimum(out, resample(g, h, like=like, fill=cap).f)
    return out


# ---------------------------------------------------------------- surface


def open_end(f, wall, end, depth=9.0):
    """A vessel cut by the scan limit is drawn open, with a wall and a lumen."""
    y = (f.origin[1] + np.arange(f.f.shape[1]) * f.h[1])[None, :, None]
    filled = np.flatnonzero((f.f < 0).any((0, 2)))
    sign = 1 if end == 'top' else -1
    plane = y.ravel()[filled[-1 if sign > 0 else 0]] - sign * (wall + 0.6)
    lumen = np.maximum(f.f + wall, sign * (plane - sign * depth - y))
    return Field(np.maximum(np.maximum(f.f, sign * (y - plane)), -lumen).astype(np.float32), f.origin, f.h)


def inner_depth(body, seam=2.0):
    """Depth inside the whole heart, mm. Seams between touching structures count as solid."""
    h = body.h
    away = ndi.distance_transform_edt(np.pad(body.f >= 0, 4, constant_values=True), sampling=h)
    solid = ndi.distance_transform_edt(away < seam, sampling=h) > seam  # closing by a ball
    depth = ndi.distance_transform_edt(solid, sampling=h)
    return Field(depth.astype(np.float32), body.origin - 4 * h, h)


def opening(name, into, body, v, faces, h, min_area=60.0):
    """Triangles of the wall between two structures that open into each other."""
    near = {o: part(o, max(h, 0.7)).sample(v, cval=30) for o in OUTER if o != name}
    open_to = np.min([near[o] for o in into], axis=0)
    wall = np.min([d for o, d in near.items() if o not in into], axis=0)
    touching = (inner_depth(body, seam=0.9).sample(v) > 1.4) & (open_to < 1.2) & (open_to + 1.0 < wall)
    w = touching.astype(float)
    mean = neighbour_mean(len(v), faces)
    for _ in range(12):  # an even rim, and no pinholes
        w = 0.4 * w + 0.6 * (mean @ w)
    gone = np.flatnonzero((w > 0.55)[faces].all(1))
    corner = v[faces[gone]]
    area = np.linalg.norm(np.cross(corner[:, 1] - corner[:, 0], corner[:, 2] - corner[:, 0]), axis=1) / 2
    row = np.repeat(np.arange(len(gone)), 3)
    link = csr_matrix((np.ones(len(row)), (row, faces[gone].ravel())), (len(gone), len(v)))
    _, patch = connected_components(link @ link.T, directed=False)
    out = np.zeros(len(faces), bool)
    out[gone] = np.bincount(patch, area)[patch] > min_area if len(gone) else False
    return out


def groove_fat(body, v, n, faces):
    """Fat fills the grooves between chambers: how far a point lies below a hull stretched over the heart."""
    step = 2
    f = body.f[::step, ::step, ::step]
    h = body.h * step
    r = 7.0
    solid = np.pad(f < 0, 10)
    away = ndi.distance_transform_edt(~solid, sampling=h)
    hull = ndi.distance_transform_edt(away < r, sampling=h) - r  # closing by a 7 mm ball
    depth = Field(hull.astype(np.float32), body.origin - 10 * h, h).sample(v)
    w = smoothstep(1.6, 4.2, depth)
    mean = neighbour_mean(len(v), faces)
    for _ in range(16):
        w = 0.4 * w + 0.6 * (mean @ w)
    return w


# ---------------------------------------------------------------- motion


def frame():
    """The left ventricle's long axis, base to apex, from its cavity."""
    z = np.load(CACHE / 'left-ventricle.mask.npz')
    p = np.argwhere(z['m'])[::97] * z['step'] + z['origin']
    base = np.array([-3.407, -176.114, 175.301])  # aortic valve, viewer frame
    apex = p[np.argmax(np.linalg.norm(p - base, axis=1))]
    middle = p.mean(0)
    axis = apex - base
    length = np.linalg.norm(axis)
    # the axis runs through the middle of the cavity and ends at the apex
    top = middle + (middle - apex)
    axis = (apex - top) / np.linalg.norm(apex - top)
    return top, axis, length


def systole(v, inner):
    """Ventricular squeeze in mm: nothing at the valve plane, so vessels and valve stay attached."""
    top, axis, _ = frame()
    q = v - top
    t = q @ axis
    span = 2 * np.linalg.norm(np.load(CACHE / 'left-ventricle.mask.npz')['m'].shape * np.array([0.47, 0.5, 0.47])) / 2
    w = smoothstep(0.30, 0.62, t / (span * 0.72))
    radial = q - np.outer(t, axis)
    pull = np.minimum((0.17 if inner else 0.075) * np.linalg.norm(radial, axis=1), 4.2)
    unit = radial / np.maximum(np.linalg.norm(radial, axis=1, keepdims=True), 1e-6)
    return -unit * (pull * w)[:, None]


def atrial_kick(name, v, h):
    """Atrial contraction, fading to nothing where the atrium joins a vein or a ventricle."""
    own = segment_sdf(PARTS[name][0], h)
    near = Field(rest_of(name, own, h, cap=14.0), own.origin, own.h).sample(v)
    c = v.mean(0)
    return -(v - c) * (0.055 * smoothstep(1.0, 11.0, near))[:, None]


# ---------------------------------------------------------------- aortic valve

VALVE = np.array([-3.407, -176.114, 175.301])
VALVE_AXIS = np.array([-8.277, -165.869, 175.771]) - np.array([1.427, -178.220, 176.975])
VALVE_AXIS /= np.linalg.norm(VALVE_AXIS)


def leaflets():
    """Three semilunar leaflets, closed, with an offset to open.

    The CT gives the root's radius, the valve's level and which sinus is which; it does not show the
    leaflets, so their shape is illustrative. They meet where the pump route crosses the valve.
    """
    e1 = np.cross(VALVE_AXIS, [0, 0, 1.0])
    e1 /= np.linalg.norm(e1)
    e2 = np.cross(VALVE_AXIS, e1)
    root = part('CT_Aorta', 0.7)
    middle = {}
    for cusp, segment in CUSPS.items():
        z = np.load(CACHE / f'{segment}.mask.npz')
        q = (np.argwhere(z['m']) * z['step'] + z['origin']).mean(0) - VALVE
        middle[cusp] = np.arctan2(q @ e2, q @ e1)
    order = sorted(middle, key=middle.get)

    def place(angle, radius, height):
        ring = np.cos(angle)[..., None] * e1 + np.sin(angle)[..., None] * e2
        return VALVE + radius[..., None] * ring + height[..., None] * VALVE_AXIS

    def wall(angle, height):
        r = np.arange(4, 24, 0.2)
        p = place(angle[..., None] + 0 * r, r + 0 * angle[..., None], height[..., None] + 0 * r)
        inside = root.sample(p.reshape(-1, 3), cval=30).reshape(p.shape[:-1]) < -0.5
        # the first wall met going outward, evened along the ring
        first = np.where(inside.all(-1), r[-1], r[np.argmin(inside, axis=-1)])
        return ndi.gaussian_filter1d(np.clip(first, 9.0, 17.0), 2.5, axis=0, mode='nearest') + 0.3

    nu, nw = 41, 21
    u, w = np.meshgrid(np.linspace(-1, 1, nu), np.linspace(0, 1, nw), indexing='ij')
    for i, cusp in enumerate(order):
        before = middle[order[i - 1]] - (2 * np.pi if i == 0 else 0)
        after = middle[order[(i + 1) % 3]] + (2 * np.pi if i == 2 else 0)
        left, right = (before + middle[cusp]) / 2, (middle[cusp] + after) / 2  # the commissures
        angle = left + (right - left) * (u + 1) / 2
        side = np.abs(u)
        crown = -5.5 + 11.0 * side**2.4  # the attachment: a crown from the hinge to the commissures
        reach = wall(angle, crown)
        hinge = place(angle, reach, crown)
        # Closed: each half of the free edge lies along the line from the center to its commissure.
        line = np.where(u < 0, left, right)
        edge_height = 1.2 + 4.3 * side**1.8
        inward = (middle[cusp] - line)[..., None]
        gap = 0.32 * np.sign(inward) * (np.cos(line + np.pi / 2)[..., None] * e1 + np.sin(line + np.pi / 2)[..., None] * e2)
        edge = place(line, side * wall(line, edge_height), edge_height) + gap * (1 - side**6)[..., None]
        belly = hinge + 0.72 * (edge - hinge)
        belly -= ((belly - VALVE) @ VALVE_AXIS - (edge_height - 5.6 * (1 - side**2)))[..., None] * VALVE_AXIS
        closed = (1 - w)[..., None] ** 2 * hinge + (2 * w * (1 - w))[..., None] * belly + w[..., None] ** 2 * edge
        # Open: folded up toward the sinus wall, clear of the lumen.
        tall = crown + (6.5 - crown) * w
        opened = place(angle, wall(angle, crown) * (1 - 0.17 * np.sin(np.pi * w / 2) * (1 - 0.6 * side**4)), tall)
        normal = np.cross(np.gradient(closed, axis=0), np.gradient(closed, axis=1))
        size = np.linalg.norm(normal, axis=2, keepdims=True)
        normal = np.where(size > 1e-6, normal / np.maximum(size, 1e-6), VALVE_AXIS)  # the commissures are points
        thick = 0.24 + 0.3 * np.exp(-((u / 0.09) ** 2) - ((1 - w) / 0.1) ** 2)  # the nodule at the center
        thick = (thick * np.minimum(1, 6 * (1 - w) + 0.35))[..., None]
        at = np.arange(nu * nw).reshape(nu, nw)
        a, b, c, d = (x.ravel() for x in (at[:-1, :-1], at[1:, :-1], at[1:, 1:], at[:-1, 1:]))
        sheet = np.concatenate([np.stack([a, b, c], 1), np.stack([a, c, d], 1)])
        k = nu * nw
        rim = at[:, -1]  # the free edge; the other sides are in the wall
        strip = np.concatenate([np.stack([rim[:-1], rim[1:], rim[1:] + k], 1), np.stack([rim[:-1], rim[1:] + k, rim[:-1] + k], 1)])
        v = np.concatenate([(closed + normal * thick).reshape(-1, 3), (closed - normal * thick).reshape(-1, 3)])
        n = np.concatenate([normal.reshape(-1, 3), -normal.reshape(-1, 3)])
        faces = np.concatenate([sheet, sheet[:, ::-1] + k, strip])
        fibre = T.noise(np.stack([u.ravel() * 9, w.ravel() * 1.5, 0 * u.ravel()], 1), 1.6, 151, 2)
        shade = T.mix('#ecdcc0', '#d3b28c', smoothstep(-0.5, 1.1, fibre) * 0.6 + 0.4 * (1 - w.ravel()))
        yield f'CT_Valve_Aortic_{cusp}', v, faces, n, np.concatenate([shade, shade]), np.tile((opened - closed).reshape(-1, 3), (2, 1))


# ---------------------------------------------------------------- one structure


def build(job):
    t0 = time.time()
    name, h, sigma = job['id'], job['h'], job['sigma']
    own = part(name, h)
    f, body, rest = smooth(own, sigma), None, None
    if name in OUTER:
        rest = rest_of(name, own, h)
        union = Field(np.minimum(own.f, rest), own.origin, own.h)
        body = smooth(union, sigma)
        other = smooth(Field(rest, own.origin, own.h), sigma)
        f = Field(np.maximum(body.f, (f.f - other.f) / 2 - 0.2), own.origin, own.h)
    before = f
    if job.get('ends'):
        f = open_end(f, job['wall'], job['ends'], job.get('depth', 9.0))
    v, faces, n = extract(f, min_area=job.get('min_area', 20.0), keep_largest=job.get('one', False))
    # Shaded as one heart: a neighbour that a chamber opens into is not an obstruction.
    if body is not None:
        # Where two structures touch, the wall is seen only from inside, through the opposite wall.
        buried = smoothstep(0.8, 2.2, inner_depth(body).sample(v))
        into = [b if name == a else a for a, b in OPENINGS if name in (a, b)]
        if into:
            faces = faces[~opening(name, into, body, v, faces, h)]
            used, faces = np.unique(faces, return_inverse=True)
            faces = faces.reshape(-1, 3)
            v, n, buried = v[used], n[used], buried[used]
    ao = occlusion(body or f, v, n)
    if body is not None:
        ao = ao + (0.85 - ao) * buried
    if job.get('ends'):
        ao = np.minimum(ao, occlusion(f, v, n))
    ctx = dict(v=v, n=n, faces=faces)
    if job['tissue'] == 'heart' and body is not None:
        ctx['fat'] = groove_fat(body, v, n, faces) * 0.85 * (1 - buried)
        job['look'] = dict(job['look'], fat=FAT)
    v2, n2, c = getattr(T, job['tissue'])(ctx, **job['look'])
    if job.get('ends'):
        deep = smoothstep(0.35 * job['wall'], 0.9 * job['wall'], -before.sample(v))
        c = c * (1 - deep[:, None]) + T.rgb('#4a1b22') * deep[:, None]
    c = c * (0.3 + 0.7 * ao[:, None]) ** np.array([0.9, 1.08, 1.08])
    morphs = {}
    if name in ('CT_RV_Cavity', 'CT_LV_Myocardium', 'CT_LV_Cavity'):
        morphs['Systole'] = systole(v2, inner=name == 'CT_LV_Cavity')
    elif name in ('CT_LA_Cavity', 'CT_RA_Cavity'):
        morphs['AtrialKick'] = atrial_kick(name, v2, h)
    elif name in ('CT_Aorta', 'CT_PulmonaryArteries'):
        morphs['ArterialPulse'] = n2 * 0.35
    print(f'{name:28s} {len(faces):8d} tris {time.time() - t0:5.1f}s', flush=True)
    return job, v2, faces, n2, c, morphs


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--only', default='')
    ap.add_argument('--out', default=str(CACHE / 'heart.glb'))
    ap.add_argument('--workers', type=int, default=8)
    a = ap.parse_args()
    only = set(filter(None, a.only.split(',')))
    jobs = [dict(j) for j in JOBS if not only or j['id'] in only]
    crop_segments()
    for stale in CACHE.glob('joined-*.npz'):  # these follow the settings above, so they last one run
        stale.unlink()
    need = sorted({(s, j['h']) for j in jobs for s in PARTS[j['id']]} | {(s, max(j['h'], 0.7)) for j in jobs if j['id'] in OUTER for n in OUTER for s in PARTS[n]})  # fmt: skip
    need += [(PARTS[n][0], 0.8) for n in ('CT_LA_Cavity', 'CT_RA_Cavity')]
    detail = ('tissue', *T.detail_texture('tissue'))
    glb = Glb()
    with ProcessPoolExecutor(a.workers) as pool:
        list(pool.map(segment_sdf, *zip(*dict.fromkeys(need))))
        list(pool.map(part, *zip(*[(n, h) for h in (0.7, 0.8) for n in OUTER])))
        for job, v, faces, n, c, morphs in pool.map(build, jobs):
            rough, normal, tile, _ = T.FINISH[job['tissue']]
            # Glb writes metres; the scene's unit is SCALE per mm.
            k = SCALE * 1000
            glb.add(job['id'], (v - CENTER) * k, faces, n, c, swatch=job['look']['base'], roughness=rough, normal_scale=normal, tile=tile * k, detail=detail, morphs={m: d * k for m, d in morphs.items()})  # fmt: skip
        if not only:
            for name, v, faces, n, c, opening in leaflets():
                glb.add(name, (v - CENTER) * k, faces, n, c, swatch='#ecdcc0', roughness=0.45, normal_scale=0.25, tile=T.FINISH['heart'][2] * k, detail=detail, simplify_mm=1e-6, morphs={'ValveOpen': opening * k})  # fmt: skip
    glb.save(a.out)
    print(f'{a.out} {Path(a.out).stat().st_size / 1e6:.1f} MB before compression')


if __name__ == '__main__':
    main()
