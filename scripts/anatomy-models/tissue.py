"""Vertex colour, micro-relief and tiling detail textures for each tissue."""

import io

import numpy as np
from PIL import Image
from scipy import ndimage as ndi
from scipy.spatial import cKDTree

from airway import cartilage, smoothstep
from surface import vertex_normals

LATTICE = {}


def lattice(seed):
    if seed not in LATTICE:
        g = np.random.default_rng(seed).standard_normal((48, 48, 48)).astype(np.float32)
        LATTICE[seed] = ndi.spline_filter(g, order=3, mode='grid-wrap')
    return LATTICE[seed]


def noise(p, scale, seed=1, octaves=1):
    """Smooth zero-mean noise, about -1..1, with features of `scale` mm (scalar or per axis)."""
    out, amp, total = 0, 1.0, 0
    q = p / np.asarray(scale, float)
    for o in range(octaves):
        out = out + amp * ndi.map_coordinates(lattice(seed + o), (q * 2**o).T, order=3, mode='grid-wrap', prefilter=False)
        total += amp**2
        amp *= 0.55
    return np.clip(out / np.sqrt(total) * 0.75, -1.6, 1.6)


def cells(p, size, seed=5, jitter=0.85):
    """Distance to the nearest cell centre and to the nearest cell border (mm) for a 3D cell pattern."""
    lo, hi = p.min(0) - 2 * size, p.max(0) + 2 * size
    grid = np.stack(np.meshgrid(*[np.arange(lo[a], hi[a], size) for a in range(3)], indexing='ij'), -1).reshape(-1, 3)
    c = grid + (np.random.default_rng(seed).random(grid.shape) - 0.5) * size * jitter
    d, i = cKDTree(c).query(p, k=2, workers=2)
    border = (d[:, 1] ** 2 - d[:, 0] ** 2) / np.maximum(2 * np.linalg.norm(c[i[:, 1]] - c[i[:, 0]], axis=1), 1e-6)
    return d[:, 0], border


def rgb(h):
    c = np.array([int(h[i : i + 2], 16) for i in (1, 3, 5)]) / 255
    return np.where(c <= 0.04045, c / 12.92, ((c + 0.055) / 1.055) ** 2.4)


def mix(a, b, t):
    a, b = (rgb(x) if isinstance(x, str) else x for x in (a, b))
    t = np.asarray(t)[:, None]
    return a * (1 - t) + b * t


def displace(v, faces, n, d):
    v = v + n * d[:, None]
    m = vertex_normals(v, faces)
    m = np.where(np.einsum('ij,ij->i', m, n)[:, None] < 0, -m, m)
    return v, m


# ---------------------------------------------------------------- tissues: each returns v, n, colour


def vessel(ctx, base, pale, deep):
    v, n = ctx['v'], ctx['n']
    c = mix(base, deep, smoothstep(-0.5, 1.2, noise(v, 17, 11, 2)) * 0.5)
    c = mix(c, pale, smoothstep(-0.1, 1.3, noise(v, 9, 23, 3)) * 0.26)
    fibres = smoothstep(0.45, 1.0, 1 - np.abs(noise(v, 4.5, 17, 2)) * 2.4)
    c = mix(c, pale, fibres * 0.07)
    v, n = displace(v, ctx['faces'], n, 0.04 * noise(v, 3.5, 29, 2))
    return v, n, c


def heart(ctx, base='#8a3a33', deep='#5f2321', fat='#d8b883', streak='#b4604f'):
    v, n = ctx['v'], ctx['n']
    c = mix(base, deep, smoothstep(-0.4, 1.0, noise(v, 14, 31, 3)) * 0.7)
    grain = noise(v, (5, 1.6, 5), 37, 2)
    c = mix(c, streak, smoothstep(0.1, 1.0, grain) * 0.3)
    d = 0.1 * grain
    if ctx.get('fat') is not None:
        lobules, border = cells(v, 3.4, 41)
        w = np.clip(ctx['fat'] + 0.18 * noise(v, 5, 43, 2) * (ctx['fat'] > 0.02), 0, 1)
        w = smoothstep(0.1, 0.85, w)
        yellow = mix(fat, '#b98459', smoothstep(0.9, 0.0, border) * 0.4 + 0.25 * np.clip(noise(v, 9, 47), 0, 1))
        c = c * (1 - w[:, None]) + yellow * w[:, None]
        d = d + w * (0.9 + 0.3 * smoothstep(0, 1.2, border))
    v, n = displace(v, ctx['faces'], n, d)
    return v, n, c


def lung(ctx):
    v, n = ctx['v'], ctx['n']
    _, big = cells(v + 1.5 * np.stack([noise(v, 7, 51 + a) for a in range(3)], 1), 15.0, 53)
    _, small = cells(v, 5.2, 57)
    patch = smoothstep(-0.6, 0.9, noise(v, 34, 59, 2))
    c = mix('#d3a09a', '#b67f7c', smoothstep(-0.7, 0.9, noise(v, 26, 61, 3)))
    c = mix(c, '#e3bdb4', smoothstep(0.2, 1.2, noise(v, 8, 67, 2)) * 0.5)
    c = mix(c, '#4d474f', smoothstep(1.25, 0.15, big) * (0.22 + 0.5 * patch))
    c = mix(c, '#6d5d63', smoothstep(0.75, 0.05, small) * (0.1 + 0.22 * patch))
    c = mix(c, '#453f47', smoothstep(0.75, 1.3, noise(v, 3.4, 71, 2)) * 0.4 * patch)
    v, n = displace(v, ctx['faces'], n, 0.42 * smoothstep(0, 3.2, big) + 0.12 * smoothstep(0, 1.4, small) - 0.4)
    return v, n, c


def airway(ctx):
    v, n = ctx['v'], ctx['n']
    loc = ctx['line'].locate(v)
    outer = np.einsum('ij,ij->i', loc['radial'], n) > 0
    ring, membrane, strength = cartilage(loc, noise(v, 7, 73, 2), noise(v, 4.5, 79, 2))
    skin = mix('#c98d7f', '#d8a696', smoothstep(-0.8, 0.8, noise(v, 6, 83, 2)))
    c = mix(skin, '#efe6d6', ring * strength * 0.95)
    c = mix(c, mix('#b5675c', '#cb8677', smoothstep(-0.6, 0.6, noise(v, (4, 0.9, 4), 89, 2))), membrane * 0.9)
    inner = mix(mix('#c9685f', '#d98a7d', smoothstep(-0.7, 0.7, noise(v, 5, 97, 2))), '#ecc3b4', ring * strength * 0.55)
    c = np.where(outer[:, None], c, inner)
    amp = np.interp(loc['radius'], [1.5, 3.5, 6, 9], [0.1, 0.25, 0.5, 0.62])
    lift = np.where(outer, 1.0, 0.45) * amp * (ring - 0.45) * (1 - membrane)
    v, n = displace(v, ctx['faces'], n, lift + 0.05 * membrane * noise(v, (4, 0.9, 4), 89, 2))
    return v, n, c


def esophagus(ctx):
    v, n = ctx['v'], ctx['n']
    strand = noise(v, (1.3, 22, 1.3), 101, 2)
    c = mix('#a8635a', '#bf8277', smoothstep(-0.8, 1.0, strand))
    c = mix(c, '#7c3a36', smoothstep(0.2, 1.2, noise(v, 12, 103, 2)) * 0.4)
    v, n = displace(v, ctx['faces'], n, 0.1 * strand)
    return v, n, c


def thyroid(ctx):
    v, n = ctx['v'], ctx['n']
    _, border = cells(v, 4.6, 107)
    c = mix('#8a332c', '#a94d3f', smoothstep(-0.7, 0.8, noise(v, 5, 109, 2)))
    c = mix(c, '#b9705f', smoothstep(0.8, 0.0, border) * 0.3)
    v, n = displace(v, ctx['faces'], n, 0.22 * smoothstep(0, 1.8, border) - 0.12)
    return v, n, c


def node(ctx, strands=0.28):
    v, n = ctx['v'], ctx['n']
    c = mix('#7f9354', '#a2b174', smoothstep(-0.8, 0.8, noise(v, 5, 113, 2)))
    c = mix(c, '#4b5a33', smoothstep(0.35, 1.1, noise(v, 2.6, 127, 2)) * 0.5)
    c = mix(c, '#d6d3a2', smoothstep(0.3, 0.95, 1 - np.abs(noise(v, 3.0, 131, 2)) * 2) * strands)
    v, n = displace(v, ctx['faces'], n, 0.12 * noise(v, 3.2, 137, 2))
    return v, n, c


def fistula(ctx):
    v, n = ctx['v'], ctx['n']
    c = mix('#d11f45', '#8e1230', smoothstep(-0.6, 0.8, noise(v, 2.2, 139, 2)))
    return v, n, c


def stent(ctx):
    v = ctx['v']
    return v, ctx['n'], mix('#e6cf8a', '#f1e2b4', smoothstep(-0.8, 0.8, noise(v, 9, 149, 1)))


def flat(ctx):
    return ctx['v'], ctx['n'], np.tile(rgb(ctx.get('colour', '#f4f1e6')), (len(ctx['v']), 1))


ARTERY = dict(base='#983f38', pale='#bf8476', deep='#702a28')
VEIN = dict(base='#4c607f', pale='#8193a8', deep='#384962')
PULMONARY_ARTERY = dict(base='#607d97', pale='#97abbb', deep='#48637d')
PULMONARY_VEIN = dict(base='#97545c', pale='#be8c8e', deep='#743943')
SMALL_VESSEL = dict(base='#863d49', pale='#b07f82', deep='#642935')

# roughness, normal strength, tile size (mm), detail texture
FINISH = {
    'vessel': (0.40, 0.28, 26, 'tissue'),
    'heart': (0.38, 0.75, 26, 'tissue'),
    'lung': (0.46, 0.85, 30, 'lung'),
    'airway': (0.42, 0.40, 18, 'tissue'),
    'esophagus': (0.44, 0.60, 18, 'tissue'),
    'thyroid': (0.40, 0.60, 18, 'tissue'),
    'node': (0.42, 0.65, 14, 'tissue'),
    'fistula': (0.35, 0.5, 14, 'tissue'),
    'stent': (0.16, 0.0, 20, None),
    'flat': (0.8, 0.0, 20, None),
}


# ---------------------------------------------------------------- tiling textures


def tile_noise(size, lo, hi, seed, stretch=1.0):
    """Band-limited periodic noise from random Fourier phases."""
    k = np.fft.fftfreq(size, 1 / size)
    r = np.hypot(k[:, None] * stretch, k[None, :])
    band = np.exp(-((np.log(np.maximum(r, 0.5)) - np.log(np.sqrt(lo * hi))) ** 2) / (2 * (np.log(hi / lo) / 2.5) ** 2))
    g = np.random.default_rng(seed).standard_normal((size, size))
    f = np.fft.ifft2(np.fft.fft2(g) * band).real
    return f / f.std()


def tile_cells(size, count, seed):
    pts = np.random.default_rng(seed).random((count, 2)) * size
    y, x = np.mgrid[0:size, 0:size]
    d, _ = cKDTree(pts, boxsize=size).query(np.stack([y.ravel(), x.ravel()], 1), k=2)
    return ((d[:, 1] - d[:, 0]) / (size / np.sqrt(count))).reshape(size, size)


def detail_texture(kind, size=512):
    """Returns (normal map, roughness multiplier map) as JPEG bytes."""
    if kind == 'lung':
        height = 1.1 * np.clip(tile_cells(size, 1500, 3), 0, 0.45) / 0.45 + 0.55 * np.clip(tile_cells(size, 170, 4), 0, 0.3) / 0.3
        height = height + 0.16 * tile_noise(size, 20, 90, 5)
    else:
        ridge = 1 - np.abs(tile_noise(size, 5, 22, 7)) * 0.9
        height = 0.55 * np.clip(ridge, 0, 1) + 0.32 * tile_noise(size, 14, 60, 8) + 0.12 * tile_noise(size, 60, 170, 9)
    height = ndi.gaussian_filter(height, 0.8, mode='wrap')
    gx = (np.roll(height, -1, 1) - np.roll(height, 1, 1)) / 2
    gy = (np.roll(height, -1, 0) - np.roll(height, 1, 0)) / 2
    k = 0.38 / np.sqrt((gx**2 + gy**2).mean())
    n = np.stack([-gx * k, gy * k, np.ones_like(gx)], -1)
    n /= np.linalg.norm(n, axis=2, keepdims=True)
    rough = np.clip(0.86 + 0.1 * tile_noise(size, 4, 40, 10) - 0.05 * (height - height.mean()) / height.std(), 0.5, 1)
    orm = np.stack([np.ones_like(rough), rough, np.zeros_like(rough)], -1)
    return jpeg(n * 0.5 + 0.5), jpeg(orm)


def jpeg(a):
    b = io.BytesIO()
    Image.fromarray((np.clip(a, 0, 1) * 255 + 0.5).astype(np.uint8)).save(b, 'JPEG', quality=88, subsampling=0)
    return b.getvalue()
