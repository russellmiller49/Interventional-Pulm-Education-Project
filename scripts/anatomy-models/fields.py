"""Volumes and signed-distance fields for the anatomy viewer models.

Every array is indexed [x, y, z] in the viewer frame: x = patient left, y = superior, z = anterior, mm.
"""

import re
from dataclasses import dataclass

import nrrd
import numpy as np
from scipy import ndimage as ndi


@dataclass
class Field:
    f: np.ndarray
    origin: np.ndarray
    h: np.ndarray  # spacing per axis

    def to_index(self, p):
        return ((p - self.origin) / self.h).T

    def sample(self, p, order=1, cval=None):
        kw = dict(mode='nearest') if cval is None else dict(mode='constant', cval=cval)
        return ndi.map_coordinates(self.f, self.to_index(p), order=order, prefilter=order > 1, **kw)


def lps_to_viewer(vol, spacing, origin_lps):
    """[L, P, S] array with positive spacing -> [L, S, A]."""
    a = np.transpose(vol, (0, 2, 1))[:, :, ::-1]
    n = vol.shape[1]
    origin = np.array([origin_lps[0], origin_lps[2], -(origin_lps[1] + (n - 1) * spacing[1])])
    return a, origin, np.array([spacing[0], spacing[2], spacing[1]])


def read_nrrd_volume(path):
    data, head = nrrd.read(str(path))
    dirs = np.array([d for d in head['space directions'] if not np.any(np.isnan(np.array(d, float)))], float)
    origin = np.array(head['space origin'], float)
    if data.ndim == 4:
        return data, head, dirs, origin
    step = np.diag(dirs).copy()
    for axis in range(3):
        if step[axis] < 0:
            data = np.flip(data, axis)
            origin[axis] += step[axis] * (data.shape[axis] - 1)
            step[axis] = -step[axis]
    return data, head, step, origin


def read_ct(path):
    data, _, step, origin = read_nrrd_volume(path)
    vol, o, h = lps_to_viewer(data, step, origin)
    return Field(vol.astype(np.float32), o, h)


def read_segmentation(path):
    """Slicer .seg.nrrd -> {name: (bool [L,S,A], origin, spacing)}; handles shared layers."""
    data, head, dirs, origin = read_nrrd_volume(path)
    if data.ndim == 3:
        data = data[None]
        step = np.asarray(dirs)
    else:
        step = np.diag(dirs)
    out = {}
    i = 0
    while f'Segment{i}_Name' in head:
        layer, value = int(head.get(f'Segment{i}_Layer', 0)), int(head[f'Segment{i}_LabelValue'])
        mask = data[layer] == value
        out[re.sub(r'[^a-z0-9]+', '-', head[f'Segment{i}_Name'].lower()).strip('-')] = lps_to_viewer(mask, step, origin)
        i += 1
    return out


def load_sdf(path):
    z = np.load(path)
    return Field(z['f'].astype(np.float32), z['origin'].astype(float), np.full(3, float(z['h'])))


def mask_to_sdf(mask, origin, spacing, h, pad=6.0):
    """Shape-based interpolation of an anisotropic label map to an isotropic signed-distance field.

    In-plane distances are computed per slice and interpolated between slices, so 2 mm slices do not
    leave terraces; the result is re-distanced in 3D.
    """
    idx = np.argwhere(mask)
    lo = np.maximum(idx.min(0) - np.ceil(pad / spacing).astype(int), 0)
    hi = np.minimum(idx.max(0) + np.ceil(pad / spacing).astype(int) + 1, mask.shape)
    m = mask[lo[0] : hi[0], lo[1] : hi[1], lo[2] : hi[2]]
    m = np.pad(m, ((2, 2),) * 3)
    lo = lo - 2
    s = np.full(m.shape, 30.0, np.float32)
    for k in range(m.shape[1]):  # y (superior) is the slice axis
        a = m[:, k]
        if a.any():
            d = ndi.distance_transform_edt(~a, sampling=(spacing[0], spacing[2])) - ndi.distance_transform_edt(
                a, sampling=(spacing[0], spacing[2])
            )
            s[:, k] = np.clip(d - np.sign(d) * 0.5 * spacing[0], -30, 30)
        else:
            s[:, k] = np.nan
    # empty slices: distance grows by one slice spacing from the nearest filled one
    full = ndi.distance_transform_edt(~m, sampling=spacing) - 0.5 * spacing.max()
    s = np.where(np.isnan(s), np.maximum(full, 0.3), s).astype(np.float32)
    o = origin + lo * spacing
    n = np.floor((np.array(m.shape) - 1) * spacing / h).astype(int) + 1
    zoom = [np.arange(n[a]) * h / spacing[a] for a in range(3)]
    grid = np.stack(np.meshgrid(*zoom, indexing='ij'))
    f = ndi.map_coordinates(s, grid, order=1, mode='nearest')
    return Field(redistance(f, h), o, np.full(3, h))


def redistance(f, h):
    inside = f < 0
    d = ndi.distance_transform_edt(~inside) - ndi.distance_transform_edt(inside)
    d = (d - np.sign(d) * 0.5) * h
    near = np.abs(d) < 1.2 * h  # keep the sub-voxel position the interpolation found
    g = np.sqrt(sum(c * c for c in np.gradient(f, h)))
    return np.where(near, np.clip(f / np.maximum(g, 0.35), -1.2 * h, 1.2 * h), d).astype(np.float32)
