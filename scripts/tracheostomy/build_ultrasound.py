"""Simulated neck ultrasound for the tracheostomy module, from the same shapes as the 3D model.

  python3 scripts/tracheostomy/build_ultrasound.py [--out public/tracheostomy/ultrasound/v1]

Writes one WebP sheet of transverse frames and one midline longitudinal frame per neck, and
frames.json with the position of every structure in every frame (mm from the midline, mm deep).
"""

import argparse
import json
import sys
from concurrent.futures import ProcessPoolExecutor
from pathlib import Path

import numpy as np
from PIL import Image
from scipy.ndimage import gaussian_filter, gaussian_filter1d, label

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(Path(__file__).parent))

import neck_shapes as N  # noqa: E402

PX = 0.12  # mm per pixel
WIDTH = 40.0
LEVELS = np.arange(26.0, -58.1, -1.55)  # y of each transverse frame; four per ring
COLUMNS = 8
NECKS = {
    'usual': dict(fat=0.0, high=False, depth=36.0),
    'high-innominate': dict(fat=0.0, high=True, depth=36.0),
    'deep': dict(fat=24.0, high=False, depth=54.0),
}

# backscatter, impedance, attenuation relative to soft tissue (dB/mm)
LOOK = {
    'fat': (0.13, 1.00, 0.0),
    'skin': (0.62, 1.10, 0.1),
    'fascia': (0.55, 1.10, 0.0),
    'epiglottis': (0.10, 1.10, 0.1),
    'tongue': (0.34, 1.05, 0.05),
    'mucosa-esophagus': (0.55, 1.15, 0.0),
    'ring': (0.022, 1.26, 0.25),
    'cricoid': (0.035, 1.28, 0.3),
    'thyroid-cartilage': (0.04, 1.30, 0.55),
    'arytenoid': (0.10, 1.25, 0.3),
    'hyoid': (0.30, 1.9, 4.5),
    'folds': (0.35, 1.06, 0.1),
    'wall': (0.34, 1.10, 0.05),
    'membrane-ct': (0.66, 1.18, 0.0),
    'innominate': (0.012, 0.97, -0.28),
    'artery': (0.012, 0.97, -0.28),
    'vein': (0.010, 0.97, -0.28),
    'vein-inferior-thyroid': (0.010, 0.97, -0.2),
    'vein-anterior-jugular': (0.010, 0.97, -0.2),
    'nerve': (0.40, 1.05, 0.0),
    'esophagus': (0.17, 1.03, 0.0),
    'thyroid': (0.52, 1.07, 0.03),
    'bone-sternum': (0.30, 2.0, 5.0),
    'sternohyoid': (0.034, 1.06, 0.02),
    'sternothyroid': (0.034, 1.06, 0.02),
    'thyrohyoid': (0.034, 1.06, 0.02),
    'cricothyroid': (0.04, 1.06, 0.02),
    'sternomastoid': (0.04, 1.06, 0.02),
    'spine': (0.30, 2.0, 5.0),
    'disc': (0.2, 1.2, 0.5),
    'longus': (0.05, 1.05, 0.02),
}
NAMES = ['fat', 'skin', 'fascia', 'lumen'] + [n for n, _ in N.TISSUES if n != 'lumen']
CODE = {n: i for i, n in enumerate(NAMES)}
MUSCLES = ('sternohyoid', 'sternothyroid', 'thyrohyoid', 'cricothyroid', 'sternomastoid', 'longus', 'tongue')


def classify(p, neck):
    """Tissue code at every point; the first shape in N.TISSUES that holds a point owns it."""
    body = N.skin(p, neck['fat'])
    code = np.full(len(p), CODE['fat'])
    code[body > -1.7] = CODE['skin']
    left = np.ones(len(p), bool)
    for name, shape in N.TISSUES:
        if name == 'innominate' and neck['high']:
            shape = N.innominate_high()
        idx = np.flatnonzero(left)
        own = idx[shape(p[idx]) < 0]
        code[own] = CODE[name]
        left[own] = False
    return code, body


def bmode(code, seed, along, depth_px, calcified=1.0):
    """code: [depth, lateral] tissue map. Returns an 8-bit image."""
    rng = np.random.default_rng(seed)
    nz, nx = code.shape
    table = lambda k: np.array([(LOOK.get(n, (0, 1, 0)))[k] for n in NAMES])[code]  # noqa: E731
    back, z_imp, att = table(0), table(1), table(2)
    depth = np.arange(nz)[:, None] * PX

    def grain(sz, sx):
        g = gaussian_filter(rng.standard_normal((nz, nx)), (sz, sx))
        return g / g.std()

    # Septa in fat and fibres in muscle.
    fat = code == CODE['fat']
    septa = np.clip(1 - np.abs(grain(3.2, 26)) * 3.0, 0, 1)
    back = back * (1 + fat * 0.35 * grain(9, 22)) + fat * septa * 0.42
    muscle = np.isin(code, [CODE[m] for m in MUSCLES])
    fibre = np.clip(1 - np.abs(grain(1.5, 60 if along else 9)) * 1.9, 0, 1)
    back = back + muscle * fibre * 0.13
    # Vocal folds, thyroid and wall stay homogeneous.

    lumen = code == CODE['lumen']
    air = np.where(lumen.any(0), lumen.argmax(0), nz + 1)
    # Beam loss builds up with depth; bone ends the image.
    loss = np.cumsum(att, 0) * PX
    gain = 10 ** (-np.clip(loss, -4.5, 60) / 20) * np.exp(-depth / 120)

    rayleigh = np.hypot(grain(0.85, 1.5), grain(0.85, 1.5)) / 1.25
    scatter = back * rayleigh
    step = np.abs(np.diff(gaussian_filter1d(z_imp, 0.8, axis=0), axis=0, prepend=z_imp[:1]))
    lateral = np.abs(np.gradient(gaussian_filter1d(z_imp, 2.0, axis=0), axis=1))
    specular = 5.2 * step * np.exp(-((lateral / 0.03) ** 2) * 0.35) * (0.75 + 0.25 * rayleigh)
    echo = (scatter + specular) * gain

    # Air: one bright interface, then reverberation that repeats and fades. Nothing behind is real.
    rows = np.arange(nz)[:, None]
    below = (rows - air[None]) * PX
    inside = below > 0
    at_air = gain[np.clip(air, 0, nz - 1), np.arange(nx)]
    slope = np.abs(np.gradient(gaussian_filter1d(np.minimum(air, nz).astype(float), 2.0)))
    facing = np.exp(-((slope / 1.1) ** 2))
    line = np.exp(-(((below - 0.15) / 0.26) ** 2)) * 1.5
    reverb = np.zeros_like(echo)
    for k in range(1, 15):
        reverb += np.exp(-(((below - k * 2.35 + 0.1 * np.sin(k * 2.1)) / (0.36 + 0.07 * k)) ** 2)) * 0.30 * 0.60**k
    haze = 0.12 * np.exp(-below / 4.6) * (0.6 + 0.4 * rayleigh)
    streak = np.clip(gaussian_filter1d(rng.standard_normal(nx), 3.5) * 1.1 + 0.95, 0.55, 1.5)[None]
    dirty = (line + (reverb + haze) * streak) * at_air[None] * (0.25 + 0.75 * facing[None])
    echo = np.where(inside, np.where(below > 0, dirty, 0), echo + np.where(below > -0.6, line * 0.8 * at_air[None] * facing[None], 0))

    # Beam width grows away from the focus; then log compression.
    out = np.zeros_like(echo)
    for lo, hi, s in ((0, 0.33, 1.0), (0.33, 0.66, 1.3), (0.66, 1.01, 2.1)):
        w = ((depth / (nz * PX) >= lo) & (depth / (nz * PX) < hi)) * 1.0
        w = gaussian_filter1d(np.repeat(w, nx, 1), 12, axis=0)
        out += gaussian_filter(echo, (0.7, s)) * w
    out += 0.006 * np.hypot(grain(0.8, 1.4), grain(0.8, 1.4)) * (0.4 + depth / (nz * PX))
    db = 20 * np.log10(np.maximum(out, 1e-5) / 1.2)
    grey = np.clip((db + 41) / 41, 0, 1) ** 1.3
    return (grey * 255).astype(np.uint8)


REPORT = {
    'ring': 'ring', 'cricoid': 'cricoid', 'thyroid-cartilage': 'thyroid-cartilage', 'membrane-ct': 'cricothyroid-membrane',
    'thyroid': 'thyroid', 'innominate': 'innominate', 'artery': 'artery', 'vein': 'vein',
    'vein-inferior-thyroid': 'inferior-thyroid-vein', 'vein-anterior-jugular': 'anterior-jugular',
    'sternohyoid': 'strap', 'sternomastoid': 'sternomastoid', 'esophagus': 'esophagus', 'bone-sternum': 'bone',
}  # fmt: skip


def found(code, horizontal, depth_row):
    """Centre and size (mm) of each visible structure; paired ones are listed separately."""
    out = []
    air = np.where((code == CODE['lumen']).any(0), (code == CODE['lumen']).argmax(0), code.shape[0])
    seen = np.arange(code.shape[0])[:, None] < air[None]
    for name, short in REPORT.items():
        lab, n = label((code == CODE[name]) & seen)
        for i in range(1, n + 1):
            r, c = np.nonzero(lab == i)
            if len(r) * PX * PX < (0.9 if 'vein' in name else 2.0):
                continue
            mid = np.median(c)
            r = r[np.abs(c - mid) < 3]
            out.append([short, round(float(horizontal[int(mid)]), 1), round(float(depth_row[int(np.median(r))]), 1), round(float(len(lab[lab == i])) * PX * PX, 1)])
    return out


def transverse(job):
    neck_id, i = job
    neck = NECKS[neck_id]
    y = LEVELS[i]
    x = np.arange(WIDTH / 2, -WIDTH / 2, -PX)[::-1]  # image left = patient right
    d = np.arange(0, neck['depth'], PX)
    front = N.skin_front(x, np.full(len(x), y), neck['fat'])
    top = front[np.abs(x) < 9].max()
    sag = np.exp(-((d / 11) ** 2))[:, None]  # the probe flattens the skin; deep structures stay put
    z = (front[None] * sag + top * (1 - sag)) - d[:, None]
    p = np.stack([np.repeat(x[None], len(d), 0).ravel(), np.full(z.size, y), z.ravel()], 1)
    code, _ = classify(p, neck)
    code = code.reshape(z.shape)
    mid = code[:, np.abs(x) < 1.2]
    air = (mid == CODE['lumen']).any(1)
    return neck_id, i, bmode(code, 1000 + i, False, None), dict(
        y=round(float(y), 2), depth=round(float(d[air.argmax()]), 1) if air.any() else None, seen=found(code, x, d))


def longitudinal(neck_id):
    neck = NECKS[neck_id]
    y = np.arange(26.0, -50.0, -PX)  # image left = cranial
    d = np.arange(0, neck['depth'], PX)
    front = N.skin_front(np.zeros(len(y)), y, neck['fat'])
    flat = np.interp(np.arange(len(y)), [0, len(y) - 1], [front[0], front[-1]])
    sag = np.exp(-((d / 12) ** 2))[:, None]
    chord = np.maximum(gaussian_filter1d(front, 90), flat * 0 + front.min())
    z = (front[None] * sag + chord[None] * (1 - sag)) - d[:, None]
    p = np.stack([np.full(z.size, 0.05), np.repeat(y[None], len(d), 0).ravel(), z.ravel()], 1)
    code = classify(p, neck)[0].reshape(z.shape)
    return neck_id, bmode(code, 77, True, None), dict(y0=float(y[0]), y1=float(y[-1]), seen=found(code, y, d))


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--out', default=str(ROOT / 'public/tracheostomy/ultrasound/v1'))
    out = Path(ap.parse_args().out)
    out.mkdir(parents=True, exist_ok=True)
    N.skin_front(0, 0, 0.0)  # fill the caches before forking
    jobs = [(n, i) for n in NECKS for i in range(len(LEVELS))]
    with ProcessPoolExecutor(6) as pool:
        long_views = pool.map(longitudinal, list(NECKS))
        frames = list(pool.map(transverse, jobs, chunksize=4))
        long_views = {r[0]: r[1:] for r in long_views}
    meta = dict(width=WIDTH, columns=COLUMNS, necks={})
    for n, neck in NECKS.items():
        own = sorted((f for f in frames if f[0] == n), key=lambda f: f[1])
        h, w = own[0][2].shape
        rows = -(-len(own) // COLUMNS)
        sheet = np.zeros((rows * h, COLUMNS * w), np.uint8)
        for _, i, img, _ in own:
            r, c = divmod(i, COLUMNS)
            sheet[r * h : (r + 1) * h, c * w : (c + 1) * w] = img
        Image.fromarray(sheet).save(out / f'{n}.webp', quality=66, method=6)
        img, info = long_views[n]
        Image.fromarray(img).save(out / f'{n}-long.webp', quality=74, method=6)
        meta['necks'][n] = dict(depth=neck['depth'], rows=rows, frame=[w, h], frames=[f[3] for f in own], long=info)
        print(n, sheet.shape, *(f'{(out / f).stat().st_size / 1e3:.0f} kB' for f in (f'{n}.webp', f'{n}-long.webp')))
    (out / 'frames.json').write_text(json.dumps(meta, separators=(',', ':')))
    print('frames.json', (out / 'frames.json').stat().st_size)


if __name__ == '__main__':
    main()
