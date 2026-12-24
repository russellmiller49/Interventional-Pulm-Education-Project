"""The chest inside the suite's patient, from the course CT.

  npm run imaging:suite-models

Shapes come from the CT: the airway segmentation the course already uses, and TotalSegmentator's
lobes, heart, great vessels and bones (Local-Data `viewer-models-v2/ts/pi_total.nii.gz`). Surface
color and the cartilage rings are drawn. Output is in the course frame: x patient's left,
y anterior, z superior, mm from the center of the CT.
"""

import os
import sys
from concurrent.futures import ProcessPoolExecutor
from pathlib import Path

import numpy as np
import SimpleITK as sitk
from scipy import ndimage as ndi

ROOT = Path(__file__).resolve().parents[2]
sys.path[:0] = [str(ROOT / 'scripts'), str(ROOT / 'scripts/anatomy-models')]

import tissue as T  # noqa: E402
from airway import Centreline, smoothstep  # noqa: E402
from build import airway_wall, largest  # noqa: E402
from fields import Field, lps_to_viewer, mask_to_sdf, read_segmentation  # noqa: E402
from glb import Glb  # noqa: E402
from local_data import local_data_path  # noqa: E402
from surface import extract, occlusion, resample, smooth  # noqa: E402

TS = Path(local_data_path('raw-assets', 'anatomy', 'viewer-models-v2', 'ts', 'pi_total.nii.gz'))
AIRWAY = Path(os.environ['IMAGING_SOURCE_DIR']) / 'SEGMENTATION.seg.nrrd'
LOBES = (10, 11, 12, 13, 14)
VEINS = (53, 59, 60, 62, 63)
ARTERIES = (52, 54, 55, 56, 57, 58)
CARTILAGE = 117
BONES = {
    'spine': tuple(range(25, 51)),
    'ribs': tuple(range(92, 116)),
    'sternum': (116,),
    'shoulders': (69, 70, 71, 72, 73, 74),
    'cartilage': (CARTILAGE,),
}


def labels():
    im = sitk.DICOMOrient(sitk.ReadImage(str(TS)), 'LPS')
    size, spacing = np.array(im.GetSize()), np.array(im.GetSpacing())
    origin = np.array(im.GetOrigin())
    return np.transpose(sitk.GetArrayFromImage(im), (2, 1, 0)), spacing, origin, origin + spacing * (size - 1) / 2


def soft(mask, origin, spacing, h, sigma, grow=0.0):
    """A smooth signed-distance field from a label: the half level of its blurred occupancy."""
    at = np.argwhere(mask)
    pad = np.ceil(4 * sigma / spacing).astype(int) + 2
    lo, hi = np.maximum(at.min(0) - pad, 0), np.minimum(at.max(0) + pad + 1, mask.shape)
    m = mask[tuple(slice(a, b) for a, b in zip(lo, hi))]
    f = ndi.gaussian_filter(np.pad(m, 3).astype(np.float32), sigma / spacing)
    out = resample(Field((0.5 - f) * 2.507 * sigma, origin + (lo - 3) * spacing, spacing), h)
    return Field(out.f - grow, out.origin, out.h)


def bone_colour(v, n):
    c = T.mix('#e6d8ba', '#cdb68d', smoothstep(-0.5, 1.0, T.noise(v, 16, 211, 3)) * 0.6)
    c = T.mix(c, '#f4ecd8', smoothstep(0.2, 1.2, T.noise(v, 5, 213, 2)) * 0.5)
    return c


def part(job):
    kind, name = job
    vol, spacing, origin, _ = labels()
    pick = lambda ids: lps_to_viewer(np.isin(vol, ids), spacing, origin)  # noqa: E731
    if kind == 'airway':
        m, o, s = next(iter(read_segmentation(AIRWAY).values()))
        lumen = smooth(mask_to_sdf(largest(m), o, s, 0.55), 0.7)
        line = Centreline(lumen)
        f = airway_wall(lumen, line, hollow=False)
        v, faces, n = extract(f, keep_largest=True)
        ao = occlusion(f, v, n)
        v, n, c = T.airway(dict(v=v, n=n, faces=faces, line=line))
        return name, v, faces, n, c * (0.5 + 0.5 * ao[:, None])
    if kind == 'lung':
        f = soft(largest(pick([name])[0]), *pick([name])[1:], 1.6, 1.8, -0.35)
        v, faces, n = extract(f, keep_largest=True)
        return 'Lungs', v, faces, n, T.mix('#e6a9a2', '#d28f8c', smoothstep(-0.7, 0.9, T.noise(v, 26, 61, 3)))
    if kind == 'heart':
        f = soft(largest(pick([51, 61])[0]), *pick([51, 61])[1:], 1.4, 2.4)
        v, faces, n = extract(f, keep_largest=True)
        ao = occlusion(f, v, n)
        v, n, c = T.heart(dict(v=v, n=n, faces=faces))
        return name, v, faces, n, c * (0.55 + 0.45 * ao[:, None])
    if kind == 'vessel':
        ids, look = (ARTERIES, T.ARTERY) if name == 'Arteries' else (VEINS, T.VEIN)
        f = soft(*pick(ids), 1.1, 1.4)
        v, faces, n = extract(f, min_area=400)
        ao = occlusion(f, v, n)
        v, n, c = T.vessel(dict(v=v, n=n, faces=faces), **look)
        return name, v, faces, n, c * (0.5 + 0.5 * ao[:, None])
    # Bones: one body each so that touching levels stay apart where the scan separates them.
    parts = []
    for ids in (BONES[name],) if name != 'spine' else tuple((i,) for i in BONES['spine']):
        m, o, s = pick(ids)
        if m.sum() < 200:
            continue
        f = soft(m, o, s, 0.9 if name != 'spine' else 1.0, 1.15 if name in ('ribs', 'cartilage') else 1.3, 0.25)
        v, faces, n = extract(f, min_area=150)
        ao = occlusion(f, v, n)
        c = T.mix('#d7e2e4', '#b4c6cb', smoothstep(-0.5, 1.0, T.noise(v, 14, 215, 2))) if name == 'cartilage' else bone_colour(v, n)
        parts.append((v, faces, n, c * (0.45 + 0.55 * ao[:, None])))
    v, faces, n, c, k = [], [], [], [], 0
    for a, b, d, e in parts:
        v.append(a), faces.append(b + k), n.append(d), c.append(e)
        k += len(a)
    return 'Bones', np.concatenate(v), np.concatenate(faces), np.concatenate(n), np.concatenate(c)


FINISH = {  # roughness, detail strength, tile (mm), detail, simplification (mm)
    'Airways': (0.42, 0.35, 18, 'tissue', 0.3),
    'Heart': (0.4, 0.7, 26, 'tissue', 0.7),
    'Arteries': (0.4, 0.28, 26, 'tissue', 0.5),
    'Veins': (0.4, 0.28, 26, 'tissue', 0.5),
    'Bones': (0.62, 0, 0, None, 0.55),
    'Lungs': (0.4, 0, 0, None, 0.9),
}


def main(out):
    jobs = [('airway', 'Airways'), ('heart', 'Heart'), ('vessel', 'Arteries'), ('vessel', 'Veins')]
    jobs += [('bone', n) for n in BONES] + [('lung', n) for n in LOBES]
    _, _, _, centre = labels()
    c = np.array([centre[0], centre[2], -centre[1]])
    groups = {}
    with ProcessPoolExecutor(6) as pool:
        for name, *mesh in pool.map(part, jobs):
            groups.setdefault(name, []).append(mesh)
    glb = Glb()
    for name in FINISH:
        k, v, faces, n, col = 0, [], [], [], []
        for a, b, d, e in groups[name]:
            v.append(a), faces.append(b + k), n.append(d), col.append(e)
            k += len(a)
        v, faces, n, col = (np.concatenate(x) for x in (v, faces, n, col))
        v, n = (v - c)[:, [0, 2, 1]], n[:, [0, 2, 1]]  # x left, y anterior, z superior
        t = np.einsum('ij,ij->i', np.cross(v[faces[:, 1]] - v[faces[:, 0]], v[faces[:, 2]] - v[faces[:, 0]]), n[faces].mean(1))
        faces = np.where((t < 0)[:, None], faces[:, ::-1], faces)
        rough, strength, tile, detail, simplify = FINISH[name]
        extra = dict(detail=(detail, *T.detail_texture(detail)), normal_scale=strength, tile=tile) if detail else {}
        glb.add(name, v, faces, n, col, swatch='#cccccc', roughness=rough, simplify_mm=simplify, **extra)
        print(f'{name}: {len(faces)} triangles, {v.min(0).round(1)} to {v.max(0).round(1)}')
    glb.save(Path(out) / 'chest.glb')


if __name__ == '__main__':
    main(sys.argv[1])
