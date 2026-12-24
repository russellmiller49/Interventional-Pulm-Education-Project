"""Model the patient, the bed and the equipment cart of the ECMO bedside view.

  npm run ecmo:bedside-models

Drawn figures, not scans. The patient is written in the frame the imaging suite uses (x toward the
patient's left, y anterior, z superior, mm) and saved in the runtime frame of `constants.ts`: +x is
the patient's left, +y anterior, +z toward the feet. The bed and the cart are written in world mm.
"""

import importlib.util
import sys
from pathlib import Path

import numpy as np
from scipy import ndimage as ndi

ROOT = Path(__file__).resolve().parents[2]
spec = importlib.util.spec_from_file_location('figures', ROOT / 'scripts/peripheral-imaging/build-suite-figures.py')
F = importlib.util.module_from_spec(spec)
spec.loader.exec_module(F)
T, smoothstep = F.T, F.smoothstep
join, carve, cone, chain, ellipsoid, loft, grid, surface, sweep, joined = (
    F.join, F.carve, F.cone, F.chain, F.ellipsoid, F.loft, F.grid, F.surface, F.sweep, F.joined
)  # fmt: skip

# ------------------------------------------------------------------ the patient

# Runtime model metres = (x, y + LIFT, -z - SHIFT) / 1000. PATIENT_POSITION and PATIENT_SCALE then
# place it, which puts the top of the mattress at PAD.
LIFT, SHIFT, PAD = 40.0, 320.0, -138.0
HEAD_AT = np.array([0, 14, 400], np.float32)
TRUNK = [  # z, half-width, back, front
    (-470, 172, -148, 40), (-400, 178, -150, 74), (-330, 176, -150, 98), (-240, 164, -149, 112), (-150, 160, -148, 118),
    (-50, 174, -150, 130), (40, 186, -151, 136), (110, 188, -151, 130), (160, 176, -149, 112), (190, 140, -146, 92),
]  # fmt: skip
# Femoral access as (x, z): vein, artery lateral to it, and the perfusion catheter below the artery.
VEIN, ARTERY, PERFUSION = (85, -410), (112, -405), (108, -474)


def mirrored(p):
    return np.stack([np.abs(p[..., 0]), p[..., 1], p[..., 2]], -1)


def lower_body(p):
    """Trunk and legs, without the arms: what the bedclothes lie on."""
    m = mirrored(p)
    d = loft(p, TRUNK, 2, 0, 1, 2.5, 4.2)
    d = join(d, ellipsoid(m, (84, 92, 62), (82, 40, 62)), 50)
    legs = chain(m, [((88, -60, -400), 88), ((98, -76, -640), 74), ((100, -88, -850), 57), ((102, -92, -960), 57), ((104, -112, -1190), 37)], 30)
    return join(d, legs, 44)


def arms(p):
    m = mirrored(p)
    d = chain(m, [((206, -54, 168), 51), ((246, -84, 20), 45), ((258, -92, -110), 40), ((262, -94, -190), 40), ((266, -108, -375), 25)], 20)
    d = join(d, ellipsoid(m, (268, -110, -430), (41, 17, 50)), 16)
    for x, z, reach in ((242, -466, 70), (259, -474, 80), (276, -470, 74), (292, -458, 58)):
        knuckle, middle, tip = (x, -106, z), (x + 1, -102, z - reach * 0.5), (x + 1, -115, z - reach)
        d = join(d, chain(m, [(knuckle, 10), (middle, 9), (tip, 7.6)], 5), 6)
    return join(d, chain(m, [((238, -110, -402), 14), ((222, -110, -440), 11), ((219, -114, -474), 9)], 6), 12)


def body(p):
    m = mirrored(p)
    d = lower_body(p)
    d = join(d, cone(m, (58, -46, 214), (182, -54, 176), 50, 48), 46)
    d = join(d, cone(m, (20, 52, 176), (150, 2, 200), 8, 7), 40)
    d = join(d, chain(p, [((0, -16, 318), 57), ((0, -40, 250), 57), ((0, -60, 190), 68)], 20), 36)
    # The groin crease, from the hip bone to the pubis.
    d = d + 5 * np.exp(-((np.linalg.norm(np.cross(m - np.array([150, 40, -330]), np.array([-0.74, 0, -0.67])), axis=-1) / 14) ** 2)) * (m[..., 1] > 0)
    return join(d, arms(p), 20)


class Runtime(F.Figure):
    """Writes the suite frame into the runtime frame."""

    def add(self, name, v, faces, n, *args, **kw):
        super().add(name, (np.asarray(v) + [0, LIFT, SHIFT]) * [1, 1, -1], faces, np.asarray(n) * [1, 1, -1], *args, **kw)


def patient(out):
    fig = Runtime()
    box = grid((-330, -175, -590), (330, 160, 372), 4)
    d = join(body(box[0]), F.head(box[0] - HEAD_AT), 26)
    v, f, n, ao = surface(d, box, keep_largest=True)
    c = v[f].mean(1)
    x = np.abs(c[:, 0])
    arm = (x > 196) & (c[:, 2] > -372)
    shown = (c[:, 2] > 60) | arm | ((c[:, 2] > -560) & (c[:, 2] < -300) & (x < 196) & (c[:, 1] > -60))
    fig.add('patient_skin', v, f[shown & (v[f][:, :, 2].max(1) < 281)], n, F.skin_colour(v), 0.55, ao=ao, simplify=1.0)

    parts = []
    for side in (-1, 1):
        lo, hi = sorted((side * 196, side * 336))
        near = grid((lo, -160, -580), (hi, -50, -356), 2)
        v, f, n, ao = surface(body(near[0]), near, keep_largest=True)
        f = f[v[f][:, :, 2].min(1) < -366]
        knuckles = np.exp(-(((v[:, 2] + 505) / 10) ** 2)) * (v[:, 1] > -100)
        nails = np.zeros(len(v))
        for x0, z0 in ((243, -531), (260, -548), (277, -539), (293, -511)):
            nails = np.maximum(nails, np.exp(-((((np.abs(v[:, 0]) - x0) / 5.5) ** 4) + ((v[:, 2] - z0) / 7) ** 4)) * (n[:, 1] > 0.3))
        c = T.mix(T.mix(F.skin_colour(v), '#c58c78', knuckles * 0.35), '#ecc9b8', nails * 0.8)
        fig.add(f'patient_hand_{"right" if side < 0 else "left"}', v, f, n, c, 0.55, ao=ao, simplify=0.4)

    box = grid((-120, -140, 262), (120, 150, 510), 1.8)
    q = box[0] - HEAD_AT
    skull = F.head(q)
    d = join(body(box[0]), skull, 26)
    v, f, n, ao = surface(d, box, keep_largest=True)
    keep = v[f][:, :, 2].min(1) > 276
    fig.add('patient_head', v, f[keep], n, F.head_colour(v - HEAD_AT, F.skin_colour(v)), 0.55, ao=ao, simplify=0.35)

    # Short hair: a shell over the scalp that thins to nothing along the hairline.
    x, y, z = np.abs(q[..., 0]), q[..., 1], q[..., 2]
    line = z - np.interp(y, [-130, -60, -30, 5, 30, 62, 100], [-78, -62, -34, -20, 26, 58, 66]) + 6 * np.exp(-(((x - 46) / 16) ** 2)) * (y > 30)
    strands = T.noise(q.reshape(-1, 3), (3.2, 26, 26), 51, 2).reshape(x.shape)
    hair = np.maximum(skull - 7 * smoothstep(0, 26, line) - 1.3 * strands * smoothstep(4, 20, line), -(skull + 3))
    hair = np.maximum(hair, -line)
    v, f, n, ao = surface(hair, box)
    grey = smoothstep(-0.2, 1.2, T.noise(v, (2.6, 30, 30), 53, 2)) * 0.55 + 0.25 * smoothstep(60, 80, np.abs(v[:, 0]))
    fig.add('patient_hair', v, f, n, T.mix('#3b2e27', '#8a7f78', grey), 0.75, ao=ao, simplify=0.4)

    airway(fig, box, q)
    pillow(fig)
    bedclothes(fig)
    fig.glb.save(out / 'patient.glb')


def airway(fig, box, q):
    """Endotracheal tube, holder and breathing circuit, led off the far side of the bed."""
    mouth = HEAD_AT + [0, 84, -75]
    fig.add('airway_tube', *joined(sweep([mouth + [0, -26, -10], mouth + [0, 4, 0], mouth + [0, 40, 16]], 5.6)), '#dfeaee', 0.2, opacity=0.75, simplify=0.1)
    up, way, side = mouth + [0, 40, 16], np.array([0, 0.93, 0.37]), np.array([-1.0, 0, 0])
    fig.add('airway_adapter', *joined(sweep([up - way * 2, up + way * 16], 9), sweep([up + way * 14, up + way * 40], 11), sweep([up + way * 26, up + way * 26 + side * 34], 9.5)), '#d9e6ea', 0.25, simplify=0.1)
    x0 = up + way * 26 + side * 32
    hose = [x0, x0 + [-34, 0, 4], [-150, 60, 380], [-250, -60, 430], [-400, -122, 470], [-560, -124, 500], [-640, -132, 510], [-690, -220, 512], [-690, -420, 512]]
    v, f, n = sweep(hose, 11.5, 22, 2)
    s = np.repeat(np.arange((len(v) - 2) // 22), 22) * 2.0
    v[:-2] += n[:-2] * (1.2 * np.sin(s * 2 * np.pi / 12))[:, None]
    fig.add('airway_circuit', v, f, n, '#b9d4de', 0.45, simplify=0.15)
    strap = np.maximum(np.abs(F.head(q) - 1.2) - 1.2, np.abs(q[..., 2] + 66 + 0.12 * (q[..., 1] - 80)) - 9)
    v, f, n, ao = surface(np.maximum(strap, -(q[..., 1] + 60)), box)
    fig.add('airway_holder', v, f, n, '#eef2f2', 0.8, ao=ao, simplify=0.3)


def pillow(fig):
    box = grid((-300, -150, 250), (300, 20, 620), 4)
    p = box[0]
    u, w = np.abs(p[..., 0]) / 275, np.abs(p[..., 2] - 435) / 172
    plump = np.clip(1 - u**3.2, 0, 1) ** 0.55 * np.clip(1 - w**3.2, 0, 1) ** 0.55
    crease = 3.0 * T.noise(p.reshape(-1, 3), (90, 60, 60), 61, 2).reshape(u.shape)
    d = (np.abs(p[..., 1] + 98) - 52 * plump + crease * plump) * 0.7
    d = np.maximum(d, np.maximum(u - 1, w - 1) * 170)
    d = np.maximum(d, PAD - 4 - p[..., 1])
    d = carve(d, F.head(p - HEAD_AT) - 3, 26)
    v, f, n, ao = surface(d, box, keep_largest=True)
    fig.add('pillow', v, f, n, '#d6e0e4', 0.92, ao=ao, grain=0.3, tile=60, simplify=1.0)


# The two openings in the groin drape, as (x, z, radius across, radius along).
OPENINGS = ((-90, -418, 56, 66), (102, -436, 58, 86))


def opening(x, z):
    """Distance-like value to the nearest opening: negative inside, and the nearest edge point."""
    best, ex, ez = np.full(x.shape, 1e3), x.copy(), z.copy()
    for cx, cz, rx, rz in OPENINGS:
        a, b = (x - cx) / rx, (z - cz) / rz
        r = np.maximum(np.hypot(a, b), 1e-6)
        d = (r - 1) * min(rx, rz)
        near = d < best
        best, ex, ez = np.where(near, d, best), np.where(near, cx + a / r * rx, ex), np.where(near, cz + b / r * rz, ez)
    return best, ex, ez


def rest_height(X, Z, under, h=5.0):
    top = np.full(X.shape, PAD)
    for y in np.arange(PAD, 160, 4.0):
        p = np.stack([X, np.full(X.shape, y), Z], -1).astype(np.float32)
        top = np.where(under(p) < 0, y + 4, top)
    return top


def sheet_mesh(p):
    du, dv = np.gradient(p, axis=0), np.gradient(p, axis=1)
    n = np.cross(dv, du)
    n /= np.maximum(np.linalg.norm(n, axis=2, keepdims=True), 1e-9)
    n *= np.sign(np.median(n[..., 1]))
    at = np.arange(p.shape[0] * p.shape[1]).reshape(p.shape[:2])
    a, b, c, d = at[:-1, :-1].ravel(), at[1:, :-1].ravel(), at[1:, 1:].ravel(), at[:-1, 1:].ravel()
    return np.concatenate([np.stack([a, b, c], 1), np.stack([a, c, d], 1)]), n


def cloth_colour(p, base, deep, sigma=5):
    hollow = np.clip((ndi.gaussian_filter(p[..., 1], sigma) - p[..., 1]) / 12, 0, 1)
    return T.mix(base, deep, hollow.ravel() * 0.9)


def bedclothes(fig):
    """A blanket from the chest to past the feet, and a fenestrated drape over both groins."""
    h = 5.0
    x, z = np.arange(-760, 760 + h, h), np.arange(-1385, 92 + h, h)
    X, Z = np.meshgrid(x, z, indexing='ij')

    def under(p):
        m = mirrored(p)
        feet = join(ellipsoid(m, (108, -100, -1214), (40, 44, 52)), ellipsoid(m, (116, -20, -1262), (44, 84, 40)), 40)
        return np.minimum(lower_body(p), feet)

    top = rest_height(X, Z, under)
    # Cloth spans hollows instead of following them, and leaves every height at a limited slope: a
    # gentler one over the toes, which it bridges.
    top = ndi.grey_closing(top, size=(19, 33))
    toes = np.where(Z < -1120, ndi.grey_closing(top, size=(61, 1)), PAD)
    k = np.arange(-34, 35)
    reach = np.hypot(*np.meshgrid(k, k, indexing='ij')) * h
    hung = np.maximum(ndi.grey_dilation(top, structure=-reach * 1.25), ndi.grey_dilation(toes, structure=-reach * 0.62))
    lie = ndi.gaussian_filter(hung, (4, 5))
    lie = np.maximum(lie, ndi.gaussian_filter(top, 1.5)) + 6
    q = np.stack([X.ravel(), np.zeros(X.size), Z.ravel()], 1)
    swell = lambda scale, seed, octaves=2: T.noise(q, scale, seed, octaves).reshape(X.shape)  # noqa: E731
    drawn = np.exp(-(((np.abs(X) - 250) / 90) ** 2))  # folds gather beside the trunk and legs
    lie = lie + 5 * swell((80, 50, 240), 21) + 2.4 * swell((34, 30, 90), 23) + drawn * 8 * swell((30, 40, 340), 25)
    lie = np.maximum(lie, PAD + 3 + 1.5 * swell((90, 50, 90), 24))
    edge = 590.0
    fall = np.maximum(np.abs(X) - edge, 0)
    rim = np.where(X > 0, lie[np.searchsorted(x, edge)][None, :], lie[np.searchsorted(x, -edge)][None, :])
    pleat = 9 * np.sin(Z / 38 + 1.8 * swell((400, 50, 150), 27)) * smoothstep(0, 90, fall)
    px = np.sign(X) * (np.minimum(np.abs(X), edge) + np.where(fall > 0, 7 + pleat, 0))
    py = np.where(fall > 0, rim - fall * 0.95, lie)
    pz = Z + 5 * swell((60, 50, 60), 31) * (Z > 0)
    p = np.stack([ndi.gaussian_filter(px, (1.2, 0)), ndi.gaussian_filter(py, (1.4, 0.6)), pz], -1)
    faces, n = sheet_mesh(p)
    # The drape covers this part of the blanket.
    c = p.reshape(-1, 3)[faces].mean(1)
    hidden = (np.abs(c[:, 0]) < 232) & (c[:, 2] < -318) & (c[:, 2] > -562)
    fig.add('blanket', p.reshape(-1, 3), faces[~hidden], n.reshape(-1, 3), cloth_colour(p, '#a9c0ca', '#6d8995'), 0.94, grain=0.4, tile=50, two_sided=True, simplify=0.6)
    # Its upper hem, folded back.
    fold = p[:, -18:, :] + n[:, -18:, :] * np.interp(np.arange(18), [0, 1, 15, 17], [3.5, 5, 6, 4])[None, :, None]
    ff, fn = sheet_mesh(fold)
    fig.add('blanket_hem', fold.reshape(-1, 3), ff, fn.reshape(-1, 3), cloth_colour(fold, '#d3dfe4', '#93a7b0'), 0.94, grain=0.4, tile=50, two_sided=True, simplify=0.6)

    h = 4.0
    x, z = np.arange(-262, 262 + h, h), np.arange(-592, -288 + h, h)
    dx, dz = np.meshgrid(x, z, indexing='ij')
    base = ndi.map_coordinates(lie, [(dx + 760) / 5, (dz + 1385) / 5], order=1)
    skin = rest_height(dx, dz, body)
    d, ex, ez = opening(dx, dz)
    # Close to an opening the drape is stuck down to the skin; elsewhere it lies on the blanket.
    stuck = 1 - smoothstep(6, 34, d)
    y = (base + 6) * (1 - stuck) + (ndi.gaussian_filter(skin, 1.5) + 4.5) * stuck
    q = np.stack([dx.ravel(), np.zeros(dx.size), dz.ravel()], 1)
    y = y + (1 - stuck) * (2.2 * T.noise(q, (50, 50, 80), 35, 2).reshape(dx.shape) + 1.4 * np.maximum(0, 1 - np.minimum(np.abs(dx % 131 - 65), np.abs((dz + 20) % 150 - 75)) / 5))
    snap = np.abs(d) < h * 0.75
    p = np.stack([np.where(snap, ex, dx), y, np.where(snap, ez, dz)], -1)
    faces, n = sheet_mesh(np.stack([dx, ndi.gaussian_filter(y, 0.8), dz], -1))
    flat = p.reshape(-1, 3)
    solid = np.maximum(opening(flat[:, 0], flat[:, 2])[0], np.where(snap.ravel(), 0, -1e3))[faces].min(1) > -0.5
    fig.add('sterile_drape', flat, faces[solid], n.reshape(-1, 3), cloth_colour(p, '#3f86ad', '#28607f'), 0.85, grain=0.25, tile=40, two_sided=True, simplify=0.3)

    # The adhesive border around each opening, its inner edge on the skin.
    rims = []
    for cx, cz, rx, rz in OPENINGS:
        a = np.linspace(0, 2 * np.pi, 97)
        r = np.array([-1.5, 0, 5, 10, 15, 16])
        rx_, rz_ = cx + np.cos(a)[:, None] * (rx + r), cz + np.sin(a)[:, None] * (rz + r)
        ry = ndi.map_coordinates(ndi.gaussian_filter(y, 1), [(rx_ + 262) / h, (rz_ + 592) / h], order=1) + np.array([-3, 1.2, 1.6, 1.6, 1.2, -1])
        ring = np.stack([rx_, ry, rz_], -1)
        rf, rn = sheet_mesh(ring)
        rims.append((ring.reshape(-1, 3), rf, rn.reshape(-1, 3)))
    fig.add('drape_border', *joined(*rims), '#d3e4ea', 0.5, two_sided=True, simplify=0.1)

    for name, x0, z0 in (('vein', *VEIN), ('artery', *ARTERY), ('perfusion', *PERFUSION)):
        i, j = np.searchsorted(x, x0), np.searchsorted(z, z0)
        print(f'skin at {name}: local y {(skin[i, j] + LIFT) / 1000:.3f}, z {(-z0 - SHIFT) / 1000:.3f}')
    for x0 in (60, 105, 150):
        print(f'drape at x {x0}:', [f'{(-(zz) - SHIFT) / 1000:.2f}:{(y[np.searchsorted(x, x0), np.searchsorted(z, zz)] + LIFT) / 1000:.3f}' for zz in (-500, -540, -580)])


# ------------------------------------------------------------------ the bed and the cart, world mm

FLOOR, DECK = -1000.0, -720.0
WHITE, GREY, DARK, TRIM = '#e6ebec', '#a9b5ba', '#2b3338', '#4f7f96'


def block(centre, half, r, n=7):
    """A box with rounded edges and exact normals."""
    centre, half = np.array(centre, float), np.array(half, float)
    r = min(r, half.min() * 0.999)
    a = np.linspace(0, np.pi / 2, n)
    parts = []
    for axis in range(3):
        for sign in (-1, 1):
            u, w = (axis + 1) % 3, (axis + 2) % 3
            t = np.concatenate([-np.tan(a[::-1] / 2), np.tan(a / 2)])  # sphere patch, split at the flat
            s = np.concatenate([-np.ones(n), np.ones(n)])
            A, B = np.meshgrid(np.arange(2 * n), np.arange(2 * n), indexing='ij')
            m = np.zeros((2 * n, 2 * n, 3))
            m[..., axis], m[..., u], m[..., w] = sign, t[A], t[B]
            m /= np.linalg.norm(m, axis=-1, keepdims=True)
            core = np.zeros_like(m)
            core[..., axis], core[..., u], core[..., w] = sign, s[A], s[B]
            v = centre + core * (half - r) + m * r
            at = (A * 2 * n + B)
            f = np.concatenate([np.stack([at[:-1, :-1], at[1:, :-1], at[1:, 1:]], -1).reshape(-1, 3), np.stack([at[:-1, :-1], at[1:, 1:], at[:-1, 1:]], -1).reshape(-1, 3)])
            parts.append((v.reshape(-1, 3), f, m.reshape(-1, 3)))
    return joined(*parts)


def turned(at, axis, profile, spokes=36):
    """A turned part: (distance along the axis, radius) pairs, with crisp edges."""
    at, axis = np.array(at, float), np.array(axis, float)
    u = np.cross(axis, [0.3, 0.5, 0.8])
    u /= np.linalg.norm(u)
    w = np.cross(axis, u)
    a = np.linspace(0, 2 * np.pi, spokes, endpoint=False)
    ring = np.cos(a)[:, None] * u + np.sin(a)[:, None] * w
    parts = []
    for (s0, r0), (s1, r1) in zip(profile[:-1], profile[1:]):
        v = np.concatenate([at + axis * s0 + ring * r0, at + axis * s1 + ring * r1])
        m = ring * (s1 - s0) - axis * (r1 - r0)
        m /= np.linalg.norm(m, axis=1, keepdims=True)
        k = np.arange(spokes)
        j = (k + 1) % spokes
        parts.append((v, np.concatenate([np.stack([k, j, k + spokes], 1), np.stack([j, j + spokes, k + spokes], 1)]), np.concatenate([m, m])))
    return joined(*parts)


def bar(a, b, r):
    a, b = np.array(a, float), np.array(b, float)
    length = np.linalg.norm(b - a)
    return turned(a, (b - a) / length, [(0, 0), (0, r), (length, r), (length, 0)], 20)


def pipe(points, r, bend=50, spokes=14):
    """Straight tubing with rounded corners."""
    q = [np.array(p, float) for p in points]
    path = [q[0]]
    for a, b, c in zip(q[:-2], q[1:-1], q[2:]):
        k = min(bend, np.linalg.norm(b - a) / 2.01, np.linalg.norm(c - b) / 2.01)
        s, e = b + (a - b) / np.linalg.norm(a - b) * k, b + (c - b) / np.linalg.norm(c - b) * k
        path += [(1 - t) ** 2 * s + 2 * t * (1 - t) * b + t * t * e for t in np.linspace(0, 1, 7)]
    path.append(q[-1])
    dense = [path[0]]
    for a, b in zip(path[:-1], path[1:]):
        m = max(int(np.linalg.norm(b - a) / 60), 1)
        dense += [a + (b - a) * (i + 1) / m for i in range(m)]
    return sweep(dense, r, spokes, 14)


def caster(x, z, r=58):
    tyre = turned((x - 17, FLOOR + r, z), (1, 0, 0), [(0, r * 0.62), (0, r - 6), (6, r), (28, r), (34, r - 6), (34, r * 0.62)])
    hub = turned((x - 19, FLOOR + r, z), (1, 0, 0), [(0, 0), (0, r * 0.62), (38, r * 0.62), (38, 0)])
    fork = joined(block((x, FLOOR + 2 * r + 8, z), (30, 8, 34), 6), block((x - 25, FLOOR + 1.35 * r, z), (4, r * 0.72, 20), 3), block((x + 25, FLOOR + 1.35 * r, z), (4, r * 0.72, 20), 3))
    return tyre, joined(hub, fork)


def rail(x, z0, z1, top, height=330):
    """A side rail: a tube frame with rounded corners around three bars."""
    r, low = 60, top - height
    corner = lambda y, z, a0: [(x, y + r * np.sin(t), z + r * np.cos(t)) for t in a0 + np.linspace(0, np.pi / 2, 6)]  # noqa: E731
    path = [*corner(top - r, z1 - r, 0), *corner(top - r, z0 + r, np.pi / 2), *corner(low + r, z0 + r, np.pi), *corner(low + r, z1 - r, 1.5 * np.pi)]
    loop = sweep([*path, path[0]], 15, 14, 10)
    return joined(loop, *[bar((x, low + height * k, z0 + 6), (x, low + height * k, z1 - 6), 8) for k in (0.27, 0.5, 0.73)])


def furniture(out):
    fig = F.Figure()
    cx, cz = -1350, -300
    fig.add('mattress', *block((cx, -560, cz), (540, 65, 990), 42), '#b9c9cf', 0.85, grain=0.3, tile=60, simplify=0.1)
    fig.add('bed_deck', *joined(block((cx, -648, cz), (556, 22, 1004), 16), block((cx, -845, cz), (330, 42, 640), 34)), WHITE, 0.45, simplify=0.1)
    steel = [block((cx + s * 330, -880, cz), (26, 22, 940), 12) for s in (-1, 1)]
    steel += [block((cx, -880, cz + k), (330, 20, 26), 12) for k in (-880, 880)]
    steel += [bar((cx + s * 200, -850, cz + k), (cx + s * 200, -650, cz + k * 0.72), 30) for s in (-1, 1) for k in (-560, 560)]
    rubber = []
    for s in (-1, 1):
        for k in (-880, 880):
            tyre, metal = caster(cx + s * 400, cz + k)
            rubber.append(tyre), steel.append(metal)
    # Rails up on the far side; down on the side the tubing leaves by.
    rails = [rail(cx - 585, -1180, -520, -250), rail(cx - 585, -440, 240, -250), rail(cx + 585, -1180, -520, -545), rail(cx + 585, -440, 240, -545)]
    boards = [block((cx, -425, cz - 1030), (500, 235, 17), 16), block((cx, -520, cz + 1026), (500, 120, 17), 16)]
    trim = [block((cx, -415, cz - 1011), (400, 150, 6), 5), block((cx, -515, cz + 1044), (400, 66, 6), 5)]
    grips = [pipe([(cx - 380, -300, cz - 1030), (cx - 380, -140, cz - 1030), (cx + 380, -140, cz - 1030), (cx + 380, -300, cz - 1030)], 14)]

    # The cart carries the console and the blender, so its deck shares the console's yaw.
    yaw, at = -0.35, np.array([1170, 0, 560])
    spin = np.array([[np.cos(yaw), 0, np.sin(yaw)], [0, 1, 0], [-np.sin(yaw), 0, np.cos(yaw)]])
    place = lambda part: (part[0] @ spin.T + at, part[1], part[2] @ spin.T)  # noqa: E731
    fig.add('cart_deck', *place(joined(block((240, DECK - 14, 10), (640, 14, 425), 13), block((240, -885, 10), (590, 10, 375), 9))), '#7d8f96', 0.4, simplify=0.1)
    posts = [bar((240 + s * 580, -905, 10 + k * 365), (240 + s * 580, DECK - 16, 10 + k * 365), 16) for s in (-1, 1) for k in (-1, 1)]
    for s in (-1, 1):
        for k in (-1, 1):
            tyre, metal = caster(240 + s * 560, 10 + k * 345, 40)
            rubber.append(place(tyre)), posts.append(metal)
    fig.add('steel', *joined(*steel, *rails, *grips, *[place(p) for p in posts]), GREY, 0.32, metal=0.55, simplify=0.1)
    fig.add('boards', *joined(*boards), WHITE, 0.45, simplify=0.1)
    fig.add('board_trim', *joined(*trim), TRIM, 0.5, simplify=0.1)
    fig.add('rubber', *joined(*rubber), DARK, 0.8, simplify=0.1)
    fig.glb.save(out / 'furniture.glb')


if __name__ == '__main__':
    out = Path(sys.argv[1])
    out.mkdir(parents=True, exist_ok=True)
    for build in (patient, furniture):
        if len(sys.argv) < 3 or build.__name__ in sys.argv[2:]:
            build(out)
