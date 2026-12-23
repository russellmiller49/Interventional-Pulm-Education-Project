"""Build the simulator's anatomy package from the CT and segmentation in Local-Data.

    python3 scripts/pleural-ultrasound-simulator/build.py            # volumes and surfaces
    python3 scripts/pleural-ultrasound-simulator/build.py --volumes  # volumes only

Writes gzip-packed label volumes, an 8-bit distance field, surfaces for the 3D view and
`anatomy.json` to `public/module-assets/v1/pleural-ultrasound-simulator/v2/`. No CT intensities
leave Local-Data. Set `SIM_CACHE` to a folder to keep the unpacked source between runs, and
`SIM_OUT` to write somewhere else.

These files are served as immutable for a year. Once a version folder has been released, never
rebuild into it: write to the next one (`v3/`) and point `ANATOMY_URL` in the feature's
`engine/anatomy.ts` at it.
"""

from __future__ import annotations

import gzip
import json
import os
import sys
from pathlib import Path

import numpy as np
from scipy import ndimage as ndi

import anatomy
import cases

ROOT = Path(__file__).resolve().parents[2]
OUT = Path(os.environ.get("SIM_OUT", ROOT / "public/module-assets/v1/pleural-ultrasound-simulator/v2"))


def pack(name: str, data: np.ndarray) -> int:
    # x runs fastest, then y, then z: the order a 3D texture is uploaded in.
    raw = np.ascontiguousarray(data.transpose(2, 1, 0) if data.ndim == 3 else data).tobytes()
    packed = gzip.compress(raw, 9, mtime=0)
    (OUT / name).write_bytes(packed)
    return len(packed)


def half(field: np.ndarray) -> np.ndarray:
    n = [s // 2 * 2 for s in field.shape]
    f = field[: n[0], : n[1], : n[2]]
    return f.reshape(n[0] // 2, 2, n[1] // 2, 2, n[2] // 2, 2).mean(axis=(1, 3, 5))


def fields(a: anatomy.Anatomy) -> np.ndarray:
    """Two half-resolution distances: depth below the skin, and signed depth past the inner wall."""
    inside = a.masks["inside"]
    into, out = anatomy.together(
        lambda: ndi.distance_transform_edt(inside, sampling=a.spacing),
        lambda: ndi.distance_transform_edt(~inside, sampling=a.spacing),
    )
    skin = np.clip(half(a.masks["skin_depth"]) * 4, 0, 255)
    signed = np.clip(half(np.where(inside, into - 0.7, 0.7 - out)) * 2 + 128, 0, 255)
    pair = np.stack([skin, signed], axis=-1).round().astype(np.uint8)
    return pair.transpose(2, 1, 0, 3)


def main() -> None:
    OUT.mkdir(parents=True, exist_ok=True)
    cache = os.environ.get("SIM_CACHE")
    a = anatomy.build(Path(cache) / "load.pkl" if cache else None)
    body = cases.Body(a)
    wall = cases.chest_wall(a)
    inside = a.masks["inside"]
    (reach, indices), distance_fields = anatomy.together(
        lambda: ndi.distance_transform_edt(~inside, sampling=a.spacing, return_indices=True),
        lambda: fields(a),
    )
    built = anatomy.together(*[lambda c=c: cases.build_case(body, c) for c in cases.CASES])
    jobs = {"wall.bin": wall, "fields.bin": distance_fields}
    for case, (labels, _) in zip(cases.CASES, built):
        jobs[f"case-{case.id}.bin"] = cases.extend(labels, indices, reach)
    sizes = anatomy.together(*[lambda n=n, d=d: pack(n, d) for n, d in jobs.items()])
    manifest = {
        "version": 2,
        "size": list(a.shape),
        "spacingMm": [round(float(s), 6) for s in a.spacing],
        "originLpsMm": [round(float(o), 4) for o in a.origin],
        "fieldSize": [n // 2 for n in a.shape],
        "cases": {
            case.id: {
                side: {key: round(float(value), 1) for key, value in values.items()}
                for side, values in stats.items()
            }
            for case, (_, stats) in zip(cases.CASES, built)
        },
    }
    (OUT / "anatomy.json").write_text(json.dumps(manifest, indent=2) + "\n")
    for name, size in zip(jobs, sizes):
        print(f"{name:28s} {size / 1e6:6.2f} MB")
    print(json.dumps(manifest["cases"]))
    if "--volumes" not in sys.argv:
        import surfaces

        surfaces.write(a, wall, body, {c.id: b[0] for c, b in zip(cases.CASES, built)}, OUT)


if __name__ == "__main__":
    main()
