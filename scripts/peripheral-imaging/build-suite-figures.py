"""Model the patient and the staff member in the peripheral-imaging suite.

  npm run imaging:suite-models

Both are drawn figures, not scans. The patient lies supine around the course CT: x toward the
patient's left, y anterior, z superior, mm, with the back on the pad at y = -150. The staff member
stands on y = 0 facing +z. Shapes are signed-distance fields, so every join is smooth.
"""

import sys
from pathlib import Path

import numpy as np
from scipy import ndimage as ndi

ROOT = Path(__file__).resolve().parents[2]
sys.path[:0] = [str(ROOT / 'scripts/anatomy-models')]

import tissue as T  # noqa: E402
from airway import smoothstep  # noqa: E402
from fields import Field  # noqa: E402
from glb import Glb  # noqa: E402
from surface import extract, occlusion  # noqa: E402

# ------------------------------------------------------------------ shapes


def join(a, b, k):
    h = np.maximum(k - np.abs(a - b), 0) / k
    return np.minimum(a, b) - h * h * h * k / 6


def carve(a, b, k):
    return -join(-a, b, k)


def ellipsoid(p, c, r):
    q = p - np.array(c, np.float32)
    r = np.array(r, np.float32)
    a = np.linalg.norm(q / r, axis=-1)
    b = np.linalg.norm(q / (r * r), axis=-1)
    return a * (a - 1) / np.maximum(b, 1e-6)


def cone(p, a, b, ra, rb, flat=None):
    """A rounded limb from a to b. `flat` = (axis, factor) squashes it along one axis."""
    a, b = np.array(a, np.float32), np.array(b, np.float32)
    q = p
    if flat:
        mid = (a + b) / 2
        s = np.ones(3, np.float32)
        s[flat[0]] = 1 / flat[1]
        q, a, b = (p - mid) * s, (a - mid) * s, (b - mid) * s
    ab = b - a
    t = np.clip(((q - a) @ ab) / (ab @ ab), 0, 1)
    return np.linalg.norm(q - a - t[..., None] * ab, axis=-1) - (ra + (rb - ra) * t)


def chain(p, points, k=12, flat=None):
    d = None
    for (a, ra), (b, rb) in zip(points[:-1], points[1:]):
        c = cone(p, a, b, ra, rb, flat)
        d = c if d is None else join(d, c, k)
    return d


def loft(p, rows, along, across, up, square=2.5, flat_below=None):
    """Rounded cross-sections (position, half-width, low, high) blended along one axis."""
    rows = np.array(sorted(rows), np.float32)
    s = np.clip(p[..., along], rows[0, 0], rows[-1, 0])
    from scipy.interpolate import PchipInterpolator

    w, lo, hi = (PchipInterpolator(rows[:, 0], rows[:, i])(s).astype(np.float32) for i in (1, 2, 3))
    c, h = (lo + hi) / 2, (hi - lo) / 2
    u, v = p[..., across] / w, (p[..., up] - c) / h
    n = np.where(v < 0, flat_below or square, square)
    r = (np.abs(u) ** n + np.abs(v) ** n) ** (1 / n)
    d = (r - 1) * np.minimum(w, h)
    beyond = np.maximum(rows[0, 0] - p[..., along], p[..., along] - rows[-1, 0])
    return np.maximum(d, beyond)


def grid(lo, hi, h):
    lo, hi = np.array(lo, float), np.array(hi, float)
    n = np.ceil((hi - lo) / h).astype(int) + 1
    axes = [(lo[k] + np.arange(n[k]) * h).astype(np.float32) for k in range(3)]
    return np.stack(np.meshgrid(*axes, indexing='ij'), -1), lo, h


def surface(sdf, box, **kw):
    f = Field(sdf.astype(np.float32), box[1], np.full(3, float(box[2])))
    v, faces, n = extract(f, min_area=200, **kw)
    return v, faces, n, occlusion(f, v, n)


class Figure:
    def __init__(self):
        self.glb = Glb()
        self.cloth = T.detail_texture('tissue')

    def add(self, name, v, faces, n, colour, rough, *, ao=None, grain=0.0, tile=40, simplify=0.8, metal=0.0, opacity=1.0, two_sided=False):
        c = np.tile(T.rgb(colour), (len(v), 1)) if isinstance(colour, str) else colour
        if ao is not None:
            c = c * (0.45 + 0.55 * ao[:, None])
        turned = np.einsum('ij,ij->i', np.cross(v[faces[:, 1]] - v[faces[:, 0]], v[faces[:, 2]] - v[faces[:, 0]]), n[faces].mean(1))
        faces = np.where((turned < 0)[:, None], faces[:, ::-1], faces)
        detail = dict(detail=('tissue', *self.cloth), normal_scale=grain, tile=tile) if grain else {}
        self.glb.add(name, v, faces, n, c, swatch='#cccccc', roughness=rough, metallic=metal, opacity=opacity, two_sided=two_sided, simplify_mm=simplify, **detail)
        print(f'{name}: {len(faces)}')


def sweep(points, radius, spokes=20, step=4):
    from scipy.interpolate import CubicSpline

    q = np.array(points, float)
    t = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(q, axis=0), axis=1))])
    s = np.linspace(0, t[-1], max(int(t[-1] / step), 8))
    c = CubicSpline(t, q)(s) if len(q) > 2 else q[0] + (q[1] - q[0]) * (s / t[-1])[:, None]
    r = np.interp(s, t, np.broadcast_to(radius, len(q)))
    d = np.gradient(c, axis=0)
    d /= np.linalg.norm(d, axis=1, keepdims=True)
    n = np.zeros_like(d)
    n[0] = np.cross(d[0], [0.3, 0.9, 0.2])
    n[0] /= np.linalg.norm(n[0])
    for i in range(1, len(d)):
        n[i] = n[i - 1] - d[i] * (n[i - 1] @ d[i])
        n[i] /= np.linalg.norm(n[i])
    b = np.cross(d, n)
    a = np.linspace(0, 2 * np.pi, spokes, endpoint=False)
    out = n[:, None] * np.cos(a)[None, :, None] + b[:, None] * np.sin(a)[None, :, None]
    v = np.concatenate([(c[:, None] + out * r[:, None, None]).reshape(-1, 3), c[[0, -1]]])
    m = np.concatenate([out.reshape(-1, 3), -d[:1], d[-1:]])
    i, j = np.meshgrid(np.arange(len(c) - 1), np.arange(spokes), indexing='ij')
    p0, p1 = i * spokes + j, i * spokes + (j + 1) % spokes
    f = np.stack([np.stack([p0, p1, p0 + spokes], -1), np.stack([p1, p1 + spokes, p0 + spokes], -1)], 2).reshape(-1, 3)
    k = np.arange(spokes)
    e = len(c) * spokes
    caps = [np.stack([np.full(spokes, e), (k + 1) % spokes, k], 1), np.stack([np.full(spokes, e + 1), k + e - spokes, (k + 1) % spokes + e - spokes], 1)]
    return v, np.concatenate([f, *caps]), m


def joined(*parts):
    v, f, n, k = [], [], [], 0
    for a, b, c in parts:
        v.append(a), f.append(b + k), n.append(c)
        k += len(a)
    return np.concatenate(v), np.concatenate(f), np.concatenate(n)


# ------------------------------------------------------------------ a head, shared by both people

SKIN, SKIN_DEEP, LIP = '#dcae94', '#c08a72', '#b26a60'


def head(p):
    """A closed-eyed adult head: x left, y toward the face, z toward the vertex, chin near z = -100."""
    d = ellipsoid(p, (0, -26, 14), (75, 97, 84))
    d = join(d, ellipsoid(p, (0, 24, -42), (58, 60, 72)), 34)
    d = join(d, ellipsoid(p, (0, 22, -84), (47, 50, 30)), 26)
    d = join(d, ellipsoid(p, (0, 64, -99), (20, 15, 15)), 18)
    x = np.abs(p[..., 0])
    m = np.stack([x, p[..., 1], p[..., 2]], -1)
    d = join(d, ellipsoid(m, (38, 48, -46), (22, 22, 24)), 24)
    d = join(d, cone(m, (0, 74, 0), (34, 62, 0), 13, 11), 16)
    d = carve(d, ellipsoid(m, (31, 88, -20), (17, 16, 13)), 14)
    d = join(d, ellipsoid(m, (31, 64, -21), (15, 14, 12)), 5)
    d = join(d, cone(p, (0, 77, -12), (0, 97, -47), 6.5, 10), 9)
    d = join(d, ellipsoid(m, (11, 86, -51), (8, 10, 8)), 6)
    d = join(d, ellipsoid(p, (0, 77, -70), (24, 12, 6.5)), 6)
    d = join(d, ellipsoid(p, (0, 75, -80), (21, 12, 6.5)), 5)
    ear = ellipsoid(m, (79, -20, -16), (9, 19, 31))
    ear = carve(ear, ellipsoid(m, (90, -14, -14), (9, 11, 19)), 5)
    return join(d, ear, 7)


def skin_colour(v):
    return T.mix(SKIN, SKIN_DEEP, smoothstep(-0.4, 1.2, T.noise(v, 40, 3, 2)) * 0.35)


def head_colour(v, base):
    c = base
    lips = np.exp(-(((v[:, 0]) / 21) ** 4) - ((v[:, 2] + 75) / 8.5) ** 4) * smoothstep(74, 80, v[:, 1])
    c = T.mix(c, LIP, lips * 0.75)
    x = np.abs(v[:, 0])
    flush = np.exp(-(((x - 42) / 20) ** 2) - ((v[:, 2] + 46) / 20) ** 2) * (v[:, 1] > 30)
    c = T.mix(c, '#cf8a78', flush * 0.35)
    lash = np.exp(-(((x - 31) / 14) ** 6) - ((v[:, 2] + 25 + 0.004 * (x - 31) ** 2) / 1.7) ** 2) * (v[:, 1] > 62)
    brow = np.exp(-(((x - 32) / 17) ** 6) - ((v[:, 2] + 1 - 0.1 * (x - 15)) / 3.4) ** 2) * (v[:, 1] > 48)
    return T.mix(c, '#4a3428', np.clip(lash * 0.8 + brow * 0.6, 0, 0.85))


# ------------------------------------------------------------------ the patient

HEAD_AT = np.array([0, -18, 400], np.float32)
TRUNK = [  # z, half-width, back, front
    (-620, 150, -150, 66), (-540, 176, -150, 100), (-430, 180, -150, 118), (-300, 176, -150, 132), (-170, 184, -151, 140),
    (-60, 190, -151, 142), (40, 193, -151, 140), (110, 192, -151, 132), (160, 178, -149, 112), (190, 140, -146, 90),
]  # fmt: skip


def body(p):
    x = np.abs(p[..., 0])
    m = np.stack([x, p[..., 1], p[..., 2]], -1)
    d = loft(p, TRUNK, 2, 0, 1, 2.5, 4.2)
    d = join(d, ellipsoid(m, (84, 96, 62), (82, 40, 62)), 50)  # chest wall over the breast
    d = join(d, cone(m, (58, -52, 214), (182, -56, 176), 50, 48), 46)  # trapezius to shoulder
    d = join(d, cone(m, (20, 52, 176), (150, 2, 200), 8, 7), 40)  # clavicle
    d = join(d, chain(p, [((0, -46, 318), 58), ((0, -58, 250), 57), ((0, -66, 190), 68)], 20), 36)
    arm = chain(m, [((206, -54, 168), 52), ((232, -92, 20), 45), ((242, -106, -120), 40), ((244, -108, -220), 41), ((236, -114, -390), 28)], 20)
    arm = join(arm, ellipsoid(m, (232, -120, -450), (40, 22, 62)), 20)
    return join(d, arm, 22)


def patient(out):
    fig = Figure()
    box = grid((-300, -175, -640), (300, 175, 330), 4)
    d = join(body(box[0]), head(box[0] - HEAD_AT) , 26)
    v, f, n, ao = surface(d, box, keep_largest=True)
    c = skin_colour(v)
    # The head is meshed finer; both cuts lie in the neck, where the two surfaces are the same field.
    cut = v[f][:, :, 2].max(1) < 281
    fig.add('Patient_Body', v, f[cut], n, c, 0.55, ao=ao, simplify=1.0)

    box = grid((-120, -160, 262), (120, 120, 510), 1.8)
    d = join(body(box[0]), head(box[0] - HEAD_AT), 26)
    v, f, n, ao = surface(d, box, keep_largest=True)
    keep = v[f][:, :, 2].min(1) > 276
    fig.add('Patient_Head', v, f[keep], n, head_colour(v - HEAD_AT, skin_colour(v)), 0.55, ao=ao, simplify=0.35)

    # Bouffant cap: a loose shell over the scalp, gathered along its band.
    q = box[0] - HEAD_AT
    a = np.arctan2(q[..., 0], q[..., 1])
    edge = q[..., 2] - (2 + 18 * np.clip(q[..., 1] / 90, -1, 1) - 14)
    puff = 7 + 9 * smoothstep(0, 40, edge) + 1.8 * np.sin(a * 26 + 0.05 * edge) * np.exp(-np.maximum(edge, 0) / 30)
    scalp = ellipsoid(q, (0, -26, 14), (79, 100, 86))
    cap = np.maximum(np.maximum(scalp - puff, -(scalp - 0.5)), -edge)
    v, f, n, ao = surface(cap, box)
    fig.add('Patient_Cap', v, f, n, '#8fb9cf', 0.92, ao=ao, grain=0.5, tile=30, simplify=0.7)

    # Endotracheal tube, its holder, the bronchoscopy adapter and the breathing circuit.
    mouth = HEAD_AT + [0, 84, -75]
    fig.add('Patient_Tube', *joined(sweep([mouth + [0, -26, -10], mouth + [0, 4, 0], mouth + [0, 40, 16]], 5.6)), '#dfeaee', 0.2, opacity=0.75, simplify=0.1)
    up = mouth + [0, 40, 16]
    way = np.array([0, 0.93, 0.37])
    side = np.array([-1.0, 0, 0])
    adapter = joined(sweep([up - way * 2, up + way * 16], 9), sweep([up + way * 14, up + way * 44], 11), sweep([up + way * 26, up + way * 26 + side * 34], 9.5), sweep([up + way * 43, up + way * 56], [7.5, 6]))
    fig.add('Patient_Adapter', *adapter, '#d9e6ea', 0.25, simplify=0.1)
    x0 = up + way * 26 + side * 32
    # The hose lies beside the pillow and is led over the edge of the table (x = -290), under the top.
    hose = [x0, x0 + [-34, 2, 6], [-128, 52, 372], [-186, -58, 420], [-240, -128, 462], [-300, -146, 488], [-318, -176, 494], [-300, -212, 496], [-250, -218, 496]]
    hv, hf, hn = sweep(hose, 11.5, 22, 2)
    s = np.repeat(np.arange((len(hv) - 2) // 22), 22) * 2.0
    hv[:-2] += hn[:-2] * (1.2 * np.sin(s * 2 * np.pi / 12))[:, None]
    fig.add('Patient_Circuit', hv, hf, hn, '#b9d4de', 0.45, simplify=0.15)
    strap = np.maximum(np.abs(head(q) - 1.2) - 1.2, np.abs(q[..., 2] + 66 + 0.12 * (q[..., 1] - 80)) - 9)
    strap = np.maximum(strap, -(q[..., 1] + 60))
    v, f, n, ao = surface(strap, box)
    fig.add('Patient_Holder', v, f, n, '#eef2f2', 0.8, ao=ao, simplify=0.3)

    drape(fig)
    fig.glb.save(out / 'patient.glb')


def drape(fig):
    """A sheet from the lower chest to past the feet, laid over the arms, trunk and legs."""
    h = 5.0
    x = np.arange(-400, 400 + h, h)
    z = np.arange(-1500, -236 + h, h)
    X, Z = np.meshgrid(x, z, indexing='ij')
    ys = np.arange(-160, 140, 5.0)
    top = np.full(X.shape, -147.0)
    for y in ys:  # height of whatever lies under the sheet
        p = np.stack([X, np.full(X.shape, y), Z], -1).astype(np.float32)
        m = np.stack([np.abs(X), np.full(X.shape, y), Z], -1).astype(np.float32)
        under = np.where(Z > -625, body(p), 99)
        legs = chain(m, [((86, -64, -560), 84), ((92, -92, -960), 58), ((94, -104, -1040), 55), ((96, -112, -1300), 40)], 30)
        foot = cone(m, (100, -118, -1345), (106, 52, -1385), 38, 26)
        under = np.minimum(np.minimum(under, legs), foot)
        top = np.where(under < 0, y + 5, top)
    # A sheet spans hollows instead of following them.
    hung = ndi.grey_dilation(ndi.grey_closing(top, size=(31, 25)), size=(17, 9))
    lie = ndi.gaussian_filter(np.maximum(hung, top), (4.5, 5)) + 9
    over = np.abs(X) - 286
    fall = np.maximum(over, 0)
    q = np.stack([X.ravel(), np.zeros(X.size), Z.ravel()], 1)
    long = T.noise(q, (70, 50, 260), 21, 2).reshape(X.shape)
    small = T.noise(q, (34, 30, 60), 23, 2).reshape(X.shape)
    lie = lie + 4.5 * long + 1.5 * small
    pleat = np.sin(Z / 31 + 1.7 * T.noise(q, (400, 50, 120), 27).reshape(X.shape)) * 11 * smoothstep(0, 70, fall)
    px = np.sign(X) * (np.minimum(np.abs(X), 292) + np.where(over > 0, 8 + pleat, 0))
    drop = np.interp(286.0, x, x) * 0
    edge_height = np.where(np.abs(X) <= 286, lie, 0)
    i0, i1 = np.searchsorted(x, -286), np.searchsorted(x, 286)
    edge_height = np.where(X > 286, lie[i1 - 1][None, :], np.where(X < -286, lie[i0][None, :], edge_height))
    py = edge_height - fall * 1.7 + drop
    # The upper hem is folded back once and hangs softly.
    pz = Z + 5 * T.noise(q, (60, 50, 60), 31, 2).reshape(X.shape) * (Z > -300)
    p = np.stack([ndi.gaussian_filter(px, (1.2, 0)), ndi.gaussian_filter(py, (1.5, 0.6)), pz], -1)
    du, dv = np.gradient(p, axis=0), np.gradient(p, axis=1)
    n = np.cross(dv, du)
    n /= np.linalg.norm(n, axis=2, keepdims=True)
    at = np.arange(X.size).reshape(X.shape)
    a, b, c, d = at[:-1, :-1].ravel(), at[1:, :-1].ravel(), at[1:, 1:].ravel(), at[:-1, 1:].ravel()
    f = np.concatenate([np.stack([a, b, c], 1), np.stack([a, c, d], 1)])
    hollow = np.clip((ndi.gaussian_filter(p[..., 1], 5) - p[..., 1]) / 14, 0, 1)
    col = T.mix('#3a7f9c', '#275d79', hollow.ravel() * 0.9)
    fig.add('Patient_Drape', p.reshape(-1, 3), f, n.reshape(-1, 3), col, 0.9, grain=0.35, tile=60, two_sided=True, simplify=0.7)


# ------------------------------------------------------------------ the bronchoscopist


def staff(out):
    fig = Figure()
    lo = grid((-330, 0, -190), (330, 1560, 430), 5)
    p = lo[0]
    m = np.stack([np.abs(p[..., 0]), p[..., 1], p[..., 2]], -1)
    legs = chain(m, [((92, 900, -4), 88), ((96, 500, 6), 60), ((98, 130, -8), 50)], 30)
    legs = np.maximum(legs, 95 - p[..., 1])
    sleeve = chain(m, [((196, 1400, -10), 62), ((250, 1150, 8), 52), ((206, 1075, 190), 44), ((186, 1070, 226), 42)], 24)
    torso = [(560, 215, -138, 138), (760, 205, -132, 132), (960, 176, -112, 118), (1060, 170, -108, 118), (1200, 188, -118, 132),
             (1330, 206, -112, 118), (1410, 176, -92, 86), (1452, 104, -72, 60), (1486, 70, -62, 52)]  # fmt: skip
    trunk = loft(p, torso, 1, 0, 2, 2.4)
    folds = 4 * T.noise(p.reshape(-1, 3), (46, 260, 60), 41, 2).reshape(trunk.shape)
    crease = 2.2 * T.noise(p.reshape(-1, 3), (60, 80, 60), 43, 2).reshape(trunk.shape)
    v, f, n, ao = surface(np.minimum(legs + 0.6 * crease, sleeve + 0.7 * crease), lo)
    fig.add('Staff_Scrubs', v, f, n, '#3e7f96', 0.9, ao=ao, grain=0.3, simplify=1.0)
    # The apron hangs clear of the legs and wraps the shoulders; a belt gathers it.
    belt = np.exp(-(((p[..., 1] - 1060) / 16) ** 2)) * 9
    hem = smoothstep(1000, 600, p[..., 1])
    apron = join(trunk, cone(m, (90, 1424, -4), (178, 1400, -8), 58, 52), 40) + folds * hem + belt - 6
    apron = np.maximum(apron, -(trunk + 14))
    apron = np.maximum(apron, 560 - p[..., 1])
    v, f, n, ao = surface(apron, lo)
    trim = np.exp(-(((v[:, 1] - 574) / 9) ** 2))
    fig.add('Staff_Apron', v, f, n, T.mix('#28476b', '#182c45', trim), 0.62, ao=ao, grain=0.2, simplify=0.9)

    hi = grid((-130, 1430, -140), (130, 1790, 150), 2.4)
    q = hi[0]
    # Head frame: x left, y toward the face, z up.
    face = np.stack([q[..., 0], q[..., 2] - 4, q[..., 1] - 1630], -1) / 0.98
    skull = head(face)
    neck = cone(q, (0, 1440, -16), (0, 1560, -10), 60, 54)
    v, f, n, ao = surface(join(skull, neck, 24), hi, keep_largest=True)
    local = np.stack([v[:, 0], v[:, 2] - 4, v[:, 1] - 1630], 1) / 0.98
    fig.add('Staff_Head', v, f, n, head_colour(local, skin_colour(v)), 0.55, ao=ao, simplify=0.5)
    collar = np.abs(cone(q, (0, 1450, -10), (0, 1530, -6), 78, 72) - 4) - 4
    collar = np.maximum(collar, np.maximum(1448 - q[..., 1], q[..., 1] - 1530 + 0.12 * q[..., 2]))
    v, f, n, ao = surface(collar, hi)
    fig.add('Staff_Collar', v, f, n, '#28476b', 0.62, ao=ao, grain=0.2, simplify=0.5)
    fx, fy, fz = face[..., 0], face[..., 1], face[..., 2]
    line = fz - (4 + 0.22 * fy)
    cap = np.maximum(np.maximum(skull - 7 - 3 * smoothstep(0, 50, line), -(skull - 0.5)), -line)
    v, f, n, ao = surface(cap, hi)
    fig.add('Staff_Cap', v, f, n, '#3e7f96', 0.92, ao=ao, grain=0.4, simplify=0.5)
    pleats = 1.1 * np.sin(fz * 0.42) * np.exp(-((fx / 46) ** 4))
    mask = join(ndi.gaussian_filter(skull, 3.5), skull, 12) - 6 + pleats
    mask = np.maximum(np.maximum(mask, -(skull - 0.5)), np.maximum(np.abs(fz + 66) - 38 + 0.0016 * fx**2, 22 - fy))
    v, f, n, ao = surface(mask, hi)
    fig.add('Staff_Mask', v, f, n, '#a9cfe0', 0.9, ao=ao, grain=0.3, simplify=0.4)
    glass = np.maximum(np.abs(ndi.gaussian_filter(skull, 5) - 13) - 1.4, np.maximum(np.abs(fz + 18) - 17 + 0.0035 * np.maximum(np.abs(fx) - 34, 0) ** 2, 34 - fy))
    v, f, n, ao = surface(glass, hi)
    fig.add('Staff_Glasses', v, f, n, '#b9d3dc', 0.08, opacity=0.4, simplify=0.3)
    wire = np.linalg.norm(np.stack([ndi.gaussian_filter(skull, 5) - 13, np.abs(fz + 18) - 17 + 0.0035 * np.maximum(np.abs(fx) - 34, 0) ** 2], -1), axis=-1) - 1.9
    wire = np.maximum(wire, 34 - fy)
    temple = np.maximum(np.linalg.norm(np.stack([np.abs(fx) - 82, fz + 6], -1), axis=-1) - 2.6, np.abs(fy - 2) - 42)
    v, f, n, ao = surface(np.minimum(wire, temple), hi)
    fig.add('Staff_Frames', v, f, n, '#1c242b', 0.4, simplify=0.3)

    hand = grid((-250, 960, 190), (250, 1160, 400), 2.2)
    q = hand[0]
    m = np.stack([np.abs(q[..., 0]), q[..., 1], q[..., 2]], -1)
    glove = chain(m, [((190, 1070, 214), 38), ((172, 1070, 268), 28)], 10)
    glove = join(glove, ellipsoid(m, (158, 1068, 306), (36, 22, 42)), 14)
    for i, (dx, dy) in enumerate(((-30, 8), (-12, 12), (8, 10), (26, 2))):
        a = (150 + dx, 1068 + dy, 334)
        b = (142 + dx * 0.8, 1056 + dy, 366)
        c = (128 + dx * 0.7, 1034 + dy, 372)
        glove = join(glove, chain(m, [(a, 10.5), (b, 9.5), (c, 8.5)], 5), 7)
    glove = join(glove, chain(m, [((132, 1062, 300), 12), ((112, 1048, 326), 10.5), ((108, 1036, 350), 9.5)], 5), 9)
    v, f, n, ao = surface(glove, hand)
    fig.add('Staff_Gloves', v, f, n, '#c7d9ea', 0.5, ao=ao, simplify=0.45)
    shoe = grid((-170, 0, -110), (170, 130, 190), 3)
    m = np.stack([np.abs(shoe[0][..., 0]), shoe[0][..., 1], shoe[0][..., 2]], -1)
    s = join(ellipsoid(m, (100, 34, 80), (46, 42, 92)), ellipsoid(m, (98, 40, -20), (42, 60, 58)), 30)
    v, f, n, ao = surface(np.maximum(s, 2 - m[..., 1]), shoe)
    fig.add('Staff_Shoes', v, f, n, '#2a343b', 0.7, ao=ao, simplify=0.6)
    fig.glb.save(out / 'staff.glb')


if __name__ == '__main__':
    out = Path(sys.argv[1])
    out.mkdir(parents=True, exist_ok=True)
    for build in (patient, staff):
        if len(sys.argv) < 3 or build.__name__ in sys.argv[2:]:
            build(out)
