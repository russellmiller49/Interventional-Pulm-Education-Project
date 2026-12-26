"""A patient with a return electrode, and the paths of electrosurgical current through the body.

  python3 scripts/thermal-ablation/body_current.py <work folder> <output folder>

The figure is drawn as signed-distance fields around the chest anatomy of the imaging suite. The
current is calculated, not drawn: the body is cut into 7 mm cells with the conductivity of fat,
muscle, lung, heart and bone at about 350 kHz, a unit current enters at a tumor in the left main
bronchus and leaves through the pad, and the potential is solved in between. The lines follow the
current; each carries about the same share. The model is a teaching aid: one body, one tumor site,
no skin, vessels only as part of the heart.

Frame while working: x = patient's left, y = anterior, z = superior, mm. The files are written as
x = left, y = superior, z = anterior.
"""

import importlib.util
import json
import sys
from pathlib import Path

import numpy as np
from scipy import ndimage as ndi
from scipy.sparse import coo_matrix, diags
from scipy.sparse.linalg import cg

ROOT = Path(__file__).resolve().parents[2]
sys.path[:0] = [str(ROOT / 'scripts/anatomy-models')]
from glb import Glb  # noqa: E402
import tissue as T  # noqa: E402

spec = importlib.util.spec_from_file_location('figures', ROOT / 'scripts/peripheral-imaging/build-suite-figures.py')
F = importlib.util.module_from_spec(spec)
spec.loader.exec_module(F)

WORK, OUT = Path(sys.argv[1]), Path(sys.argv[2])
HEAD_AT = np.array([0, -18, 398], np.float32)
TRUNK = [  # z, half-width, back, front
    (-565, 158, -120, 48), (-520, 186, -150, 74), (-470, 190, -158, 92), (-410, 182, -152, 102), (-345, 168, -140, 108),
    (-270, 164, -138, 114), (-180, 178, -150, 126), (-70, 192, -160, 138), (30, 194, -162, 138), (105, 190, -160, 124),
    (155, 172, -150, 102), (190, 128, -132, 74),
]  # fmt: skip

# Tumor in the left main bronchus, and a defibrillator in the left chest with its lead.
TIP = np.array([17.0, -31.0, 21.0])
CAN = np.array([100.0, 118.0, 92.0])
LEAD = [(88, 104, 118), (74, 72, 136), (44, 30, 128), (6, 6, 112), (-16, 2, 74), (-20, 12, 22), (-12, 34, -16), (14, 54, -38), (44, 60, -44), (58, 60, -45)]

# Conductivity at about 350 kHz, S/m (rounded).
SIGMA = dict(fat=0.045, muscle=0.36, lung=0.12, heart=0.45, bone=0.03)


def trunk(p):
    x = np.abs(p[..., 0])
    m = np.stack([x, p[..., 1], p[..., 2]], -1)
    d = F.loft(p, TRUNK, 2, 0, 1, 2.3, 3.0)
    d = F.join(d, F.ellipsoid(m, (78, 92, 40), (80, 46, 66)), 46)  # pectoral
    d = F.join(d, F.ellipsoid(m, (78, -112, -470), (74, 62, 84)), 40)  # buttock
    d = F.join(d, F.cone(m, (54, -52, 214), (172, -44, 164), 48, 50), 46)  # trapezius to shoulder
    d = F.join(d, F.cone(m, (20, 58, 172), (150, 8, 190), 8, 7), 34)  # clavicle
    d = F.join(d, F.chain(p, [((0, -42, 318), 57), ((0, -54, 250), 57), ((0, -62, 190), 68)], 20), 36)
    leg = F.chain(m, [((98, -34, -520), 88), ((94, -30, -700), 77), ((86, -26, -930), 58)], 24)
    d = F.join(d, leg, 26)
    arm = F.chain(m, [((206, -44, 158), 51), ((240, -74, 10), 43), ((258, -86, -130), 38), ((268, -80, -230), 39), ((276, -62, -400), 27)], 20)
    arm = F.join(arm, F.ellipsoid(m, (278, -56, -462), (22, 40, 62)), 20)
    return F.join(d, arm, 20)


def body(p):
    return F.join(trunk(p), F.head(p - HEAD_AT), 26)


def sdf(name):
    d = np.load(WORK / 'sdf' / f'{name}.npz')
    f, o = d['f'].astype(np.float32), d['origin']
    h = np.broadcast_to(d['h'], 3)
    return lambda p: ndi.map_coordinates(f, ((p - o) / h).reshape(-1, 3).T, order=1, mode='constant', cval=9.0).reshape(p.shape[:-1])


# ------------------------------------------------------------------ the current

H = 7.0
LO, HI = np.array([-330.0, -186.0, -940.0]), np.array([330.0, 172.0, 516.0])
p, lo, _ = F.grid(LO, HI, H)
p = p.astype(np.float32)
skin = body(p)
sigma = np.where(skin < -11, SIGMA['muscle'], SIGMA['fat'])
sigma[(sdf('lungs')(p) < 0) & (skin < -11)] = SIGMA['lung']
sigma[(sdf('heart')(p) < 0) | (sdf('arteries')(p) < 0) | (sdf('veins')(p) < 0)] = SIGMA['heart']
sigma[sdf('bones')(p) < 0] = SIGMA['bone']
inside = skin < 0
sigma[~inside] = 0
print('cells', int(inside.sum()), 'litres', round(float(inside.sum()) * H**3 / 1e6, 1))

number = -np.ones(inside.shape, np.int64)
number[inside] = np.arange(inside.sum())
rows, cols, vals = [], [], []
for axis in range(3):
    a = [slice(None)] * 3
    b = [slice(None)] * 3
    a[axis], b[axis] = slice(None, -1), slice(1, None)
    a, b = tuple(a), tuple(b)
    both = inside[a] & inside[b]
    g = 2 * sigma[a][both] * sigma[b][both] / (sigma[a][both] + sigma[b][both]) * (H * 1e-3)
    i, j = number[a][both], number[b][both]
    rows += [i, j]
    cols += [j, i]
    vals += [g, g]
N = int(inside.sum())
G = coo_matrix((np.concatenate(vals), (np.concatenate(rows), np.concatenate(cols))), shape=(N, N)).tocsr()
LAPLACE = diags(np.asarray(G.sum(1)).ravel()) - G
centers = p[inside]
depth = -skin[inside]


def source():
    r = np.linalg.norm(centers - TIP, axis=1)
    near = np.argsort(r)[:8]
    w = 1 / np.maximum(r[near], 1)
    q = np.zeros(N)
    q[near] = w / w.sum()
    return q


# Middle of each pad on the skin, the way the skin faces there, and the long axis of the pad.
# The long edge faces the chest, as the makers of the pads ask.
PADS = {
    'thigh-right': dict(at=(-112, 60, -690), out=(-0.45, 0.9, 0), long=(0.9, 0.45, 0)),
    'thigh-left': dict(at=(112, 60, -690), out=(0.45, 0.9, 0), long=(-0.9, 0.45, 0)),
    'back-right': dict(at=(-96, -170, 96), out=(0, -1, 0), long=(0, 0, 1)),
    'back-left': dict(at=(96, -170, 96), out=(0, -1, 0), long=(0, 0, 1)),
    'buttock-right': dict(at=(-86, -176, -470), out=(0, -1, 0), long=(1, 0, 0)),
}
LONG, WIDE = 82.0, 62.0  # half-lengths, mm: about 200 cm²


def frame(pad):
    n = np.array(pad['out'], float)
    n /= np.linalg.norm(n)
    u = np.array(pad['long'], float)
    u -= n * (u @ n)
    u /= np.linalg.norm(u)
    return n, u, np.cross(n, u)


def patch(pad, keep=1.0):
    """Skin cells under the pad. `keep` is the share of its length that still touches."""
    n, u, w = frame(pad)
    q = centers - np.array(pad['at'], float)
    a, b, c = q @ u, q @ w, q @ n
    return (np.abs(b) < WIDE) & (a < LONG) & (a > LONG - 2 * LONG * keep) & (np.abs(c) < 70) & (depth < H * 1.05)


def solve(pad, keep=1.0):
    sink = patch(pad, keep)
    g = np.where(sink, 6.0, 0.0)  # gel couples each skin cell to the pad, siemens
    A = (LAPLACE + diags(g)).tocsr()
    M = diags(1 / A.diagonal())
    phi, info = cg(A, source(), rtol=1e-7, maxiter=20000, M=M)
    assert info == 0
    return phi, g * phi, sink  # volts per ampere, share of the current leaving through each cell


field_index = np.array(np.where(inside)).T


def volume(phi):
    v = np.zeros(inside.shape)
    v[inside] = phi
    # Extend past the skin so that the gradient beside it stays along the skin.
    _, near = ndi.distance_transform_edt(~inside, return_indices=True)
    return v[tuple(near)]


def trace(v, count=72, step=3.0):
    grad = [ndi.gaussian_filter(g, 0.6) for g in np.gradient(v, H)]
    k = np.arange(count) + 0.5
    a, z = np.pi * (1 + 5**0.5) * k, 1 - 2 * k / count
    starts = TIP + 13 * np.stack([np.sqrt(1 - z * z) * np.cos(a), np.sqrt(1 - z * z) * np.sin(a), z], 1)
    lines = []
    for q in starts:
        path = [TIP + (q - TIP) * 0.25, q.copy()]
        for _ in range(900):
            def slope(x):
                g = np.array([ndi.map_coordinates(c, ((x - lo) / H)[:, None], order=1, mode='nearest')[0] for c in grad])
                return -g / (np.linalg.norm(g) + 1e-12)
            mid = q + slope(q) * step / 2
            q = q + slope(mid) * step
            s = ndi.map_coordinates(skin, ((q - lo) / H)[:, None], order=1, mode='nearest')[0]
            path.append(q.copy())
            if s > -1.5:
                break
        path = np.array(path)
        t = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(path, axis=0), axis=1))])
        s = np.linspace(0, t[-1], 56)
        lines.append(np.stack([np.interp(s, t, path[:, c]) for c in range(3)], 1))
    return np.array(lines)


def at(v, q):
    return float(ndi.map_coordinates(v, ((np.array(q, float) - lo) / H)[:, None], order=1, mode='nearest')[0])


def view(q):
    """Working frame to the frame of the files."""
    q = np.asarray(q)
    return q[..., [0, 2, 1]]


def spread(pad, leaving, sink):
    """Current density over the pad, relative to an even spread, on a 7 mm grid (rows along it).

    The skin is made of cells, so neighbors are averaged where the pad touches.
    """
    n, u, w = frame(pad)
    q = centers[sink] - np.array(pad['at'], float)
    a = np.floor((q @ u + LONG) / H).astype(int)
    b = np.floor((q @ w + WIDE) / H).astype(int)
    grid = np.zeros((int(2 * LONG / H) + 1, int(2 * WIDE / H) + 1))
    np.add.at(grid, (np.clip(a, 0, grid.shape[0] - 1), np.clip(b, 0, grid.shape[1] - 1)), leaving[sink])
    touches = np.zeros_like(grid)
    rows = np.flatnonzero(grid.sum(1))
    touches[rows.min() : rows.max() + 1] = 1
    soft = ndi.gaussian_filter(grid, 1.6) / np.maximum(ndi.gaussian_filter(touches, 1.6), 1e-6)
    return soft * touches


result = {}
for name, pad in PADS.items():
    phi, leaving, sink = solve(pad)
    v = volume(phi)
    lines = trace(v)
    tip, ring, can = np.array(LEAD[-1], float), np.array(LEAD[-2], float), CAN
    ring = tip + (ring - tip) / np.linalg.norm(ring - tip) * 12
    n, u, w = frame(pad)
    result[name] = dict(
        lines=np.round(view(lines)).astype(int).reshape(len(lines), -1).tolist(),
        ohms=round(float(phi @ source()), 1),
        # Volts per ampere between the electrodes of the lead: what the device would sense.
        near=round(abs(at(v, tip) - at(v, ring)), 3),
        far=round(abs(at(v, tip) - at(v, can)), 3),
        middle=np.round(view(np.array(pad['at'], float)), 1).tolist(),
        out=np.round(view(n), 3).tolist(),
        long=np.round(view(u), 3).tolist(),
    )
    print(name, 'ohm', result[name]['ohms'], 'tip-ring', result[name]['near'], 'tip-can', result[name]['far'], 'pad cells', int(sink.sum()))

pads = {}
for keep in (1.0, 0.5, 0.25):
    pad = PADS['thigh-right']
    phi, leaving, sink = solve(pad, keep)
    grid = spread(pad, leaving, sink)
    even = 1 / patch(pad, 1.0).sum()
    pads[str(keep)] = np.round(grid / even, 2).tolist()
    print('pad', keep, 'highest', round(float(grid.max() / even), 1), 'mean', round(float(grid[grid > 0].mean() / even), 2))

data = dict(
    tumor=view(TIP).tolist(),
    can=view(CAN).tolist(),
    lead=view(np.array(LEAD, float)).tolist(),
    pad=dict(length=2 * LONG, width=2 * WIDE, density=pads),
    sites=result,
)
OUT.mkdir(parents=True, exist_ok=True)
(OUT / 'currents.json').write_text(json.dumps(data, separators=(',', ':')))

# ------------------------------------------------------------------ the figure

fig = Glb()


def write(name, v, faces, n, colour, rough, opacity=1.0, simplify=1.0):
    v, n = view(v), view(n)
    turned = np.einsum('ij,ij->i', np.cross(v[faces[:, 1]] - v[faces[:, 0]], v[faces[:, 2]] - v[faces[:, 0]]), n[faces].mean(1))
    faces = np.where((turned < 0)[:, None], faces[:, ::-1], faces)
    c = np.tile(T.rgb(colour), (len(v), 1))
    fig.add(name, v, faces, n, c, swatch='#cccccc', roughness=rough, opacity=opacity, simplify_mm=simplify)
    print(name, len(faces))


box = F.grid((-312, -190, -930), (312, 176, 512), 4.5)
v, faces, n, _ = F.surface(body(box[0]), box, keep_largest=True)
write('skin', v, faces, n, '#e2b69c', 0.5, simplify=0.8)

from surface import vertex_normals  # noqa: E402

for name, colour, rough in (('lungs', '#d99a94', 0.6), ('heart', '#a8362f', 0.45), ('bones', '#e9dfca', 0.6), ('airways', '#d8c0b0', 0.5)):
    m = np.load(WORK / 'mesh' / f'{name}.npz')
    v, faces = m['v'].astype(float), m['faces']
    used, back = np.unique(faces, return_inverse=True)
    v, faces = v[used], back.reshape(-1, 3)
    write(name, v, faces, vertex_normals(v, faces), colour, rough, simplify=0.8 if name != 'airways' else 0.5)
fig.save(WORK / 'body.glb')
