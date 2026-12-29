"""Patient anatomy for the pleural ultrasound simulator, on one working grid.

Reads the CT and its Slicer segmentation in place from Local-Data and returns label masks for the
chest wall (which does not move with breathing) and for everything inside it (which does).

Ribs, costal cartilage, fat and muscle come from the CT itself: the segmentation's "bone" segment
holds only the scapulae, clavicles and sternum, and its "thoracic cavity" segment runs through the
ribs, so neither is used for the wall.
"""

from __future__ import annotations

import os
import pickle
from concurrent.futures import ThreadPoolExecutor
from dataclasses import dataclass, field
from pathlib import Path

import nrrd
import numpy as np
from scipy import ndimage as ndi

LOCAL_DATA = Path(
    os.environ.get(
        "IP_LOCAL_DATA", "/Users/russellmiller/Projects/Interventional-Pulm-Local-Data"
    )
)
SOURCE = LOCAL_DATA / "raw-assets" / "pleural-effusion-simulation"
CT_FILE = SOURCE / "19_CT_HR.nii"
SEG_FILE = SOURCE / "19_CT_HR segmentation_final.seg.nrrd"

STRIDE = (2, 2, 3)
SOURCE_SPACING = np.array([0.73828101158142079, 0.73828101158142079, 0.49924901127815241])
SOURCE_ORIGIN = np.array([-173.63099670410156, -387.63101196289057, -509.39924290776241])

# (layer, value) in the segmentation -> name.
SEGMENTS = {
    "spleen": [(0, 1)],
    "kidney": [(0, 2), (0, 3)],
    "gallbladder": [(0, 4)],
    "girdle_bone": [(0, 5)],
    "back_muscle": [(0, 6)],
    "stomach": [(0, 71)],
    "esophagus": [(0, 73)],
    "pancreas": [(0, 75)],
    "lung_left": [(0, 76), (2, 1)],
    "lung_right": [(0, 78), (0, 79), (2, 2)],
    "spine": [(0, 82)],
    "aorta": [(0, 83)],
    "cava": [(0, 84), (0, 87)],
    "portal": [(0, 86)],
    "liver": [(1, 1)],
    "airway": [(1, 2)],
    "heart": [(1, 4)],
    "pulmonary_vessel": [(3, 1), (4, 1)],
    "fluid_left": [(3, 2)],
    "fluid_right": [(3, 3)],
    "diaphragm": [(4, 2)],
}


@dataclass
class Anatomy:
    spacing: np.ndarray
    origin: np.ndarray
    ct: np.ndarray
    masks: dict[str, np.ndarray] = field(default_factory=dict)

    @property
    def shape(self):
        return self.ct.shape

    def world_z(self) -> np.ndarray:
        return self.origin[2] + self.spacing[2] * np.arange(self.shape[2])


def block_mean(a: np.ndarray, stride=STRIDE) -> np.ndarray:
    sx, sy, sz = stride
    nx, ny, nz = (n // s for n, s in zip(a.shape, stride))
    a = a[: nx * sx, : ny * sy, : nz * sz].astype(np.float32)
    return a.reshape(nx, sx, ny, sy, nz, sz).mean(axis=(1, 3, 5))


def largest(mask: np.ndarray, keep: int = 1) -> np.ndarray:
    labels, count = ndi.label(mask)
    if count <= keep:
        return mask
    sizes = np.bincount(labels.ravel())
    sizes[0] = 0
    return np.isin(labels, np.argsort(sizes)[::-1][:keep])


def drop_small(mask: np.ndarray, voxels: int) -> np.ndarray:
    labels, _ = ndi.label(mask)
    sizes = np.bincount(labels.ravel())
    sizes[0] = 0
    return (sizes >= voxels)[labels]


def box(mask: np.ndarray, spacing, margin_mm: float):
    index = []
    for axis in range(3):
        other = tuple(i for i in range(3) if i != axis)
        hit = np.flatnonzero(mask.any(axis=other))
        pad = int(np.ceil(margin_mm / spacing[axis])) + 1
        index.append(slice(max(0, hit[0] - pad), min(mask.shape[axis], hit[-1] + pad + 1)))
    return tuple(index)


def distance(mask: np.ndarray, spacing, limit: float | None = None) -> np.ndarray:
    """Distance (mm) from every voxel outside `mask` to it; zero inside.

    With `limit`, only the box within that distance is measured; the rest reads as far away.
    """
    if limit is None:
        return ndi.distance_transform_edt(~mask, sampling=spacing).astype(np.float32)
    out = np.full(mask.shape, 1e4, np.float32)
    if mask.any():
        sub = box(mask, spacing, limit)
        out[sub] = ndi.distance_transform_edt(~mask[sub], sampling=spacing)
    return out


def together(*jobs):
    """Run independent steps on separate cores (scipy releases the interpreter lock)."""
    with ThreadPoolExecutor(len(jobs)) as pool:
        return [f.result() for f in [pool.submit(job) for job in jobs]]


def smooth(mask: np.ndarray, sigma: float) -> np.ndarray:
    return ndi.gaussian_filter(mask.astype(np.float32), sigma) > 0.5


def close(mask: np.ndarray, mm: float, spacing) -> np.ndarray:
    sub = box(mask, spacing, 2 * mm)
    grown = ndi.distance_transform_edt(~mask[sub], sampling=spacing) <= mm
    # Edges of the scan are not edges of the anatomy: repeat them before eroding.
    padded = np.pad(grown, 12, mode="edge")
    eroded = ndi.distance_transform_edt(padded, sampling=spacing) > mm
    out = np.zeros_like(mask)
    out[sub] = eroded[12:-12, 12:-12, 12:-12]
    return out | mask


def fill_slices(mask: np.ndarray, axis: int) -> np.ndarray:
    out = mask.copy()
    for i in range(mask.shape[axis]):
        index = [slice(None)] * 3
        index[axis] = i
        out[tuple(index)] = ndi.binary_fill_holes(mask[tuple(index)])
    return out


CROP_Y = slice(34, 246)


def load() -> Anatomy:
    ct = np.memmap(CT_FILE, dtype="<i2", mode="r", offset=352, shape=(666, 512, 512))
    seg, _ = nrrd.read(str(SEG_FILE))
    depth = seg.shape[3]
    # The CT starts one slice above the segmentation; both run left, posterior, superior.
    full = np.full((512, 512, depth), -1000, np.int16)
    full[:, :, 1:667] = np.transpose(ct, (2, 1, 0))
    # The first and last slices are missing from the CT: repeat their neighbors.
    full[:, :, 0] = full[:, :, 1]
    full[:, :, 667:] = full[:, :, 666:667]

    spacing = SOURCE_SPACING * STRIDE
    origin = SOURCE_ORIGIN + SOURCE_SPACING * (np.array(STRIDE) - 1) / 2
    origin[1] += spacing[1] * CROP_Y.start

    def segment(codes):
        mask = np.zeros(seg.shape[1:], bool)
        for layer, value in codes:
            mask |= seg[layer] == value
        return block_mean(mask)[:, CROP_Y] >= 0.5

    names = list(SEGMENTS)
    results = together(
        lambda: block_mean(full)[:, CROP_Y],
        lambda: block_mean(full > 190)[:, CROP_Y] >= 0.34,
        *[lambda codes=SEGMENTS[name]: segment(codes) for name in names],
    )
    anatomy = Anatomy(spacing, origin, results[0].copy())
    anatomy.masks["dense"] = results[1]
    anatomy.masks.update(zip(names, results[2:]))
    return anatomy


def build(cache: Path | None = None) -> Anatomy:
    if cache and cache.exists():
        a = pickle.loads(cache.read_bytes())
    else:
        a = load()
        if cache:
            cache.write_bytes(pickle.dumps(a, protocol=5))
    m, sp = a.masks, a.spacing
    ct, softer = together(
        lambda: ndi.gaussian_filter(a.ct, 0.7), lambda: ndi.gaussian_filter(a.ct, 1.3)
    )

    body = ndi.binary_opening(ct > -350, iterations=2)
    body = largest(fill_slices(largest(body), 2))
    m["body"] = body

    # ---- pleural spaces: aerated lung, the lobes and the effusion around them -------------------
    air = (ct < -400) & body

    def pleural_space(side: str, other: str) -> np.ndarray:
        lobes = m[f"lung_{side}"]
        near = distance(lobes, sp, 6) <= 5
        space = lobes | m[f"fluid_{side}"] | (air & near & ~m[f"lung_{other}"] & ~m["airway"])
        space = close(space, 4.5, sp) & ~m["heart"] & ~m["aorta"] & ~m["liver"] & ~m["spleen"]
        return largest(smooth(space, 0.9))

    m["pleural_left"], m["pleural_right"], skin_depth = together(
        lambda: pleural_space("left", "right"),
        lambda: pleural_space("right", "left"),
        lambda: depth_below_skin(body, sp),
    )
    m["pleural_left"] &= ~m["pleural_right"]
    pleural = m["pleural_left"] | m["pleural_right"]
    m["skin_depth"], m["pleural"] = skin_depth, pleural

    # ---- bone from the CT -------------------------------------------------------------------------
    organs = m["heart"] | m["aorta"] | m["liver"] | m["spleen"] | m["kidney"] | m["stomach"]
    organs |= m["airway"] | m["pancreas"] | m["pulmonary_vessel"] | m["esophagus"] | m["cava"]
    organs |= m["portal"] | m["gallbladder"]
    dense = (m["dense"] | m["girdle_bone"] | m["spine"]) & body
    dense &= ~(organs & ~m["spine"]) & ~ndi.binary_erosion(pleural, iterations=2)
    # Calcified aorta, bowel contrast and sternal wires are dense but not part of the skeleton.
    high = np.zeros_like(body)
    high[:, :, a.world_z() > -335] = True
    dense &= (skin_depth < 62) | high | m["spine"] | (distance(m["spine"], sp, 12) < 10)
    dense = drop_small(dense, 150)
    bone = close(dense, 3.4, sp)
    bone = fill_slices(fill_slices(fill_slices(bone, 0), 1), 2) & ~pleural & ~organs
    m["spine"] = (m["spine"] | (bone & (distance(m["spine"], sp, 9) < 5))) & ~pleural
    m["bone"] = bone & ~m["spine"]

    # ---- what moves with breathing: everything inside the wall --------------------------------------
    skeleton = m["bone"] | m["spine"]
    fat = (softer < -35) & body
    gas = (ct < -250) & body & ~pleural & (skin_depth > 24)
    thorax = close(pleural | m["heart"] | m["aorta"], 22, sp)
    inside = organs | pleural | (thorax & (skin_depth > 20)) | m["diaphragm"]
    inside &= ~skeleton
    # Fat inside the abdomen is cut off from fat under the skin by the ring of muscle.
    core = ndi.binary_erosion(fat, iterations=2) & (skin_depth > 18) & ~skeleton
    core[:, :, a.world_z() > -400] = False
    labels, _ = ndi.label(core)
    deep = labels[(skin_depth > 55) & core]
    belly = np.isin(labels, np.unique(deep[deep > 0]))
    belly = ndi.binary_dilation(belly, iterations=2) & fat & (skin_depth > 14)
    inside |= belly | gas
    inside = close(inside, 8, sp) & body & ~skeleton & (skin_depth > 9)
    inside = fill_slices(inside, 2) & ~skeleton
    inside = largest(smooth(inside, 0.9) | pleural) & ~skeleton
    m["inside"], m["fat"], m["gas"] = inside, fat, gas & inside

    # ---- costal cartilage: denser than muscle, in front ----------------------------------------------
    y = a.origin[1] + sp[1] * np.arange(a.shape[1])
    cartilage = (softer > 80) & body & ~inside & ~skeleton & (skin_depth > 7)
    cartilage[:, y > -235] = False
    cartilage &= distance(inside, sp, 18) < 16
    cartilage = drop_small(ndi.binary_opening(cartilage), 260)
    m["cartilage"] = close(cartilage, 2.4, sp) & body & ~inside & ~skeleton
    return a


def depth_below_skin(body: np.ndarray, spacing) -> np.ndarray:
    pad = 40
    padded = np.pad(body, ((1, 1), (1, 1), (pad, pad)), mode="edge")
    padded[[0, -1]] = False
    padded[:, [0, -1]] = False
    d = ndi.distance_transform_edt(padded, sampling=spacing)
    return d[1:-1, 1:-1, pad:-pad].astype(np.float32)
