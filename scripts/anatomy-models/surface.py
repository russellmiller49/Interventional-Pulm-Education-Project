"""Signed-distance field -> evenly triangulated surface with field normals."""

import numpy as np
from scipy import ndimage as ndi
from scipy import sparse
from scipy.sparse.csgraph import connected_components
from skimage.measure import marching_cubes

from fields import Field


def smooth(field, sigma):
    """Gaussian smoothing with a second-order correction, so thin tubes keep their calibre."""
    if sigma <= 0:
        return field
    s = sigma / field.h
    g = ndi.gaussian_filter(field.f, s, mode='nearest')
    lap = sum(
        ndi.gaussian_filter1d(g, s[a] * 0.35 + 0.5, axis=a, order=2, mode='nearest') / field.h[a] ** 2 for a in range(3)
    )
    return Field(g - 0.5 * sigma**2 * np.clip(lap, -1.2, 1.2), field.origin, field.h)


def resample(field, h, like=None, fill=8.0):
    """Trilinear resample onto an isotropic grid: the field's own box, or the grid of another field."""
    lo = field.origin if like is None else like.origin
    n = np.maximum(np.floor((np.array(field.f.shape) - 1) * field.h / h).astype(int) + 1, 4)
    n = n if like is None else like.f.shape
    f = ndi.affine_transform(
        field.f, h / field.h, (lo - field.origin) / field.h, output_shape=tuple(n), order=1, mode='constant', cval=fill
    )
    return Field(f.astype(np.float32), lo, np.full(3, float(h)))


def components(n_vertices, faces):
    e = np.concatenate([faces[:, [0, 1]], faces[:, [1, 2]]])
    g = sparse.coo_matrix((np.ones(len(e), bool), (e[:, 0], e[:, 1])), shape=(n_vertices, n_vertices))
    return connected_components(g, directed=False)


def compact(v, faces, *extra):
    used = np.zeros(len(v), bool)
    used[faces] = True
    remap = np.cumsum(used) - 1
    return (v[used], remap[faces].astype(np.int32), *[e[used] for e in extra])


def neighbour_mean(n, faces):
    e = np.concatenate([faces[:, [0, 1]], faces[:, [1, 2]], faces[:, [2, 0]]])
    e = np.concatenate([e, e[:, ::-1]])
    a = sparse.csr_matrix((np.ones(len(e), np.float32), (e[:, 0], e[:, 1])), shape=(n, n))
    a.data[:] = 1
    d = np.asarray(a.sum(1)).ravel()
    return sparse.diags((1 / np.maximum(d, 1)).astype(np.float32)) @ a


def gradient_at(field, p):
    g = np.empty_like(p)
    e = 0.6 * field.h
    for a in range(3):
        d = np.zeros(3)
        d[a] = e[a]
        g[:, a] = (field.sample(p + d) - field.sample(p - d)) / (2 * e[a])
    return g


def extract(field, min_area=30.0, min_share=0.0, keep_largest=False, relax=5):
    """Marching cubes, tangential relaxation and re-projection onto the zero level."""
    pad = Field(np.pad(field.f, 1, constant_values=4.0), field.origin - field.h, field.h)
    v, faces, _, _ = marching_cubes(pad.f, 0.0, gradient_direction='ascent')
    v = v * pad.h + pad.origin
    faces = faces.astype(np.int64)
    p, q, r = (v[faces[:, i]] for i in range(3))
    area = np.linalg.norm(np.cross(q - p, r - p), axis=1) / 2
    count, label = components(len(v), faces)
    size = np.bincount(label[faces[:, 0]], weights=area, minlength=count)
    keep = size == size.max() if keep_largest else size >= max(min(min_area, size.max()), min_share * size.max())
    v, faces = compact(v, faces[keep[label[faces[:, 0]]]])
    w = neighbour_mean(len(v), faces)
    for _ in range(relax):
        v = v + 0.6 * (w @ v - v)
        for _ in range(2):
            g = gradient_at(pad, v)
            step = pad.sample(v)[:, None] * g / np.maximum((g * g).sum(1, keepdims=True), 0.15)
            v = v - np.clip(step, -0.7 * field.h[0], 0.7 * field.h[0])
    n = gradient_at(pad, v)
    n = n + 0.35 * (w @ n - n)
    n /= np.maximum(np.linalg.norm(n, axis=1, keepdims=True), 1e-6)
    if (np.einsum('ij,ij->i', face_normals(v, faces), n[faces[:, 0]]) > 0).mean() < 0.5:
        faces = faces[:, ::-1]
    return v, faces.astype(np.int32), n


def face_normals(v, faces):
    p, q, r = (v[faces[:, i]] for i in range(3))
    return np.cross(q - p, r - p)


def vertex_normals(v, faces):
    fn = face_normals(v, faces)
    n = np.stack([np.bincount(faces.ravel(), weights=np.repeat(fn[:, a], 3), minlength=len(v)) for a in range(3)], 1)
    return n / np.maximum(np.linalg.norm(n, axis=1, keepdims=True), 1e-9)


def occlusion(field, v, n, scales=(1.5, 4.0, 9.0), weights=(0.3, 0.4, 0.3)):
    """Self occlusion from blurred occupancy: 1 on open or convex surface, lower in folds and clefts."""
    from scipy.special import ndtr

    step = max(1, int(round(0.9 / field.h[0])))
    solid = Field((np.clip(0.5 - field.f / field.h[0], 0, 1))[::step, ::step, ::step], field.origin, field.h * step)
    total = 0
    for s, w in zip(scales, weights):
        pad = int(np.ceil(2.5 * s / solid.h[0]))
        b = Field(
            ndi.gaussian_filter(np.pad(solid.f, pad), s / solid.h, truncate=2.5, mode='constant'),
            solid.origin - pad * solid.h,
            solid.h,
        )
        flat = ndtr(-0.8)
        total = total + w * np.clip((b.sample(v + n * 0.8 * s, cval=0) - flat) / (1 - flat), 0, 1)
    return 1 - np.clip(total * 1.6, 0, 0.85)
