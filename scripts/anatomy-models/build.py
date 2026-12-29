"""Build the anatomy viewer models (v2) from the case segmentations and CTs.

  python3 scripts/anatomy-models/build.py <thoracic-1|thoracic-2|y-stent|te-fistula|ebus-simulator> [--only id,id] [--out dir]

Run mesh_to_sdf.py first for thoracic-2, y-stent and ebus-simulator (their source is a surface model, not a label map).
See README.md for the whole sequence. Uncompressed GLBs go to the cache; compress.mjs writes public/.
"""

import argparse
import os
import sys
import time
from concurrent.futures import ProcessPoolExecutor
from pathlib import Path

import numpy as np
import SimpleITK as sitk
from scipy import ndimage as ndi

ROOT = Path(__file__).resolve().parents[2]
sys.path[:0] = [str(ROOT / 'scripts'), str(Path(__file__).parent)]

import tissue as T  # noqa: E402
from airway import Centreline, smoothstep  # noqa: E402
from fields import Field, load_sdf, lps_to_viewer, mask_to_sdf, read_ct, read_segmentation  # noqa: E402
from glb import Glb  # noqa: E402
from local_data import local_data_path  # noqa: E402
from surface import extract, neighbour_mean, occlusion, resample, smooth  # noqa: E402

LOCAL = Path(local_data_path('raw-assets', 'anatomy', 'viewer-models-v2'))
CT = Path(local_data_path('authoring-imports', 'Imports', '3D volumes'))
CACHE = LOCAL / 'cache'
LOBES = {
    'left-upper-lobe': 10,
    'left-lower-lobe': 11,
    'right-upper-lobe': 12,
    'right-middle-lobe': 13,
    'right-lower-lobe': 14,
}

# ---------------------------------------------------------------- sources


def ts_mask(case, label):
    im = sitk.DICOMOrient(sitk.ReadImage(str(LOCAL / 'ts' / f'{case}_total.nii.gz')), 'LPS')
    a = np.transpose(sitk.GetArrayFromImage(im), (2, 1, 0)) == label
    return lps_to_viewer(a, np.array(im.GetSpacing()), np.array(im.GetOrigin()))


def largest(mask):
    lab, n = ndi.label(mask)
    return mask if n < 2 else lab == np.argmax(np.bincount(lab.ravel())[1:]) + 1


def segmentation(case):
    path = {
        'thoracic-1': ROOT / 'public/models/ebus-case-001-segmentation.nrrd',
        'te-fistula': ROOT / 'public/models/te-fistula-segmentation-2026-05-25.nrrd',
    }[case]
    return read_segmentation(path)


def label_sdf(case, name, h):
    """Signed distance to one label, cached because neighbours reuse it."""
    path = CACHE / 'labels' / f'{case}-{name}-{h}.npz'
    if not path.exists():
        path.parent.mkdir(parents=True, exist_ok=True)
        f = mask_to_sdf(*segmentation(case)[name], h)
        part = path.with_suffix(f'.{os.getpid()}.npz')
        np.savez(part, f=f.f.astype(np.float16), origin=f.origin, h=h)
        os.replace(part, path)
    return load_sdf(path)


def partition(name, group, h, sigma, load):
    """One structure out of a group that is smoothed as a single body, so neighbours meet without gaps."""
    own = load(name)
    if group == [name]:
        return smooth(own, sigma)
    end = own.origin + np.array(own.f.shape) * h
    rest = np.full(own.f.shape, 8.0, np.float32)
    for other in group:
        g = None if other == name else load(other)
        if g is None or np.any(g.origin > end) or np.any(g.origin + np.array(g.f.shape) * h < own.origin):
            continue
        rest = np.minimum(rest, resample(g, h, like=own).f)
    body = smooth(Field(np.minimum(own.f, rest), own.origin, own.h), sigma)
    a, b = smooth(own, sigma), smooth(Field(rest, own.origin, own.h), sigma)
    return Field(np.maximum(body.f, (a.f - b.f) / 2 - 0.2), own.origin, own.h)


# ---------------------------------------------------------------- shape operations


def height_grid(f):
    return (f.origin[1] + np.arange(f.f.shape[1]) * f.h[1])[None, :, None]


def open_ends(f, wall, ends, depth=7.0):
    """Turn flat scan-limit cuts into open vessel ends with a visible wall and lumen."""
    y = height_grid(f)
    filled = np.flatnonzero((f.f < 0).any((0, 2)))
    out = f.f
    for end, sign in ((filled[-1], 1), (filled[0], -1)):
        if ('top' if sign > 0 else 'bottom') not in ends:
            continue
        plane = y.ravel()[end] - sign * (wall + 0.6)
        lumen = np.maximum(f.f + wall, sign * (plane - sign * depth - y))
        out = np.maximum(np.maximum(out, sign * (y - plane)), -lumen)
    return Field(out.astype(np.float32), f.origin, f.h)


def airway_wall(lumen, line, hollow=True):
    """Lumen surface plus a wall that thins from trachea to segmental bronchi; hollow, or the outer surface alone."""
    g = np.stack(np.meshgrid(*[np.arange(0, n, 3) for n in lumen.f.shape], indexing='ij'), -1)
    r = line.radius_near(g.reshape(-1, 3) * lumen.h + lumen.origin).reshape(g.shape[:3])
    r = resample(Field(ndi.gaussian_filter(r, 1.0), lumen.origin, lumen.h * 3), lumen.h[0], like=lumen, fill=1.0).f
    wall = np.clip(0.42 + 0.13 * r, 0.5, 1.7).astype(np.float32)
    top = lumen.origin[1] + np.flatnonzero((lumen.f < 0).any((0, 2)))[-1] * lumen.h[1]
    solid = lumen.f - wall
    if hollow:
        solid = np.maximum(solid, -np.maximum(lumen.f, 2.2 - r))  # segmental branches stay solid
    return Field(np.maximum(solid, height_grid(lumen) - (top - 2.4)).astype(np.float32), lumen.origin, lumen.h)


def contact(job, f, v, n):
    """Shade where another structure lies against this one: 1 in the open, lower in the crease between them."""
    end = f.origin + np.array(f.f.shape) * f.h
    rest = np.full(f.f.shape, 8.0, np.float32)
    for other in job['contact']:
        if other == job['src'][2]:
            continue
        g = load_sdf(CACHE / job['src'][1] / f'{other}.npz')
        if np.any(g.origin > end) or np.any(g.origin + np.array(g.f.shape) * g.h < f.origin):
            continue
        rest = np.minimum(rest, resample(g, job['h'], like=f).f)
    return occlusion(Field(rest, f.origin, f.h), v, n, scales=(2.0, 5.0), weights=(0.5, 0.5))


def epicardial_fat(ct, v, n, faces):
    """Fat seen on the CT just outside the myocardium, 0..1 (partial volume with lung is discounted)."""
    thick, alive = np.zeros(len(v)), np.ones(len(v))
    for o in np.arange(-0.6, 7, 0.7):
        hu = ct.sample(v + n * o, cval=-1000)
        alive = alive * (hu > -190)
        thick += 0.7 * alive * smoothstep(-10, -45, hu) * smoothstep(-190, -140, hu)
    w = np.clip((thick - 2.2) / 3.6, 0, 1)
    mean = neighbour_mean(len(v), faces)
    for _ in range(14):
        w = 0.4 * w + 0.6 * (mean @ w)
    return w


# ---------------------------------------------------------------- one structure


def build(job):
    t0 = time.time()
    kind, h, sigma, case = job['tissue'], job['h'], job.get('sigma', 0.8), job['case']
    ctx, wall = {}, job.get('wall', 1.0) if job.get('ends') else None
    src = job['src']
    if src[0] == 'mesh':  # carried through as drawn (station lettering)
        raw = np.load(CACHE / src[1] / f'{src[2]}.npz')
        corner = raw['v'][raw['faces']]
        flat = np.cross(corner[:, 1] - corner[:, 0], corner[:, 2] - corner[:, 0])
        solid = np.linalg.norm(flat, axis=1) > 1e-6
        v, n = corner[solid].reshape(-1, 3), np.repeat(flat[solid], 3, axis=0)
        c = np.broadcast_to(T.rgb(job['swatch']), v.shape).astype(np.float32)
        return job, v, np.arange(len(v)).reshape(-1, 3), n, c
    if src[0] == 'sdf':
        group = job.get('joined', [src[2]])
        f = partition(src[2], group, h, sigma, lambda n: resample(load_sdf(CACHE / src[1] / f'{n}.npz'), h))
    elif src[0] == 'lobe':
        m, o, s = ts_mask(src[1], src[2])
        soft = ndi.gaussian_filter(np.pad(largest(m), 4).astype(np.float32), sigma / s)
        f = resample(Field((0.5 - soft) * 2.507 * sigma, o - 4 * s, s), h)
        f = Field(f.f + 0.3, f.origin, f.h)
    elif src[0] == 'label':
        f = partition(src[1], src[2], h, sigma, lambda n: label_sdf(case, n, h))
    if kind == 'airway':
        if job.get('shell'):  # source already has a wall: recover its lumen for the centreline
            solid = f.f < 0
            top = np.flatnonzero(solid.any((0, 2)))[-1] - int(3 / h)
            cap = solid.copy()
            cap[:, top:] = True
            filled = ndi.binary_fill_holes(cap[:, : top + 1])
            for k in range(top):  # airways cut open at the scan edge still close within a slice
                filled[:, k] |= ndi.binary_fill_holes(solid[:, k])
            lumen = np.zeros_like(solid)
            lumen[:, : top + 1] = filled & ~solid[:, : top + 1]
            lumen = largest(lumen)
            d = ndi.distance_transform_edt(~lumen) - ndi.distance_transform_edt(lumen)
            ctx['line'] = Centreline(Field((d * h).astype(np.float32), f.origin, f.h))
            y = height_grid(f)
            f = Field(np.maximum(f.f, y - (f.origin[1] + top * h)), f.origin, f.h)
        else:
            ctx['line'] = Centreline(f)
            f = airway_wall(f, ctx['line'], hollow=not job.get('outer'))
    if job.get('through'):  # let the fistula open through the wall
        tract = smooth(resample(label_sdf(case, job['through'], 0.3), h, like=f), 0.5)
        f = Field(np.maximum(f.f, 0.25 - tract.f), f.origin, f.h)
    before = f
    if wall:
        f = open_ends(f, wall, job['ends'])
    v, faces, n = extract(f, min_area=job.get('min_area', 30.0), min_share=job.get('min_share', 0), keep_largest=job.get('one', False))
    ao = occlusion(f, v, n)
    if job.get('contact'):
        ao = ao * (0.35 + 0.65 * contact(job, f, v, n))
    ctx.update(v=v, n=n, faces=faces)
    if kind == 'heart' and job.get('ct'):
        ctx['fat'] = epicardial_fat(read_ct(job['ct']), v, n, faces) * job.get('fat_share', 1)
    v2, n2, c = getattr(T, kind)(ctx, **job.get('look', {}))
    if wall:
        deep = smoothstep(0.35 * wall, 0.9 * wall, -before.sample(v))
        c = c * (1 - deep[:, None]) + T.rgb('#5b1c1c') * deep[:, None]
    shade = 0.22 + 0.78 * ao[:, None]
    c = c * shade ** np.array([0.85, 1.12, 1.12])  # occluded tissue stays warm
    print(f"{job['id']:32s} {len(faces):8d} tris  {time.time() - t0:5.1f}s", flush=True)
    return job, v2.astype(np.float32), faces, n2.astype(np.float32), c.astype(np.float32)


# ---------------------------------------------------------------- models

A, V, PA, PV, SMALL = T.ARTERY, T.VEIN, T.PULMONARY_ARTERY, T.PULMONARY_VEIN, T.SMALL_VESSEL
NODE = '#8faa55'
# 2 mm slices need a wider filter on the large structures of thoracic-1
WIDE = {n: 2.2 for n in ('aorta', 'inferior-vena-cava', 'superior-vena-cava', 'left-brachiocephalic-vein', 'right-brachiocephalic-vein', 'pulmonary-artery')}
# where a vessel is cut by the scan limit it is drawn as an open end
ENDS = {
    'aorta': dict(ends='bottom', wall=1.6),
    'inferior-vena-cava': dict(ends='bottom', wall=1.0),
    'right-common-carotid-artery': dict(ends='top', wall=0.8),
    'left-common-carotid-artery': dict(ends='top', wall=0.8),
}


def lobes(ts_case, **kw):
    return [dict(id=k, src=('lobe', ts_case, i), tissue='lung', h=1.6, sigma=1.9, one=True, swatch='#cf9d97', **kw) for k, i in LOBES.items()]


def thoracic_1():
    seg_ct = ROOT / 'public/models/ebus-case-001-ct.nrrd'
    great = ['aorta', 'brachiocephalic-trunk', 'right-subclavian-artery', 'left-subclavian-artery', 'right-common-carotid-artery', 'left-common-carotid-artery', 'right-brachiocephalic-vein', 'left-brachiocephalic-vein', 'superior-vena-cava', 'azygous-vein', 'inferior-vena-cava', 'right-atrium', 'right-ventricle', 'pulmonary-artery', 'pulmonary-venous-system', 'left-atrium', 'left-atrial-appendage', 'left-ventricle']
    look = {n: A for n in great if 'artery' in n or n in ('aorta', 'brachiocephalic-trunk')}
    look |= {n: V for n in great if 'cava' in n or 'vein' in n}
    look |= {'pulmonary-artery': PA, 'pulmonary-venous-system': PV}
    chambers = {
        'right-atrium': dict(base='#7d4a55', deep='#5a3140'), 'right-ventricle': dict(base='#8a4640', deep='#642c2b'),
        'left-atrium': dict(base='#9c4a48', deep='#74302f'), 'left-atrial-appendage': dict(base='#a45650', deep='#7a3532'),
        'left-ventricle': dict(base='#8f3a31', deep='#64231f'),
    }  # fmt: skip
    jobs = []
    for name in great:
        if name in chambers:
            jobs.append(dict(id=name, src=('label', name, great), tissue='heart', h=0.95, sigma=2.2, ct=seg_ct, one=True, look=chambers[name], swatch=chambers[name]['base']))
        else:
            c = look[name]
            jobs.append(dict(id=name, src=('label', name, great), tissue='vessel', h=0.8, sigma=WIDE.get(name, 1.5), look=c, swatch=c['base'], **ENDS.get(name, {})))
    jobs.append(dict(id='airway', src=('label', 'airway', ['airway']), tissue='airway', h=0.6, sigma=0.9, one=True, swatch='#e6d3c2'))
    jobs.append(dict(id='esophagus', src=('label', 'esophagus', ['esophagus']), tissue='esophagus', h=0.8, sigma=1.9, swatch='#bb7468'))
    for s in ['1r', '1l', '2r', '2l', '3a', '4r', '4l', '5', '6', '7', '10r', '10l', '11rs', '11ri', '11l']:
        jobs.append(dict(id=f'station-{s}', src=('label', f'station-{s}', [f'station-{s}']), tissue='node', h=0.45, sigma=0.7, min_area=4, min_share=0.12, swatch=NODE))
    return jobs


def thoracic_2():
    s = lambda name: ('sdf', 't2', name)  # noqa: E731
    jobs = lobes('t2', opacity=0.42, rim=[0.16, 0.8, 1.6])
    jobs += [
        dict(id='airway', src=s('airway'), tissue='airway', h=0.68, sigma=0.5, one=True, swatch='#e6d3c2'),
        dict(id='aorta', src=s('aorta'), tissue='vessel', h=1.0, sigma=0.9, ends='bottom', wall=1.6, joined=['aorta', 'arteries'], look=A, swatch=A['base'], one=True),
        dict(id='arteries', src=s('arteries'), tissue='vessel', h=0.7, sigma=0.7, ends='top', wall=0.9, joined=['aorta', 'arteries'], look=A, swatch=A['base']),
        dict(id='pulmonary-artery', src=s('pulmonary-artery'), tissue='vessel', h=0.8, sigma=0.55, min_area=160, look=PA, swatch=PA['base']),
        dict(id='pulmonary-venous-system', src=s('pulmonary-venous-system'), tissue='vessel', h=0.7, sigma=0.8, look=PV, swatch=PV['base']),
        dict(id='veins', src=s('veins'), tissue='vessel', h=0.75, sigma=0.8, look=V, swatch=V['base']),
        dict(id='peripheral-blood-vessels', src=s('peripheral-blood-vessels'), tissue='vessel', h=0.75, sigma=0.35, min_area=110, look=SMALL, swatch=SMALL['base']),
        dict(id='heart', src=s('heart'), tissue='heart', h=1.0, sigma=1.1, one=True, ct=CT / 'Lymphnode_education.nrrd', swatch='#8f3a31'),
        dict(id='esophagus', src=s('esophagus'), tissue='esophagus', h=0.8, sigma=1.0, one=True, swatch='#bb7468'),
        dict(id='thyroid', src=s('thyroid'), tissue='thyroid', h=0.6, sigma=0.8, swatch='#9a4035'),
    ]
    for k in ['2r', '2l', '4r', '4l', '5', '6', '7', '10r', '10l', '11rs', '11ri', '11l']:
        jobs.append(dict(id=f'{k}-lymph-node', src=s(f'{k}-lymph-node'), tissue='node', h=0.5, sigma=0.7, min_area=6, min_share=0.05, swatch=NODE))
    jobs.append(dict(id='node-labels', src=('mesh', 't2', 'node-labels'), tissue='flat', h=0.5, swatch='#f1e3a4'))
    return jobs


def y_stent():
    s = lambda name: ('sdf', 'ys', name)  # noqa: E731
    jobs = [dict(id=k, src=('sdf', 'yslow', k), tissue='lung', h=1.6, sigma=2.2, one=True, swatch='#cf9d97', opacity=0.36, rim=[0.12, 0.75, 1.7]) for k in LOBES]
    return jobs + [
        dict(id='airway', src=s('airway'), tissue='airway', h=0.62, sigma=0.45, shell=True, one=True, swatch='#e6d3c2', opacity=0.5, rim=[0.3, 0.95, 1.4]),
        dict(id='stent', src=('sdf', 'ys', 'stent'), tissue='stent', h=0.5, sigma=0.5, one=True, swatch='#e6cf8a'),
        dict(id='aorta', src=s('aorta'), tissue='vessel', h=1.0, sigma=0.9, ends='bottom', wall=1.6, joined=['aorta', 'arteries'], look=A, swatch=A['base'], one=True),
        dict(id='arteries', src=s('arteries'), tissue='vessel', h=0.7, sigma=0.7, ends='top', wall=0.9, joined=['aorta', 'arteries'], look=A, swatch=A['base']),
        dict(id='pulmonary-artery', src=s('pulmonary-artery'), tissue='vessel', h=0.75, sigma=0.5, min_area=160, look=PA, swatch=PA['base']),
        dict(id='pulmonary-venous-system', src=s('pulmonary-venous-system'), tissue='vessel', h=0.7, sigma=0.8, look=PV, swatch=PV['base']),
        dict(id='veins', src=s('veins'), tissue='vessel', h=0.8, sigma=0.9, ends='bottom', wall=1.0, look=V, swatch=V['base']),
        dict(id='heart', src=s('heart'), tissue='heart', h=1.0, sigma=1.2, one=True, ct=CT / 'Y-stent.nrrd', swatch='#8f3a31'),
        dict(id='esophagus', src=s('esophagus'), tissue='esophagus', h=0.8, sigma=1.0, one=True, swatch='#bb7468'),
        dict(id='thyroid', src=s('thyroid'), tissue='thyroid', h=0.6, sigma=0.8, swatch='#9a4035'),
    ]  # fmt: skip


def te_fistula():
    great = ['heart', 'pulmonary-venous-system', 'pulmonary-artery', 'aorta', 'inferior-vena-cava', 'brachiocephalic-trunk', 'right-subclavian-artery', 'left-subclavian-artery', 'right-common-carotid-artery', 'left-common-carotid-artery', 'left-brachiocephalic-vein', 'right-brachiocephalic-vein', 'superior-vena-cava']
    jobs = [dict(id='heart', src=('label', 'heart', great), tissue='heart', h=0.95, sigma=1.3, one=True, ct=CT / 'TE Fistula.nrrd', swatch='#8f3a31')]
    look = {'pulmonary-venous-system': PV, 'pulmonary-artery': PA} | {n: V for n in great if 'cava' in n or 'vein' in n}
    for name in great[1:]:
        c = look.get(name, A)
        jobs.append(dict(id=name, src=('label', name, great), tissue='vessel', h=0.8, sigma=1.0, look=c, swatch=c['base'], **ENDS.get(name, {})))
    return jobs + [
        dict(id='airway', src=('label', 'airway', ['airway']), tissue='airway', h=0.55, sigma=0.5, shell=True, one=True, through='fistula', swatch='#e6d3c2'),
        dict(id='esophagus', src=('label', 'esophagus', ['esophagus']), tissue='esophagus', h=0.6, sigma=0.7, one=True, through='fistula', swatch='#bb7468'),
        dict(id='fistula', src=('label', 'fistula', ['fistula']), tissue='fistula', h=0.3, sigma=0.6, min_area=2, swatch='#d11f45'),
    ]


def ebus_simulator():
    """The EBUS simulator's own meshes, resurfaced. Its ultrasound volume is cut from the same meshes, so
    smoothing stays under a voxel and no structure is added, moved or left out."""
    s = lambda name: ('sdf', 'es', name)  # noqa: E731
    great = ['aorta', 'brachiocephalic-trunk', 'right-subclavian-artery', 'left-subclavian-artery', 'right-common-carotid-artery', 'left-common-carotid-artery', 'right-brachiocephalic-vein', 'left-brachiocephalic-vein', 'superior-vena-cava', 'azygous', 'right-atrium', 'right-ventricle', 'pulmonary-artery', 'pulmonary-venous-system', 'left-atrium', 'atrial-appendage-left', 'left-ventricle']
    # The simulator's convention: systemic arteries and left heart red, systemic veins and right heart blue.
    artery = dict(base='#a83c34', pale='#cf8f7f', deep='#74241f')
    vein = dict(base='#48699a', pale='#8ba3c2', deep='#2f4a74')
    look = {n: artery for n in great if 'artery' in n or n in ('aorta', 'brachiocephalic-trunk')}
    look |= {n: vein for n in great if 'cava' in n or 'vein' in n or n == 'azygous'}
    look |= {'pulmonary-artery': dict(base='#3f689f', pale='#86a4c8', deep='#284a7c'), 'pulmonary-venous-system': dict(base='#b5616a', pale='#d59d9d', deep='#863e49')}
    chambers = {
        'right-atrium': dict(base='#665676', deep='#483b58'), 'right-ventricle': dict(base='#775062', deep='#553646'),
        'left-atrium': dict(base='#a84c47', deep='#7c302e'), 'atrial-appendage-left': dict(base='#b05c55', deep='#833a37'),
        'left-ventricle': dict(base='#963b32', deep='#692520'),
    }  # fmt: skip
    near = [*great, 'airway', 'esophagus']
    jobs = []
    for name in great:
        shared = dict(id=name, src=s(name), joined=great, contact=near)
        if name in chambers:
            jobs.append(dict(shared, tissue='heart', h=0.9, sigma=0.7, fat_share=0.6, ct=ROOT / 'public/models/ebus-case-001-ct.nrrd', one=True, look=dict(chambers[name], fat='#c39a70'), swatch=chambers[name]['base']))
        else:
            jobs.append(dict(shared, tissue='vessel', h=0.7, sigma=0.6, look=look[name], swatch=look[name]['base'], **ENDS.get(name, {})))
    jobs.append(dict(id='airway', src=s('airway'), tissue='airway', h=0.6, sigma=0.5, one=True, outer=True, contact=near, swatch='#e6d3c2'))
    jobs.append(dict(id='esophagus', src=s('esophagus'), tissue='esophagus', h=0.7, sigma=0.7, contact=near, swatch='#bb7468'))
    # Nodes are seen from millimetres away through the airway wall, so they keep a finer mesh.
    for k in ['2r', '2l', '4r', '4l', '7', '10r', '10l', '11rs', '11ri', '11l']:
        jobs.append(dict(id=f'station-{k}', look=dict(strands=0.1), src=s(f'station-{k}'), tissue='node', h=0.4, sigma=1.0, min_area=4, swatch=NODE, simplify_mm=0.012))
    return [dict(j, plain=True) for j in jobs]


MODELS = {'thoracic-1': thoracic_1, 'thoracic-2': thoracic_2, 'y-stent': y_stent, 'te-fistula': te_fistula, 'ebus-simulator': ebus_simulator}


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('model', choices=MODELS)
    ap.add_argument('--only', default='')
    ap.add_argument('--out', default=str(CACHE / 'glb'))
    ap.add_argument('--workers', type=int, default=5)
    a = ap.parse_args()
    only = set(filter(None, a.only.split(',')))
    jobs = [dict(j, case=a.model) for j in MODELS[a.model]() if not only or j['id'] in only]
    for size in {j['h'] for j in jobs if j['src'][0] == 'label'}:
        names = {n for j in jobs if j['src'][0] == 'label' and j['h'] == size for n in j['src'][2]}
        with ProcessPoolExecutor(a.workers) as pool:
            list(pool.map(label_sdf, [a.model] * len(names), sorted(names), [size] * len(names)))
    detail = {k: (k, *T.detail_texture(k)) for k in ('tissue', 'lung')}
    glb, total = Glb(), 0
    with ProcessPoolExecutor(a.workers) as pool:
        for job, v, faces, n, c in pool.map(build, jobs):
            rough, normal, tile, tex = T.FINISH[job['tissue']]
            total += len(faces)
            glb.add(job['id'], v, faces, n, c, swatch=job['swatch'], roughness=rough, normal_scale=normal, tile=tile, detail=None if job.get('plain') else detail.get(tex), opacity=job.get('opacity', 1.0), rim=job.get('rim'), simplify_mm=job.get('simplify_mm'))
    Path(a.out).mkdir(parents=True, exist_ok=True)
    path = Path(a.out) / f"{a.model}{'-part' if only else ''}.glb"
    glb.save(path)
    print(f'{path} {total} triangles, {path.stat().st_size / 1e6:.1f} MB before compression')


if __name__ == '__main__':
    main()
