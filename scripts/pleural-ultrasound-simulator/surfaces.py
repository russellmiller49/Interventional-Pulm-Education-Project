"""Surfaces for the 3D patient: skin, skeleton, diaphragm and organs, and each case's fluid and lung.

Coordinates are LPS millimeters, the same frame as the volumes and the probe. `pack-surfaces.mjs`
simplifies and compresses what this writes.
"""

from __future__ import annotations

import json
import subprocess
import tempfile
from pathlib import Path

import numpy as np
from scipy import ndimage as ndi
from skimage import measure

import cases
from anatomy import Anatomy, drop_small, together

LUNG = [cases.LUNG, cases.WET_LUNG, cases.ATELECTASIS, cases.CONSOLIDATION]


def surface(mask: np.ndarray, a: Anatomy, sigma: float, step: int = 1, shift: int = 0):
    """Smooth closed surface of a mask, its triangles facing outward.

    `shift` is how many extra planes the mask carries in front of the first one along x.
    """
    pad = 3
    field = np.pad(mask.astype(np.float32), pad, mode="constant")
    field = ndi.gaussian_filter(field, sigma)
    vertices, faces, _, _ = measure.marching_cubes(field, 0.5, step_size=step)
    vertices = (vertices - pad - np.array([shift, 0, 0])) * a.spacing + a.origin
    corner = vertices[faces] - vertices.mean(axis=0)
    if np.einsum("ij,ij->", corner[:, 0], np.cross(corner[:, 1], corner[:, 2])) < 0:
        faces = faces[:, ::-1]
    return vertices.astype(np.float32), np.ascontiguousarray(faces, dtype=np.uint32)


BULGE_MM = 12.0


def round_off(body: np.ndarray, a: Anatomy) -> tuple[np.ndarray, int]:
    """The scan's field of view slices off the side of the shoulder and leaves a flat cut.

    Close it with a shallow dome so the drawn skin stays rounded. Only the drawing changes: the
    probe and the image use the volume.
    """
    extra = int(np.ceil(BULGE_MM / a.spacing[0])) + 2
    grown = np.pad(body, ((extra, extra), (0, 0), (0, 0)))
    for plane, outward in ((0, -1), (body.shape[0] - 1, 1)):
        cut = ndi.binary_opening(body[plane], iterations=3)
        if cut.sum() < 200:
            continue
        # A membrane pinned at the rim of the cut and pushed out evenly; the top edge is open.
        held = np.pad(cut, ((1, 1), (1, 0)))
        held = np.concatenate([held, held[:, -1:]], axis=1)
        dome = np.zeros(held.shape, np.float32)
        for _ in range(4000):
            around = np.roll(dome, 1, 0) + np.roll(dome, -1, 0) + np.roll(dome, 1, 1) + np.roll(dome, -1, 1)
            dome = np.where(held, around / 4 + 1, 0)
            dome[:, -1] = dome[:, -2]
        reach = ndi.distance_transform_edt(held, sampling=a.spacing[1:]).max()
        height = min(BULGE_MM, 0.3 * reach) / a.spacing[0]
        dome = dome[1:-1, 1:-1] / dome.max() * height
        for n in range(1, extra):
            at = extra + plane + outward * n
            grown[at] |= dome >= n - 0.5
    return grown, extra


def write(a: Anatomy, wall: np.ndarray, body: "cases.Body", labels: dict[str, np.ndarray], out: Path) -> None:
    base = labels["normal"]
    skeleton = np.isin(wall, [cases.BONE, cases.VERTEBRA]) | a.masks["spine"]
    rounded, extra = round_off(a.masks["body"], a)
    jobs = {
        "skin": lambda: surface(rounded, a, 2.0, shift=extra),
        "bone": lambda: surface(drop_small(skeleton, 120), a, 0.7),
        "cartilage": lambda: surface(drop_small(wall == cases.CARTILAGE, 60), a, 0.8),
        "liver": lambda: surface(np.isin(base, [cases.LIVER, cases.BILE]), a, 1.2, 2),
        "spleen": lambda: surface(base == cases.SPLEEN, a, 1.2),
        "kidney": lambda: surface(base == cases.KIDNEY, a, 1.2),
        "heart": lambda: surface(base == cases.HEART, a, 1.4, 2),
        "diaphragm": lambda: surface(drop_small(base == cases.DIAPHRAGM, 400), a, 0.9),
    }
    for name, volume in labels.items():
        jobs[f"{name}/lung"] = lambda v=volume: surface(np.isin(v, LUNG), a, 1.2, 2)
        for part, codes in (
            ("fluid", [cases.FLUID]),
            ("air", [cases.PLEURAL_AIR]),
            ("ascites", [cases.ASCITES]),
        ):
            mask = np.isin(volume, codes)
            if mask.sum() > 400:
                jobs[f"{name}/{part}"] = lambda m=mask: surface(m, a, 1.0)
    built = dict(zip(jobs, together(*jobs.values())))
    with tempfile.TemporaryDirectory() as folder:
        index = []
        for number, (name, (vertices, faces)) in enumerate(built.items()):
            (Path(folder) / f"{number}.v").write_bytes(vertices.tobytes())
            (Path(folder) / f"{number}.f").write_bytes(faces.tobytes())
            index.append(name)
        (Path(folder) / "index.json").write_text(json.dumps(index))
        script = Path(__file__).with_name("pack-surfaces.mjs")
        subprocess.run(["node", str(script), folder, str(out)], check=True)
