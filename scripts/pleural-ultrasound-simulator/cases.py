"""Pleural pathology built inside this patient's own pleural spaces.

Each case returns one label volume for everything that moves with breathing. The chest wall is shared
by every case. Codes match `TISSUE` in `src/features/pleural-ultrasound-simulator/engine/tissue.ts`.
"""

from __future__ import annotations

from dataclasses import dataclass, field

import numpy as np
from scipy import ndimage as ndi

from anatomy import Anatomy, distance, drop_small, largest, together

SKIN, FAT, MUSCLE, BONE, CARTILAGE, BUNDLE, VERTEBRA, OUTSIDE = 1, 2, 3, 4, 5, 6, 7, 9
LUNG, WET_LUNG, ATELECTASIS, CONSOLIDATION, FLUID, PLEURAL_AIR, NODULE = 10, 11, 12, 13, 14, 15, 16
DIAPHRAGM, LIVER, SPLEEN, KIDNEY, BOWEL, GAS, VISCERAL_FAT = 20, 21, 22, 23, 24, 25, 26
HEART, BLOOD, MEDIASTINUM, BILE, ASCITES = 30, 31, 32, 33, 34

DIAPHRAGM_MM = 3.6


@dataclass
class Side:
    """What fills one pleural space.

    level: height of the top of the fluid (mm, patient z when upright, minus y when supine).
    wall / base: how far fluid holds the lung off the chest wall and off the diaphragm.
    collapse: depth of airless lung next to the fluid.
    """

    level: float | None = None
    wall: float = 0
    base: float = 0
    ramp: float = 60
    collapse: float = 0
    collapsed_code: int = ATELECTASIS
    supine: bool = False
    wet: bool = False
    air: tuple[float, float, float] | None = None  # (height it starts, thickness, ramp)
    nodules: tuple[tuple[float, float, float, float], ...] = ()  # x, y, z and radius (mm)
    ascites: float = 0
    recess: float | None = None  # how far fluid holds the recess open; the rest stays shut


@dataclass
class Case:
    id: str
    right: Side = field(default_factory=Side)
    left: Side = field(default_factory=Side)


# Where a posterolateral window can reach them. Each sits on the nearest pleural surface.
NODULES = (
    (153, -130, -425, 8.0),
    (67, -189, -419, 8.1),
    (121, -126, -422, 5.8),
    (97, -71, -427, 5.1),
    (98, -147, -416, 7.3),
    (97, -206, -397, 5.1),
    (63, -74, -415, 9.7),
    (84, -161, -416, 8.7),
    (137, -127, -428, 10.2),
    (156, -144, -430, 8.8),
    (94, -126, -418, 10.1),
    (79, -135, -419, 7.5),
    (125, -83, -439, 10.7),
)

CASES = [
    Case("normal"),
    Case("free-flowing", right=Side(level=-352, wall=38, base=17, ramp=48, collapse=40)),
    Case("small", left=Side(level=-420, wall=8, base=5, ramp=10, collapse=4, recess=7.5)),
    Case(
        "septated",
        right=Side(
            level=-345, wall=30, base=20, ramp=44, collapse=70, collapsed_code=CONSOLIDATION
        ),
    ),
    Case("malignant", left=Side(level=-285, wall=60, base=30, collapse=52, nodules=NODULES)),
    Case("hemothorax", left=Side(level=-338, wall=42, base=20, ramp=46, collapse=36)),
    Case("pneumothorax", right=Side(air=(188, 26, 40))),
    Case(
        "edema",
        right=Side(level=-415, wall=17, base=12, ramp=22, collapse=9, wet=True),
        left=Side(level=-420, wall=14, base=11, ramp=22, collapse=8, wet=True),
    ),
    Case("ascites", right=Side(ascites=17)),
]


def noise(shape, spacing, cell_mm: float, seed: int) -> np.ndarray:
    """Smooth noise in -1..1 with features about `cell_mm` across."""
    rng = np.random.default_rng(seed)
    coarse = [int(np.ceil(n * s / cell_mm)) + 3 for n, s in zip(shape, spacing)]
    grid = rng.uniform(-1, 1, coarse).astype(np.float32)
    zoom = [n / (c - 2) for n, c in zip(shape, coarse)]
    out = ndi.zoom(grid, zoom, order=2, mode="nearest", grid_mode=False)
    return out[: shape[0], : shape[1], : shape[2]]


def smooth_min(values, k: float) -> np.ndarray:
    total = sum(np.exp(-np.clip(v, -80, 200) / k) for v in values)
    return -k * np.log(total)


class Body:
    """Distances every case needs, measured once."""

    def __init__(self, a: Anatomy):
        m, sp = a.masks, a.spacing
        self.a = a
        x, y, z = (a.origin[i] + sp[i] * np.arange(a.shape[i], dtype=np.float32) for i in range(3))
        self.z = np.broadcast_to(z[None, None, :], a.shape)
        self.y = np.broadcast_to(y[None, :, None], a.shape)
        self.x = np.broadcast_to(x[:, None, None], a.shape)
        # Slivers of lung the pleural segments miss along the chest wall belong to that side.
        stray = m["inside"] & m["gas"] & ~m["airway"] & ~m["pleural"] & (self.z > -395)
        stray &= distance(m["pleural"], sp, 5) < 5
        for name, side in (("right", self.x < 0), ("left", self.x >= 0)):
            m[f"pleural_{name}"] |= stray & side
        m["pleural"] |= stray
        self.base = self.organs()
        # So do flakes of soft tissue against the lateral wall that belong to no organ.
        flakes = self.wall_flakes()
        for name, side in (("right", self.x < 0), ("left", self.x >= 0)):
            m[f"pleural_{name}"] |= flakes & side
        m["pleural"] |= flakes
        self.base[flakes] = LUNG
        wall = ~m["inside"]
        abdomen = np.isin(self.base, [LIVER, SPLEEN, KIDNEY, BOWEL, GAS, VISCERAL_FAT, BILE])
        self.abdomen = abdomen
        pleural = m["pleural"]
        middle = m["inside"] & ~pleural & ~abdomen
        self.to_wall, self.to_abdomen, self.to_middle, self.rough, self.fine = together(
            lambda: distance(wall, sp),
            lambda: distance(abdomen, sp),
            lambda: distance(middle, sp),
            lambda: noise(a.shape, sp, 13, 3),
            lambda: noise(a.shape, sp, 6, 5),
        )
        # Below the dome, where chest wall and diaphragm nearly touch, is the costophrenic recess.
        self.recess = pleural & (self.to_wall + self.to_abdomen < 15) & (self.z < -395)
        nearest = ndi.distance_transform_edt(~abdomen, return_distances=False, return_indices=True)
        self.nearest_abdomen = self.base[tuple(nearest)]

    def wall_flakes(self) -> np.ndarray:
        """Unnamed soft tissue out by the chest wall, cut off from the body of the mediastinum."""
        m, sp = self.a.masks, self.a.spacing
        solid = m["inside"] & ~m["pleural"]
        core = largest(distance(~solid, sp, 8) > 4)
        flakes = (self.base == MEDIASTINUM) & (distance(core, sp, 8) > 5.5)
        return flakes & (np.abs(self.x - 15) > 75)

    def organs(self) -> np.ndarray:
        a, m = self.a, self.a.masks
        out = np.zeros(a.shape, np.uint8)
        inside, pleural = m["inside"], m["pleural"]
        z = self.z
        # The diaphragm segment separates chest from abdomen; mediastinum lies above it.
        sheet = m["diaphragm"]
        floor = np.where(sheet.any(axis=2), sheet.shape[2] - 1 - sheet[:, :, ::-1].argmax(axis=2), -1)
        k = np.arange(a.shape[2])[None, None, :]
        below = k <= floor[:, :, None]
        out[inside] = MEDIASTINUM
        out[inside & (z < -402) & below] = VISCERAL_FAT
        out[inside & (z < -455)] = VISCERAL_FAT
        soft = inside & (out == VISCERAL_FAT) & ~m["fat"] & ~m["gas"]
        out[drop_small(soft, 200)] = BOWEL
        out[m["stomach"] & inside] = BOWEL
        out[m["pancreas"] & inside] = BOWEL
        out[inside & m["gas"]] = GAS
        out[m["airway"] & inside] = GAS
        for name, code in (
            ("heart", HEART),
            ("pulmonary_vessel", BLOOD),
            ("aorta", BLOOD),
            ("cava", BLOOD),
            ("liver", LIVER),
            ("spleen", SPLEEN),
            ("kidney", KIDNEY),
            ("gallbladder", BILE),
            ("portal", BLOOD),
        ):
            mask = ndi.gaussian_filter(m[name].astype(np.float32), 0.8) > 0.5
            out[mask & inside] = code
        out[pleural] = LUNG
        return out

    def fill(self, side: Side, name: str, out: np.ndarray) -> dict[str, float]:
        a, m = self.a, self.a.masks
        space = m[f"pleural_{name}"]
        voxel_ml = float(np.prod(a.spacing)) / 1000
        stats: dict[str, float] = {}
        lung_code = WET_LUNG if side.wet else LUNG

        if side.level is None and side.air is None:
            self.close_recess(space & self.recess, out)
            out[space & ~self.recess] = lung_code
        elif side.air is not None:
            start, thickness, ramp = side.air
            self.close_recess(space & self.recess, out)
            open_space = space & ~self.recess
            out[open_space] = lung_code
            height = -self.y
            gap = thickness * (1 - np.exp(-np.clip(height - start, 0, None) / ramp))
            gap *= np.clip((-self.z - 235) / 25, 0, 1)
            air = open_space & (self.to_wall + 1.2 * self.fine < gap)
            out[air] = PLEURAL_AIR
            stats["air_ml"] = air.sum() * voxel_ml
        else:
            up = np.clip(side.level - self.z, 0, None)
            share = 1 - np.exp(-up / side.ramp)
            hold = smooth_min(
                [
                    self.to_wall - side.wall * share,
                    self.to_abdomen - DIAPHRAGM_MM - side.base * np.clip(share * 1.4, 0, 1),
                    self.to_middle - 0.35 * side.wall * share,
                ],
                5,
            )
            wet = up > 0
            lung = space & (~wet | (hold > 0))
            lung = largest(ndi.gaussian_filter(lung.astype(np.float32), 1.1) > 0.5) & space
            fluid = space & ~lung
            if side.recess is not None:
                # A thin layer: the diaphragm and lung stay close to the chest wall.
                shut = fluid & (self.to_wall > side.recess + 1.2 * self.fine)
                self.close_recess(shut & (self.to_abdomen < 14), out)
                lung |= shut & (self.to_abdomen >= 14)
                fluid &= ~shut
            out[lung] = lung_code
            depth = distance(fluid, a.spacing)
            reach = side.collapse * np.clip(share * 1.25, 0, 1) + 4.5 * self.rough * (share > 0.05)
            out[lung & wet & (depth < reach)] = side.collapsed_code
            out[fluid] = FLUID
            stats["fluid_ml"] = fluid.sum() * voxel_ml
        if side.ascites:
            liver = out == LIVER
            shell = ndi.distance_transform_edt(liver, sampling=a.spacing)
            near_wall = np.minimum(self.to_wall, distance(space, a.spacing)) < side.ascites + 6
            ascites = liver & near_wall & (shell < side.ascites + 3 * self.rough) & (self.x < 25)
            out[ascites] = ASCITES
            stats["ascites_ml"] = ascites.sum() * voxel_ml
        self.lay_diaphragm(space, out)
        if side.nodules:
            stats["nodules"] = self.seat_nodules(side.nodules, out)
        return stats

    def close_recess(self, recess: np.ndarray, out: np.ndarray) -> None:
        """Without fluid the recess is shut: diaphragm lies on the chest wall, organ behind it."""
        out[recess] = self.nearest_abdomen[recess]
        out[recess & (self.to_wall < DIAPHRAGM_MM)] = DIAPHRAGM

    def lay_diaphragm(self, space: np.ndarray, out: np.ndarray) -> None:
        content = space & np.isin(
            out, [LUNG, WET_LUNG, ATELECTASIS, CONSOLIDATION, FLUID, PLEURAL_AIR]
        )
        below = np.isin(out, [LIVER, SPLEEN, KIDNEY, BOWEL, GAS, VISCERAL_FAT, ASCITES])
        below &= self.z < -392
        out[below & (distance(content, self.a.spacing, 6) < DIAPHRAGM_MM)] = DIAPHRAGM
        # Zone of apposition: muscle against the lower ribs, above the costal margin.
        near = below & (self.to_wall < DIAPHRAGM_MM) & (self.z > -478) & (self.z < -395)
        out[near] = DIAPHRAGM

    def seat_nodules(self, nodules, out: np.ndarray) -> int:
        fluid = out == FLUID
        on_floor = distance(out == DIAPHRAGM, self.a.spacing, 4) < 2
        surface = np.argwhere(fluid & ((self.to_wall < 2) | on_floor))
        seats = self.a.origin + self.a.spacing * surface
        for *center, radius in nodules:
            seat = seats[np.argmin(((seats - center) ** 2).sum(axis=1))]
            d = np.sqrt(
                (self.x - seat[0]) ** 2 + (self.y - seat[1]) ** 2 + (self.z - seat[2]) ** 2
            )
            out[fluid & (d < radius * (1 + 0.16 * self.fine))] = NODULE
        return len(nodules)


def chest_wall(a: Anatomy) -> np.ndarray:
    """Labels that stay still while the patient breathes; zero wherever something moves."""
    m = a.masks
    wall = m["body"] & ~m["inside"]
    out = np.zeros(a.shape, np.uint8)
    out[wall] = MUSCLE
    out[wall & (ndi.gaussian_filter(m["fat"].astype(np.float32), 0.7) > 0.5)] = FAT
    out[wall & (m["skin_depth"] < 2.2)] = SKIN
    out[m["cartilage"]] = CARTILAGE
    # The intercostal bundle runs in the groove under each rib, on the pleural side.
    rib = m["bone"]
    under = np.zeros_like(rib)
    for step in (1, 2):
        under[:, :, :-step] |= rib[:, :, step:]
    groove = under & wall & ~rib & ~m["cartilage"] & (distance(m["inside"], a.spacing, 9) < 6.5)
    groove[:, :, a.world_z() > -250] = False
    out[groove] = BUNDLE
    out[rib & ~m["inside"]] = BONE
    out[m["spine"]] = VERTEBRA
    out[~m["body"]] = OUTSIDE
    return out


def build_case(body: Body, case: Case) -> tuple[np.ndarray, dict]:
    out = body.base.copy()
    stats = {
        "right": body.fill(case.right, "right", out),
        "left": body.fill(case.left, "left", out),
    }
    return out, stats


def extend(labels: np.ndarray, indices, reach: np.ndarray) -> np.ndarray:
    """Carry the contents a little way into the wall, so breathing never uncovers a gap."""
    return np.where(reach < 26, labels[tuple(indices)], 0).astype(np.uint8)
