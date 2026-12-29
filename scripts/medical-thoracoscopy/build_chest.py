"""Build the thoracoscopy simulator's anatomy from chest_shapes.py.

  python3 scripts/medical-thoracoscopy/build_chest.py space    fields, lung map, chest.raw.glb, surface.json
  python3 scripts/medical-thoracoscopy/build_chest.py body     body.raw.glb (ribs, spine, sternum, skin)
  python3 scripts/medical-thoracoscopy/build_chest.py textures wall, diaphragm, mediastinum and lung images
  scripts/medical-thoracoscopy/build.sh runs all three, compresses the models and installs the files.

Meshing, occlusion, noise and the GLB writer are shared with scripts/anatomy-models.
"""

import argparse
import gzip
import json
import os
import sys
import time
from concurrent.futures import ProcessPoolExecutor
from pathlib import Path

import numpy as np
from PIL import Image
from scipy import ndimage as ndi
from scipy.spatial import cKDTree

ROOT = Path(__file__).resolve().parents[2]
sys.path[:0] = [str(Path(__file__).parent), str(ROOT / 'scripts/anatomy-models')]

import chest_shapes as C  # noqa: E402
import tissue as T  # noqa: E402
from chest_shapes import smax, smin, smoothstep  # noqa: E402
from fields import Field, redistance  # noqa: E402
from glb import Glb  # noqa: E402
from surface import compact, components, extract, occlusion, smooth  # noqa: E402

WORKERS = min(12, max(2, (os.cpu_count() or 4) - 4))
GRID = 2.5  # mm, spacing of the collision fields
STEP = 0.25  # mm per unit of the int8 fields


# ---------------------------------------------------------------- sampling


def _slab(job):
    name, axes = job
    g = np.stack(np.meshgrid(*axes, indexing='ij'), -1).reshape(-1, 3)
    return globals()[name](g).reshape([len(a) for a in axes]).astype(np.float32)


def grid_of(name, h, lo=C.LO, hi=C.HI):
    axes = [np.arange(lo[a], hi[a] + h / 2, h) for a in range(3)]
    parts = np.array_split(axes[1], WORKERS * 2)
    with ProcessPoolExecutor(WORKERS) as pool:
        out = list(pool.map(_slab, [(name, (axes[0], y, axes[2])) for y in parts]))
    return Field(np.concatenate(out, 1), np.array([a[0] for a in axes]), np.full(3, float(h)))


def f_cavity(p):
    return C.cavity(p)


def f_hemithorax(p):
    return C.hemithorax(p)


# ---------------------------------------------------------------- how the lung falls

LON, LAT = 128, 64


def directions():
    lon = (np.arange(LON) + 0.5) / LON * 2 * np.pi
    lat = (np.arange(LAT) + 0.5) / LAT * np.pi
    la, lo = np.meshgrid(lat, lon, indexing='ij')
    return np.stack([np.sin(la) * np.cos(lo), np.cos(la), np.sin(la) * np.sin(lo)], -1)


def lung_map(space):
    """Full reach, fallen reach and their ratio in every direction from the lung centre."""
    u = directions()
    r = np.arange(2, 230, 0.5)
    full = np.zeros((LAT, LON))
    for i in range(LAT):
        p = C.LUNG_CENTRE + u[i][:, None, :] * r[None, :, None]
        d = space.sample(p.reshape(-1, 3), cval=9.0).reshape(LON, -1)
        full[i] = r[np.argmax(d > -1.2, axis=1)]
    full = ndi.minimum_filter(full, 5, mode=('nearest', 'wrap'))
    full = ndi.gaussian_filter(full, 2.2, mode=('nearest', 'wrap'))
    fallen = smin(full - 0.5, C.collapsed_reach(u.reshape(-1, 3)).reshape(LAT, LON), 12)
    # against the mediastinum the fallen lung draws in to its root
    fallen = np.minimum(fallen, ndi.gaussian_filter(ndi.minimum_filter(fallen, 9, mode=('nearest', 'wrap')), 4, mode=('nearest', 'wrap')) * 1.25)
    fallen = ndi.gaussian_filter(fallen, 1.8, mode=('nearest', 'wrap'))
    for a in (full, fallen):  # one value at each pole
        a[[0, -1]] = a[[0, -1]].mean(1, keepdims=True)
    return full, fallen, np.maximum(full / fallen, 1.0)


def sample_map(m, p):
    """Bilinear lookup of a direction map at points around the lung centre."""
    d = p - C.LUNG_CENTRE
    n = np.maximum(np.linalg.norm(d, axis=1), 1e-6)
    lat = np.arccos(np.clip(d[:, 1] / n, -1, 1)) / np.pi * LAT - 0.5
    lon = (np.arctan2(d[:, 2], d[:, 0]) / (2 * np.pi) % 1.0) * LON - 0.5
    wrapped = np.concatenate([m[:, -2:], m, m[:, :2]], 1)
    return ndi.map_coordinates(wrapped, [np.clip(lat, 0, LAT - 1), lon + 2], order=1, mode='nearest')


def lobe_fields(space, ratio, h=1.0):
    lo, hi = np.array([-122.0, -92.0, -86.0]), np.array([14.0, 104.0, 78.0])
    axes = [np.arange(lo[a], hi[a] + h / 2, h) for a in range(3)]
    q = np.stack(np.meshgrid(*axes, indexing='ij'), -1).reshape(-1, 3)
    k = sample_map(ratio, q)
    p = C.LUNG_CENTRE + (q - C.LUNG_CENTRE) * k[:, None]
    whole = (space.sample(p, cval=9.0) + 1.0) / k
    ob, ho = C.oblique_fissure(p) / k, C.horizontal_fissure(p) / k
    gap, round_ = 0.5, 9.0
    fields = {
        'lower': smax(whole, ob + gap, round_),
        'upper': smax(smax(whole, gap - ob, round_), gap - ho, round_),
        'middle': smax(smax(whole, gap - ob, round_), ho + gap, round_),
    }
    shape = [len(a) for a in axes]
    return {n: smooth(Field(f.reshape(shape).astype(np.float32), lo, np.full(3, h)), 1.3) for n, f in fields.items()}


# ---------------------------------------------------------------- the walls


def space_mesh(space):
    solid = smooth(Field(-space.f, space.origin, space.h), 0.7)
    v, faces, n = extract(solid, min_area=5000)
    count, label = components(len(v), faces)
    top = space.origin + (np.array(space.f.shape) - 1) * space.h
    edge = ((v < space.origin + 0.6) | (v > top - 0.6)).any(1)
    outer = np.bincount(label[edge], minlength=count) > 0
    v, faces, n = compact(v, faces[~outer[label[faces[:, 0]]]], n)
    ao = occlusion(solid, v, n, scales=(2.5, 7.0, 14.0))
    return v, faces, n, ao


TEX = {
    # the box each image covers, in the chart's own units
    'wall': dict(u=(0.03, 1.0), v=(-170, 128), size=(4096, 3328)),
    'diaphragm': dict(u=(-150, 0), v=(-106, 98), size=(1536, 2048)),
    'mediastinum': dict(u=(-106, 98), v=(-170, 128), size=(2048, 3072)),
}


def chart(name, p):
    a, b = {
        'wall': lambda: (C.wall_t(p), p[:, 1]),
        'diaphragm': lambda: (p[:, 0], p[:, 2]),
        'mediastinum': lambda: (p[:, 2], p[:, 1]),
    }[name]()
    (u0, u1), (v0, v1) = TEX[name]['u'], TEX[name]['v']
    return np.stack([(a - u0) / (u1 - u0), (b - v0) / (v1 - v0)], 1).astype(np.float32)


def zone_of(name, p):
    if name == 'diaphragm':
        return np.full(len(p), 'diaphragm', dtype=object)
    if name == 'mediastinum':
        return np.where(p[:, 1] > 82, 'apex', 'mediastinum').astype(object)
    t = C.wall_t(p)
    z = np.where(t < 0.37, 'posterior', np.where(t < 0.66, 'lateral', 'anterior')).astype(object)
    z[p[:, 1] > 76] = 'apex'
    z[C.dome(p) < 26] = 'recess'
    return z


def add(glb, name, v, faces, n, colour, uv=None):
    glb.add(name, v, faces, n, colour, swatch='#cf9d8b', roughness=0.4, uv=uv)


def build_space(out):
    t0 = time.time()
    raw = grid_of('f_cavity', 1.0)
    space = Field(redistance(raw.f, 1.0), raw.origin, raw.h)
    np.savez_compressed(out / 'space.npz', f=space.f, origin=space.origin)
    litres = (space.f < 0).sum() / 1e6
    print(f'space {space.f.shape} {litres:.2f} L  {time.time() - t0:.0f}s', flush=True)

    whole = grid_of('f_hemithorax', 1.0)
    whole = Field(redistance(whole.f, 1.0), whole.origin, whole.h)
    full, fallen, ratio = lung_map(whole)
    lobes = lobe_fields(whole, ratio)
    any_lobe = next(iter(lobes.values()))
    lung = Field(np.minimum.reduce([f.f for f in lobes.values()]), any_lobe.origin, any_lobe.h)
    print(f'fallen lung {(lung.f < 0).sum() / 1e6:.2f} L, ratio {ratio.min():.2f}-{ratio.max():.2f}', flush=True)

    glb = Glb()
    v, faces, n, ao = space_mesh(space)
    walls = np.stack(C.parts_of_space(v), 1)
    kind = np.argmax(walls[faces].mean(1), axis=1)
    v = straighten(v, faces, n, kind)
    samples = []
    rng = np.random.default_rng(7)
    for i, name in enumerate(('wall', 'mediastinum', 'diaphragm')):
        w, f, m, a = compact(v, faces[kind == i], n, ao)
        # red: occlusion; green: how far it moves with a breath; blue: how far with a heartbeat
        breath = {
            'wall': np.zeros(len(w)),
            'diaphragm': smoothstep(3, 38, C.rib_shell(w) * -1) * smoothstep(-2, 24, -w[:, 0] - 22),
            'mediastinum': np.zeros(len(w)),
        }[name]
        beat = smoothstep(9, 0, C.heart(w)) * smoothstep(-86, -58, w[:, 1]) if name == 'mediastinum' else np.zeros(len(w))
        add(glb, name, w, f, m, np.stack([a, breath, beat], 1), chart(name, w))
        area = np.bincount(f.ravel(), weights=np.repeat(np.linalg.norm(np.cross(w[f[:, 1]] - w[f[:, 0]], w[f[:, 2]] - w[f[:, 0]]), axis=1) / 6, 3), minlength=len(w))
        count = int(area.sum() / 52)
        pick = rng.choice(len(w), count * 5, p=area / area.sum(), replace=False)
        chosen = thin(w[pick], 5.6)
        pick = pick[chosen]
        zones = zone_of(name, w[pick])
        uv = chart(name, w[pick])
        s = C.rib_index(w[pick]) if name == 'wall' else np.zeros(len(pick))
        samples += [dict(p=w[j], n=m[j], uv=uv[k], zone=zones[k], part=name, rib=s[k]) for k, j in enumerate(pick)]
        print(f'{name:12s} {len(f):7d} tris, {area.sum() / 100:.0f} cm2, {len(pick)} samples', flush=True)
    for name, field in lobes.items():
        w, f, m = extract(field, keep_largest=True)
        a = occlusion(lung, w, m, scales=(1.5, 4.0, 9.0))
        add(glb, f'lung-{name}', w, f, m, np.stack([a, np.zeros(len(w)), np.zeros(len(w))], 1))
        pick = rng.permutation(len(w))[:9000]
        pick = pick[thin(w[pick], 9.0)]
        samples += [dict(p=w[j], n=m[j], uv=(0, 0), zone=f'lung-{name}', part='lung', rib=0) for j in pick]
        print(f'lung-{name:7s} {len(f):7d} tris, {len(pick)} samples', flush=True)
    glb.save(out / 'chest.raw.glb')
    write_fields(out, space, lung, ratio)
    write_surface(out, space, samples, litres)
    print(f'space done {time.time() - t0:.0f}s')


def straighten(v, faces, n, kind):
    """Slide the vertices shared by two walls onto the line where the walls meet, so the seam is smooth."""
    used = np.zeros((len(v), 3), bool)
    for i in range(3):
        used[faces[kind == i].ravel(), i] = True
    v = v.copy()
    for i, j in ((0, 1), (0, 2), (1, 2)):
        at = np.flatnonzero(used[:, i] & used[:, j] & (used.sum(1) == 2))
        gap = lambda p: (lambda w: w[i] - w[j])(C.parts_of_space(p))  # noqa: B023, E731
        p, m = v[at], n[at]
        for _ in range(3):
            g = np.stack([gap(p + d) - gap(p - d) for d in np.eye(3) * 0.4], 1) / 0.8
            g -= m * (g * m).sum(1, keepdims=True)
            move = -gap(p)[:, None] * g / np.maximum((g * g).sum(1, keepdims=True), 0.08)
            p = p + np.clip(move, -0.8, 0.8)
        v[at] = p
    return v


def thin(p, gap):
    """Indices of a subset no two of which are closer than `gap`."""
    near = cKDTree(p).query_ball_point(p, gap)
    keep = np.ones(len(p), bool)
    for i in range(len(p)):
        if keep[i]:
            for j in near[i]:
                if j > i:
                    keep[j] = False
    return np.flatnonzero(keep)


def write_fields(out, space, lung, ratio):
    """space, then lung, as int8 grids (x fastest), then the lung ratio as float32, gzipped."""
    n = np.floor((C.HI - C.LO) / GRID).astype(int) + 1
    axes = [C.LO[a] + np.arange(n[a]) * GRID for a in range(3)]
    g = np.stack(np.meshgrid(*axes, indexing='ij'), -1).reshape(-1, 3)

    def pack(field, fill):
        d = field.sample(g, cval=fill).reshape(n)
        return np.clip(np.round(d / STEP), -127, 127).astype(np.int8).transpose(2, 1, 0).tobytes()

    far = Field(redistance(np.pad(lung.f, 32, mode='constant', constant_values=30.0), 1.0), lung.origin - 32, lung.h)
    blob = pack(space, 30.0) + pack(far, 31.0) + ratio.astype('<f4').tobytes()
    (out / 'fields.bin').write_bytes(gzip.compress(blob, 9, mtime=0))
    (out / 'fields.json').write_text(json.dumps(dict(origin=C.LO.tolist(), size=n.tolist(), spacing=GRID, step=STEP, lungCentre=C.LUNG_CENTRE.tolist(), map=[LON, LAT])))
    print('fields', n, f"{(out / 'fields.bin').stat().st_size / 1e3:.0f} kB", flush=True)


def structure_map(step=3.0):
    """Which structure lies under each point of the mediastinum, seen from the side: one letter per 3 mm."""
    global DEPTH
    DEPTH = med_depth()
    z, y = np.arange(-104.5, 97, step), np.arange(-168.5, 127, step)
    gy, gz = np.meshgrid(y, z, indexing='ij')
    x = depth_at(gz.ravel(), gy.ravel())
    p = np.stack([x, gy.ravel(), gz.ravel()], 1)
    names = list(C.PARTS)
    best = np.argmin(np.stack([C.PARTS[k](p) + (1.2 if k == 'fat' else 0) for k in names]), axis=0).reshape(gy.shape)
    return dict(z0=float(z[0]), y0=float(y[0]), step=step, names=names, rows=[''.join(chr(97 + i) for i in row) for row in best])


def write_surface(out, space, samples, litres):
    r1 = lambda a: np.round(np.asarray(a, float), 1).tolist()  # noqa: E731
    line = lambda p, k: r1(np.asarray(p)[:: max(1, len(p) // k)])  # noqa: E731
    ports = []
    for space_no in range(4, 9):
        for name, t in (('anterior axillary', 0.63), ('mid-axillary', 0.5), ('posterior axillary', 0.38)):
            h = C.rib_height(np.array([t]))[0]
            y = np.array([(h[space_no - 1] * 0.45 + h[space_no] * 0.55)])
            p = C.on_wall(np.array([t]), y)[0]
            e = 1.5
            g = np.array([(C.rib_shell((p + d)[None]) - C.rib_shell((p - d)[None]))[0] for d in np.eye(3) * e])
            inward = -g / np.linalg.norm(g)
            q = C.on_wall(np.array([t + 0.02]), C.rib_height(np.array([t + 0.02]))[:, space_no - 1] * 0.45 + C.rib_height(np.array([t + 0.02]))[:, space_no] * 0.55)[0]
            along = q - p
            along -= inward * (along @ inward)
            along /= np.linalg.norm(along)
            ports.append(dict(space=space_no, line=name, p=r1(p), inward=np.round(inward, 4).tolist(), along=np.round(along, 4).tolist(), diaphragm=round(float(C.dome(p[None])[0]), 1)))
    # volume of the space below each level of gravity, for the fluid
    f = space.f < 0
    per = f.sum((1, 2)) / 1000.0
    levels = [[round(float(space.origin[0] + i), 1), round(float(per[i:].sum()), 1)] for i in range(0, len(per), 4)]
    lines = {
        'azygos': C._tubes['azygos'].c[:, :3], 'svc': C._tubes['svc'].c[:, :3], 'subclavian': C._tubes['subclavian'].c[:, :3],
        'esophagus': C._tubes['esophagus'].c[:, :3], 'trachea': C._tubes['trachea'].c[:, :3], 'phrenic': C.on_mediastinum(C.PHRENIC),
        'sympathetic': C.sympathetic_line(), 'internal-thoracic': C.internal_thoracic_line(),
    }  # fmt: skip
    data = dict(
        litres=round(float(litres), 2), levels=levels, ports=ports,
        lines={k: line(v, 26) for k, v in lines.items()},
        radii={k: round(float(np.mean(C._tubes[k].c[:, 3])), 1) for k in ('azygos', 'svc', 'subclavian', 'esophagus', 'trachea')},
        ribs=[line(C.rib_line(i), 24) for i in range(1, 13)], bundles=[line(C.bundle_line(i), 24) for i in range(1, 12)],
        charts={k: dict(u=v['u'], v=v['v']) for k, v in TEX.items()},
        cage=dict(y0=-180, step=3, rows=[[round(float(v), 2) for v in row] for row in np.stack(C.cage(np.arange(-180.0, 136, 3)), 1)]),
        rib=dict(post=C._POST.tolist(), drop=C._DROP.tolist(), rise=C._RISE.tolist(), end=C.RIB_END.tolist()), dome=dict(centre=C.DOME, radii=C.DOME_RADII),
        zones=sorted({s['zone'] for s in samples}), parts=['wall', 'mediastinum', 'diaphragm', 'lung'], mediastinum=structure_map(),
    )  # fmt: skip
    data['samples'] = [
        [*r1(s['p']), *np.round(s['n'], 2).tolist(), *np.round(s['uv'], 3).tolist(), data['zones'].index(s['zone']), data['parts'].index(s['part']), round(float(s['rib']), 2)]
        for s in samples
    ]
    text = json.dumps(data, separators=(',', ':'))
    (out / 'surface.json').write_text(text)
    print('surface', len(samples), 'samples', f'{len(text) / 1e3:.0f} kB', flush=True)


# ---------------------------------------------------------------- outside: ribs, spine, sternum, skin


def tube_mesh(line, normal, half_h, half_t, sides=14):
    """Sweep a rounded bar along a line; `normal` points out of the chest."""
    d = np.gradient(line, axis=0)
    d /= np.linalg.norm(d, axis=1, keepdims=True)
    o = normal - (normal * d).sum(1, keepdims=True) * d
    o /= np.linalg.norm(o, axis=1, keepdims=True)
    w = np.cross(d, o)
    a = np.linspace(0, 2 * np.pi, sides, endpoint=False)
    ends = np.clip(np.minimum(np.arange(len(line)), np.arange(len(line))[::-1]) / 3.0, 0, 1)
    taper = np.sqrt(np.clip(1 - (1 - ends) ** 2, 0.02, 1))[:, None]
    ca, sa = np.cos(a), np.sin(a)
    sup = (np.abs(ca) ** 2.6 + np.abs(sa) ** 2.6) ** (-1 / 2.6)
    v = line[:, None] + w[:, None] * (ca * sup * half_h[:, None] * taper)[..., None] + o[:, None] * (sa * sup * half_t[:, None] * taper)[..., None]
    m = len(line)
    i, j = np.meshgrid(np.arange(m - 1), np.arange(sides), indexing='ij')
    q = np.stack([i * sides + j, (i + 1) * sides + j, (i + 1) * sides + (j + 1) % sides, i * sides + (j + 1) % sides], -1).reshape(-1, 4)
    faces = np.concatenate([q[:, [0, 1, 2]], q[:, [0, 2, 3]]])
    v = v.reshape(-1, 3)
    from surface import vertex_normals

    n = vertex_normals(v, faces)
    centre = np.repeat(line, sides, axis=0)
    if ((v - centre) * n).sum() < 0:
        faces, n = faces[:, ::-1], -n
    return v, faces.astype(np.int32), n


def f_spine(p):
    y = p[:, 1]
    q = np.stack([np.abs(p[:, 0]), y, p[:, 2]], 1)
    cy = (np.round((y - 100) / 21.5)) * 21.5 + 100
    z0 = C.spine_z(y)
    body = np.maximum(np.hypot(q[:, 0], (p[:, 2] - z0) * 1.08) - 15.5 - 1.6 * np.cos((y - cy) * 2 * np.pi / 21.5 + np.pi), np.abs(y - cy) - 9.2)
    arch = C.ellipsoid(np.stack([q[:, 0] - 13, y - cy, p[:, 2] - z0 + 22], 1), (0, 0, 0), (17, 6, 7))
    spinous = C.ellipsoid(np.stack([q[:, 0], y - cy + 12, p[:, 2] - z0 + 40], 1), (0, 0, 0), (3.6, 12, 17))
    return np.maximum(smin(smin(body, arch, 5), spinous, 5), np.abs(y + 22) - 146)


def f_sternum(p):
    y, z = p[:, 1], p[:, 2]
    _, zc, b = C.cage(y)
    front = zc + b + 7
    width = np.interp(y, [-92, -80, -66, -50, 0, 24, 30, 44, 58, 64], [2, 7, 10, 19, 16, 13, 17, 27, 30, 18])
    d = np.maximum(np.abs(p[:, 0]) - width, np.abs(z - front) - 4.5)
    return smax(d, np.abs(y + 14) - 78, 4)


def f_skin(p):
    x, y, z = p.T
    a, zc, b = C.cage(np.clip(y, -178, 96))
    pad = 25 + 5 * smoothstep(-60, -170, y)
    top = smoothstep(60, 128, y)
    ax = a + pad + 6 * smoothstep(90, 40, y)
    bz = b + pad * 0.86
    ax = ax * (1 - top) + np.interp(y, [60, 100, 128, 150, 190], [130, 112, 74, 58, 55]) * top
    bz = bz * (1 - top) + np.interp(y, [60, 100, 128, 150, 190], [92, 78, 62, 58, 57]) * top
    r = ((np.abs(x) / ax) ** 2.4 + (np.abs(z - zc) / bz) ** 2.4) ** (1 / 2.4)
    d = (r - 1) * np.minimum(ax, bz) * 0.9
    m = np.stack([np.abs(x), y, z], 1)
    d = smin(d, C.ellipsoid(m, (134, 88, -22), (46, 44, 42)), 26)
    d = smin(d, C.ellipsoid(m, (68, 30, 92), (50, 34, 17)), 26)
    return smax(d, np.abs(y + 22) - 190, 14)


BODY_BOX = {
    'spine': ([-34, -176, -124], [34, 132, -30], 1.2),
    'sternum': ([-36, -96, 40], [36, 70, 104], 1.0),
    'skin': ([-196, -216, -150], [196, 172, 140], 2.6),
}


def build_body(out):
    glb = Glb()
    for side in (1, -1):
        for i in range(1, 13):
            line = C.rib_line(i, 110)
            t = np.linspace(0.07, C.RIB_END[i - 1], 110)
            a, zc, b = C.cage(line[:, 1])
            o = np.stack([line[:, 0] / a**2 * 100, np.zeros(len(t)), (line[:, 2] - zc) / b**2 * 100], 1)
            o /= np.linalg.norm(o, axis=1, keepdims=True)
            line = line + o * 6.4
            cart = smoothstep(C.CARTILAGE[i - 1] - 0.015, C.CARTILAGE[i - 1] + 0.015, t)
            half_h = np.full(110, 6.4 if i > 1 else 7.4) * (1 - 0.08 * cart)
            v, f, n = tube_mesh(line * [side, 1, 1], o * [side, 1, 1], half_h, np.full(110, 3.5) + 0.7 * cart)
            w = np.repeat(cart, 14)[:, None]
            c = T.mix('#dccba6', '#efe6cd', smoothstep(-0.8, 0.8, T.noise(v, 9, 401, 2)))
            c = c * (1 - w) + T.mix('#c9d2cc', '#e4e8df', smoothstep(-0.7, 0.7, T.noise(v, 7, 403))) * w
            add(glb, f"rib-{'right' if side == 1 else 'left'}-{i}", v, f, n, c)
    for name, (lo, hi, h) in BODY_BOX.items():
        field = smooth(grid_of(f'f_{name}', h, np.array(lo, float), np.array(hi, float)), h * 0.9)
        v, f, n = extract(field, min_area=60)
        a = occlusion(field, v, n)
        if name == 'skin':
            c = T.mix('#c98f74', '#dba98d', smoothstep(-0.8, 0.9, T.noise(v, 30, 407, 2)))
        else:
            c = T.mix('#d9c8a4', '#ebe1c7', smoothstep(-0.8, 0.8, T.noise(v, 8, 405, 3)))
        add(glb, name, v, f, n, c * (0.35 + 0.65 * a[:, None]))
        print(name, len(f), flush=True)
    glb.save(out / 'body.raw.glb')


# ---------------------------------------------------------------- vessels, grown as trees on a chart

WIDTHS = np.array([0.10, 0.16, 0.26, 0.42, 0.68, 1.05])  # mm


def grow(seeds, heading, radius, box, rng, wander=0.055, branch=0.024, shrink=0.012, floor=0.07, steps=420, ds=0.28, pull=0.02):
    """Random branching paths. Returns points and radii; everything is in chart millimetres."""
    p, a, r = np.array(seeds, float), np.array(heading, float), np.array(radius, float)
    home = a.copy()
    bend = np.zeros(len(p))
    pts, rad = [], []
    for _ in range(steps):
        bend = 0.86 * bend + wander * rng.standard_normal(len(p)) * 0.5
        a = a + bend + pull * np.sin(home - a)
        p = p + ds * np.stack([np.cos(a), np.sin(a)], 1)
        r = r * (1 - shrink * rng.random(len(r)) * 1.6)
        pts.append(p.copy())
        rad.append(r.copy())
        split = rng.random(len(r)) < branch
        if split.any():
            turn = rng.choice([-1, 1], split.sum()) * rng.uniform(0.4, 1.15, split.sum())
            child = r[split] * rng.uniform(0.5, 0.82, split.sum())
            p, a, r = np.concatenate([p, p[split]]), np.concatenate([a, a[split] + turn]), np.concatenate([r, child])
            home = np.concatenate([home, home[split] + turn])
            bend = np.concatenate([bend, np.zeros(split.sum())])
        keep = (r > floor) & (p[:, 0] > box[0]) & (p[:, 0] < box[1]) & (p[:, 1] > box[2]) & (p[:, 1] < box[3])
        p, a, r, home, bend = p[keep], a[keep], r[keep], home[keep], bend[keep]
        if not len(p):
            break
    return np.concatenate(pts), np.concatenate(rad)


def raster(points, radii, box, size):
    """Coverage 0-1 of a set of path points, antialiased: each width class is splatted, then blurred."""
    w, h = size
    mm = np.array([(box[1] - box[0]) / w, (box[3] - box[2]) / h])
    out = np.zeros((h, w), np.float32)
    if not len(points):
        return out
    q = (points - [box[0], box[2]]) / mm - 0.5
    kind = np.argmin(np.abs(np.log(radii[:, None] / WIDTHS[None])), axis=1)
    for k, width in enumerate(WIDTHS):
        s = q[kind == k]
        if not len(s):
            continue
        i = np.floor(s).astype(int)
        f = s - i
        faint = np.minimum(1, radii[kind == k] / WIDTHS[0]) ** 2
        acc = np.zeros(w * h, np.float32)
        for dx in (0, 1):
            for dy in (0, 1):
                x, y = i[:, 0] + dx, i[:, 1] + dy
                ok = (x >= 0) & (x < w) & (y >= 0) & (y < h)
                weight = np.abs(1 - dx - f[:, 0]) * np.abs(1 - dy - f[:, 1]) * faint
                acc += np.bincount((y * w + x)[ok], weights=weight[ok], minlength=w * h).astype(np.float32)
        sigma = np.maximum(width / mm[::-1] * 0.62, 0.5)
        line = ndi.gaussian_filter(acc.reshape(h, w), sigma)
        # density of a straight path of this width at its centre
        centre = (mm.mean() / 0.28) / (np.sqrt(2 * np.pi) * sigma.mean())
        fade = (0.42, 0.62, 0.82, 0.95, 1, 1)[k]  # the finest vessels lie under more pleura
        out = np.maximum(out, fade * (1 - np.exp(-1.9 * line / centre)))
    return out


def polyline(p, r):
    """Resample a 2D chart line at the splat spacing."""
    p = np.asarray(p, float)
    s = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(p, axis=0), axis=1))])
    t = np.arange(0, s[-1], 0.28)
    return np.stack([np.interp(t, s, p[:, a]) for a in range(2)], 1), np.interp(t, s, np.broadcast_to(r, len(p)))


ARC = 372.0  # mm of chest wall per unit of t, at mid level


def wavy(p, amp, scale, rng):
    n = len(p)
    k = ndi.gaussian_filter1d(rng.standard_normal((n, 2)), scale, axis=0, mode='nearest')
    return p + amp * k / k.std(0)


def lines_of(name, rng):
    """Vessel and nerve layers of a chart: arteries, veins, nerves, each points + radii in chart mm."""
    art, vei, ner = [], [], []
    if name == 'wall':
        to = lambda p: np.stack([C.wall_t(p) * ARC, p[:, 1]], 1)  # noqa: E731
        seeds, heads = [], []
        for i in range(1, 12):
            b = to(C.bundle_line(i, 240))
            deep = smoothstep(0.32, 0.17, b[:, 0] / ARC)
            keep = deep > 0.02
            for dy, r, group in ((1.9, 1.0, vei), (0.0, 0.72, art), (-1.8, 0.55, ner)):
                group.append(polyline(wavy(b + [0, dy], 0.25, 12, rng)[keep], (r * deep)[keep]))
            at = b[rng.random(240) < 0.26]
            seeds.append(at + rng.normal(0, 1.2, at.shape))
            heads.append(np.where(rng.random(len(at)) < 0.5, 1, -1) * np.pi / 2 + rng.normal(0, 0.4, len(at)))
        box = (0.03 * ARC, ARC, -170, 128)
        s, a = np.concatenate(seeds), np.concatenate(heads)
        r = rng.lognormal(np.log(0.26), 0.42, len(s))
        half = rng.random(len(s)) < 0.72
        art.append(grow(s[half], a[half], r[half], box, rng, pull=0.05))
        vei.append(grow(s[~half], a[~half], r[~half] * 1.35, box, rng, pull=0.05))
        n = 800
        s = np.stack([rng.uniform(box[0], box[1], n), rng.uniform(box[2], box[3], n)], 1)
        art.append(grow(s, rng.uniform(0, 2 * np.pi, n), rng.uniform(0.09, 0.17, n), box, rng, wander=0.10, steps=150, shrink=0.008))
        it = to(C.internal_thoracic_line())
        for dx, rr, group in ((0, 1.0, art), (3.2, 0.95, vei), (-3.0, 0.7, vei)):
            group.append(polyline(wavy(it + [dx, 0], 0.5, 9, rng), rr))
        sy = to(C.sympathetic_line())
        knots = C.rib_height(np.full(len(sy), C.SYMPATHETIC_T))
        bulge = np.exp(-((np.abs(sy[:, 1:2] - knots).min(1) / 3.0) ** 2))
        ner.append(polyline(wavy(sy, 0.5, 14, rng), 0.62 + 0.7 * bulge))
        return art, vei, ner, box
    if name == 'diaphragm':
        box = (-150, 0, -106, 98)
        centre = np.array([-46.0, 12.0])
        for k in range(9):
            a0 = np.pi + (k - 4) * 0.62 + rng.normal(0, 0.1)
            s = centre + 3 * np.array([[np.cos(a0), np.sin(a0)]])
            art.append(grow(s, [a0], [0.62], box, rng, branch=0.05, shrink=0.006, pull=0.05))
            vei.append(grow(s + 1.4, [a0 + 0.05], [0.85], box, rng, branch=0.05, shrink=0.006, pull=0.05))
        n = 260
        th = rng.uniform(0, 2 * np.pi, n)
        rim = np.array([C.DOME[0], C.DOME[2]]) + np.stack([74 * np.cos(th), 90 * np.sin(th)], 1)
        art.append(grow(rim, th + np.pi, rng.uniform(0.14, 0.3, n), box, rng, pull=0.05))
        n = 380
        s = np.stack([rng.uniform(box[0], box[1], n), rng.uniform(box[2], box[3], n)], 1)
        art.append(grow(s, rng.uniform(0, 2 * np.pi, n), rng.uniform(0.09, 0.15, n), box, rng, wander=0.10, steps=140, shrink=0.008))
        return art, vei, ner, box
    box = (-106, 98, -170, 128)
    ph = C.on_mediastinum(C.PHRENIC)[:, [2, 1]]
    ner.append(polyline(ph, 0.75))
    art.append(polyline(wavy(ph + [2.3, 0], 0.35, 6, rng), 0.42))
    vei.append(polyline(wavy(ph + [-2.4, 0], 0.4, 6, rng), 0.62))
    pick = ph[rng.random(len(ph)) < 0.8]
    side = rng.choice([0, np.pi], len(pick))
    art.append(grow(pick, side + rng.normal(0, 0.4, len(pick)), rng.uniform(0.16, 0.34, len(pick)), box, rng, branch=0.04))
    ner.append(polyline([(-14, 104), (-19, 60), (-25, 30), (-29, 0), (-31, -40), (-30, -90), (-26, -128)], 0.5))
    for i in range(1, 12):
        y = C.rib_height(np.array([0.07]))[0, i - 1] - 9
        up = 5 + 4 * rng.random()
        z = np.linspace(-92, -39, 40)
        yy = y + up * smoothstep(-86, -40, z)
        if y > 26:  # the upper spaces drain up to the arch
            yy = y + (24 - y) * 0.35 * smoothstep(-80, -40, z)
        vei.append(polyline(wavy(np.stack([z, yy], 1), 0.35, 5, rng), 0.95))
        art.append(polyline(wavy(np.stack([z, yy - 3.4], 1), 0.3, 5, rng), 0.62))
    n = 800
    s = np.stack([rng.uniform(box[0], box[1], n), rng.uniform(box[2], box[3], n)], 1)
    art.append(grow(s, rng.uniform(0, 2 * np.pi, n), rng.uniform(0.09, 0.26, n), box, rng, wander=0.08, steps=190))
    vei.append(grow(s[:220], rng.uniform(0, 2 * np.pi, 220), rng.uniform(0.16, 0.34, 220), box, rng, wander=0.07, steps=190))
    return art, vei, ner, box


# ---------------------------------------------------------------- painters: colour (linear) and height (mm)


def lobules(p, size, seed):
    _, border = T.cells(p, size, seed)
    return border / size


def fat(p, seed=501):
    b = lobules(p + 1.1 * np.stack([T.noise(p, 5, seed + k) for k in range(3)], 1), 4.6, seed)
    c = T.mix('#dba84f', '#efcf86', smoothstep(-0.7, 0.8, T.noise(p, 7, seed + 5, 2)))
    c = T.mix(c, '#b9743f', smoothstep(0.17, 0.0, b) * 0.5)
    return c, 0.55 * smoothstep(0, 0.32, b)


def paint_wall(u, y, layers):
    t = u / ARC
    p = C.on_wall(t, y)
    art, vei, ner = layers
    rib = C.rib_mask(p, 0.10)
    s = C.rib_index(p)
    f = s - np.floor(s)
    # fibres of the intercostal muscles run obliquely between the ribs
    q = np.stack([(u * 0.72 + y * 0.69) / 1.15, (-u * 0.69 + y * 0.72) / 19, t * 0 + 3], 1)
    fibre = T.noise(q, 1.0, 511, 2)
    c = T.mix('#a5453b', '#c4705f', smoothstep(-0.7, 0.9, fibre))
    c = T.mix(c, '#d9a18d', smoothstep(0.2, 1.1, T.noise(q, (2.6, 1, 1), 513)) * 0.4)
    veil = 0.40 + 0.16 * T.noise(p, 16, 515, 2) + 0.12 * smoothstep(0.75, 0.95, t)
    c = T.mix(c, '#e6bfa8', np.clip(veil, 0.15, 0.75))
    end = C.CARTILAGE[np.clip(np.round(s), 1, 12).astype(int) - 1]
    bone = T.mix('#e2c394', '#f0dcb8', smoothstep(-0.8, 0.8, T.noise(p, 10, 517, 3)))
    bone = T.mix(bone, '#efe9dc', smoothstep(end - 0.02, end + 0.02, t) * 0.8)
    bone = T.mix(bone, '#dba08a', smoothstep(0.1, 1.2, T.noise(p, 6, 519, 2)) * 0.35)
    c = T.mix(c, bone, rib * 0.80)
    # fat: under the ribs, in the gutter beside the spine and behind the sternum
    where = 1.0 * smoothstep(0.24, 0.12, t) + 0.8 * smoothstep(0.80, 0.93, t) + 0.55 * np.exp(-(((f - 0.42) / 0.10) ** 2)) * smoothstep(0.62, 0.3, t)
    where = where + 0.4 * smoothstep(20, 5, C.dome(p)) - 0.3
    amount = smoothstep(0.05, 0.75, where + 0.65 * T.noise(p, 11, 521, 3)) * (1 - 0.55 * rib)
    yellow, lift = fat(p)
    c = c * (1 - 0.82 * amount[:, None]) + yellow * 0.82 * amount[:, None]
    h = 0.05 * fibre * (1 - rib) + lift * amount + 0.10 * T.noise(p, 2.2, 523, 2)
    return vesseled(c, h, art, vei, ner)


def vesseled(c, h, art, vei, ner):
    c = T.mix(c, '#5a3550', vei * 0.72)
    c = T.mix(c, '#8d1c1a', art * 0.80)
    c = T.mix(c, '#ecd9ae', ner * 0.66)
    return c, h + 0.16 * vei + 0.12 * art + 0.32 * ner


def paint_diaphragm(x, z, layers):
    cx, cz = (x - C.DOME[0]) / C.DOME_RADII[0], (z - C.DOME[2]) / C.DOME_RADII[2]
    r = np.hypot(cx, cz)
    y = C.DOME[1] + C.DOME_RADII[1] * np.sqrt(np.clip(1 - r**2, 0, 1))
    p = np.stack([x, y, z], 1)
    a = np.arctan2(cz, cx)
    ring = np.stack([np.cos(a) * 21, np.sin(a) * 21, r * 3.4], 1)
    fibre = T.noise(ring, 0.46, 531, 2)
    bundle = T.noise(ring, 1.6, 533, 2)
    tendon = smoothstep(0.55, 0.40, r + 0.07 * np.cos(3 * a + 0.6) + 0.035 * fibre + 0.03 * T.noise(p, 12, 535, 2))
    c = T.mix('#93382f', '#bd5f4e', smoothstep(-0.8, 0.9, fibre))
    c = T.mix(c, '#6f2621', smoothstep(0.2, 1.1, bundle) * 0.45)
    c = T.mix(c, '#d9a08d', 0.24 + 0.1 * T.noise(p, 14, 537, 2))
    white = T.mix('#c4937c', '#dfbfa6', smoothstep(-0.7, 0.8, T.noise(ring, (0.7, 0.7, 2.2), 539, 2)))
    c = c * (1 - 0.86 * tendon[:, None]) + white * 0.86 * tendon[:, None]
    amount = smoothstep(0.25, 0.85, smoothstep(-34, -14, x) * 0.9 + 0.55 * smoothstep(0.9, 1.0, r) + 0.45 * T.noise(p, 10, 541, 3) - 0.1)
    yellow, lift = fat(p, 543)
    c = c * (1 - 0.85 * amount[:, None]) + yellow * 0.85 * amount[:, None]
    h = 0.16 * fibre * (1 - tendon) + 0.05 * fibre * tendon + lift * amount + 0.07 * T.noise(p, 2.4, 545, 2)
    return vesseled(c, h, *layers)


def med_depth(size=(204, 298)):
    """x of the mediastinal surface seen from the side, on a 1 mm chart."""
    z = np.linspace(-106, 98, size[0])
    y = np.linspace(-170, 128, size[1])
    x = np.arange(-96, 2, 1.0)
    gx, gy, gz = np.meshgrid(x, y, z, indexing='ij')
    d = C.mediastinum(np.stack([gx.ravel(), gy.ravel(), gz.ravel()], 1)).reshape(gx.shape)
    i = np.argmax(d < 0, axis=0)
    return ndi.gaussian_filter(np.where((d < 0).any(0), x[i], 0.0), 0.8)


DEPTH = None


def depth_at(z, y):
    return ndi.map_coordinates(DEPTH, [(y + 170) / 298 * 297, (z + 106) / 204 * 203], order=1, mode='nearest')


def paint_mediastinum(z, y, layers):
    p = np.stack([depth_at(z, y), y, z], 1)
    parts = {k: f(p) for k, f in C.PARTS.items()}
    n5 = lambda s, k, o=2: T.noise(p, s, k, o)  # noqa: E731
    yellow, lift = fat(p, 551)
    along = T.noise(p, (0.9, 16, 0.9), 553, 2)
    peri = T.mix('#b77768', '#d6a28f', smoothstep(-0.7, 0.8, n5(13, 555, 3)))
    peri = T.mix(peri, '#e9d2bf', smoothstep(0.1, 1.0, n5((3, 9, 3), 557)) * 0.35)
    disc = 0.5 - 0.5 * np.cos((y - 100) * 2 * np.pi / 21.5)
    bone = T.mix('#e3c79b', '#f0e6d3', disc)
    rings = smoothstep(-0.2, 0.7, np.cos(y * 2 * np.pi / 5.6))
    look = {
        'fat': yellow, 'pad': yellow, 'heart': peri, 'spine': bone,
        'svc': T.mix('#5d6590', '#8088ab', smoothstep(-0.7, 0.9, n5(9, 559))),
        'ivc': T.mix('#5d6590', '#777fa4', smoothstep(-0.7, 0.9, n5(9, 561))),
        'azygos': T.mix('#4b5583', '#6f7aa2', smoothstep(-0.7, 0.9, n5(7, 563))),
        'esophagus': T.mix('#9d4f45', '#c27a6a', smoothstep(-0.7, 0.9, along)),
        'trachea': T.mix('#cf9d8b', '#ece2d2', rings * 0.8),
        'subclavian': T.mix('#b8564b', '#d5897a', smoothstep(-0.7, 0.9, n5(8, 565))),
        'hilum': T.mix('#a8574f', '#c98478', smoothstep(-0.7, 0.9, n5(6, 567, 2))),
    }  # fmt: skip
    sharp = dict(azygos=0.7, svc=0.9, subclavian=0.8, esophagus=1.1, heart=1.6)
    weight = {k: np.exp(-np.clip(parts[k], -1.5, 40) / sharp.get(k, 1.3)) * (0.55 if k == 'fat' else 1) for k in parts}
    total = sum(weight.values())
    c = sum(look[k] * (weight[k] / total)[:, None] for k in parts)
    share = lambda *k: sum(weight[i] for i in k) / total  # noqa: E731
    spread = smoothstep(0.35, 1.0, n5(12, 569, 3) + 0.35) * (1 - share('svc', 'azygos', 'subclavian')) * 0.62
    c = c * (1 - spread[:, None]) + yellow * spread[:, None]
    c = T.mix(c, '#d99f88', 0.34 * share('fat') + 0.12 + 0.10 * n5(18, 571))
    h = lift * np.clip(share('fat', 'pad') + spread, 0, 1) + 0.08 * along * share('esophagus') + 0.25 * rings * share('trachea') + 0.08 * n5(2.2, 573)
    return vesseled(c, h, *layers)


PAINT = dict(wall=paint_wall, diaphragm=paint_diaphragm, mediastinum=paint_mediastinum)


def _start(depth):
    global DEPTH
    DEPTH = depth


def _rows(job):
    name, u, v, layers = job
    gv, gu = np.meshgrid(v, u, indexing='ij')
    c, h = PAINT[name](gu.ravel(), gv.ravel(), [a.ravel() for a in layers])
    return c.reshape(*gu.shape, 3).astype(np.float32), h.reshape(gu.shape).astype(np.float32)


def srgb(c):
    c = np.clip(c, 0, 1)
    return np.where(c <= 0.0031308, c * 12.92, 1.055 * np.clip(c, 1e-6, 1) ** (1 / 2.4) - 0.055)


def save(a, path, quality):
    Image.fromarray((np.clip(a, 0, 1) * 255 + 0.5).astype(np.uint8)).save(path, quality=quality, method=5)
    print(path.name, f'{path.stat().st_size / 1e6:.2f} MB', flush=True)


def normal_map(h, mm, wrap=False):
    mode = 'wrap' if wrap else 'nearest'
    gy = ndi.gaussian_filter(h, 0.8, order=(1, 0), mode=mode) / mm[1]
    gx = ndi.gaussian_filter(h, 0.8, order=(0, 1), mode=mode) / mm[0]
    n = np.stack([-gx, -gy, np.ones_like(h)], -1)
    return n / np.linalg.norm(n, axis=2, keepdims=True) * 0.5 + 0.5


def texture(name, out, scale):
    t0 = time.time()
    rng = np.random.default_rng(dict(wall=11, diaphragm=12, mediastinum=13)[name])
    size = tuple(int(s * scale) for s in TEX[name]['size'])
    *groups, box = lines_of(name, rng)
    layers = [raster(np.concatenate([g[0] for g in grp]) if grp else np.zeros((0, 2)), np.concatenate([g[1] for g in grp]) if grp else np.zeros(0), box, size) for grp in groups]
    w, h = size
    u = box[0] + (np.arange(w) + 0.5) / w * (box[1] - box[0])
    v = box[2] + (np.arange(h) + 0.5) / h * (box[3] - box[2])
    parts = np.array_split(np.arange(h), WORKERS * 3)
    depth = med_depth() if name == 'mediastinum' else None
    with ProcessPoolExecutor(WORKERS, initializer=_start, initargs=(depth,)) as pool:
        done = list(pool.map(_rows, [(name, u, v[i], [a[i] for a in layers]) for i in parts]))
    colour = np.concatenate([d[0] for d in done])
    height = np.concatenate([d[1] for d in done])
    # images are stored top row first; v runs upward
    save(srgb(colour)[::-1], out / f'{name}.webp', 84)
    mm = ((box[1] - box[0]) / w * 2, (box[3] - box[2]) / h * 2)
    half = ndi.zoom(height, 0.5, order=1)
    save(normal_map(half, mm)[::-1], out / f'{name}-normal.webp', 88)
    print(name, f'{time.time() - t0:.0f}s', flush=True)


def lung_tiles(out, size=1024):
    """Tiling lung surface, 60 mm square: red lobular septa, green fine lobules, blue pigment."""
    big = T.tile_cells(size, 26, 603)
    mid = T.tile_cells(size, 150, 605)
    fine = T.tile_cells(size, 2600, 607)
    patch = T.tile_noise(size, 2, 9, 609)
    speck = T.tile_noise(size, 40, 160, 611)
    septa = np.maximum(smoothstep(0.13, 0.0, big), 0.62 * smoothstep(0.16, 0.0, mid))
    pigment = np.clip(septa * smoothstep(-0.5, 1.3, patch) + 0.8 * smoothstep(1.3, 2.4, speck) * smoothstep(-0.2, 1.4, patch), 0, 1)
    save(np.stack([septa, smoothstep(0.0, 0.35, fine), pigment], -1), out / 'lung.webp', 86)
    h = 0.5 * np.clip(big, 0, 0.35) / 0.35 + 0.32 * np.clip(mid, 0, 0.35) / 0.35 + 0.13 * np.clip(fine, 0, 0.4) / 0.4
    save(normal_map(h, (60 / size, 60 / size), wrap=True), out / 'lung-normal.webp', 88)


if __name__ == '__main__':
    ap = argparse.ArgumentParser()
    ap.add_argument('what', choices=['space', 'body', 'textures'])
    ap.add_argument('--out', default='/tmp/mt-chest')
    ap.add_argument('--scale', type=float, default=1.0, help='texture size, for a quick look')
    ap.add_argument('--only', default='')
    args = ap.parse_args()
    out = Path(args.out)
    out.mkdir(parents=True, exist_ok=True)
    if args.what == 'space':
        build_space(out)
    elif args.what == 'body':
        build_body(out)
    else:
        for name in filter(None, (args.only or 'wall,diaphragm,mediastinum,lung').split(',')):
            lung_tiles(out) if name == 'lung' else texture(name, out, args.scale)
