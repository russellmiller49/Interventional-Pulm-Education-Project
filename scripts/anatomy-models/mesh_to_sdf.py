"""Convert the source GLB surfaces to signed-distance grids (run inside Blender, which ships OpenVDB).

Blender -b --factory-startup -P mesh_to_sdf.py -- <in.glb> <out-dir> <units-per-metre> <voxel-mm> <half-width-voxels> [name ...]

Output: one .npz per mesh with `f` (float32, mm, negative inside), `origin` (mm) and `h` (mm), in the
viewer frame shared by every model: x = patient left, y = superior, z = anterior.
Meshes named in KEEP_MESH (comma-separated) are written as `v` (mm) and `faces` instead.
"""

import os
import re
import sys

import bpy
import numpy as np
import openvdb

argv = sys.argv[sys.argv.index('--') + 1 :]
src, out_dir, units, voxel, half = argv[0], argv[1], float(argv[2]), float(argv[3]), float(argv[4])
wanted = {n.lower() for n in argv[5:]}
keep_mesh = set(os.environ.get('KEEP_MESH', '').split(','))
os.makedirs(out_dir, exist_ok=True)
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=src)


def key(name):
    return re.sub(r'[^a-z0-9]+', '-', name.strip().lower()).strip('-')


for obj in bpy.data.objects:
    if obj.type != 'MESH' or (wanted and key(obj.name) not in wanted):
        continue
    mesh = obj.data
    v = np.empty(len(mesh.vertices) * 3, np.float32)
    mesh.vertices.foreach_get('co', v)
    v = v.reshape(-1, 3)
    m = np.array(obj.matrix_world)
    v = v @ m[:3, :3].T + m[:3, 3]
    v = np.stack([v[:, 0], v[:, 2], -v[:, 1]], 1) * (1000.0 / units)  # Blender Z-up -> glTF Y-up, mm
    if os.environ.get('SOURCE_IS_LPS_MM'):  # atlas GLB carries a stray +90 deg X rotation
        v = np.stack([v[:, 0], v[:, 2], -v[:, 1]], 1)
    mesh.calc_loop_triangles()
    t = np.empty(len(mesh.loop_triangles) * 3, np.int32)
    mesh.loop_triangles.foreach_get('vertices', t)
    if key(obj.name) in keep_mesh:
        np.savez(f'{out_dir}/{key(obj.name)}.npz', v=v.astype(np.float32), faces=t.reshape(-1, 3))
        print('MESH', key(obj.name), len(t) // 3)
        continue
    grid = openvdb.FloatGrid.createLevelSetFromPolygons(
        v.astype(np.float32),
        triangles=t.reshape(-1, 3).astype(np.uint32),
        transform=openvdb.createLinearTransform(voxelSize=voxel),
        halfWidth=half,
    )
    lo, hi = grid.evalActiveVoxelBoundingBox()
    lo = np.array(lo) - 2
    shape = np.array(hi) - lo + 3
    f = np.empty(shape, np.float32)
    grid.copyToArray(f, ijk=tuple(int(x) for x in lo))
    np.savez(f'{out_dir}/{key(obj.name)}.npz', f=f.astype(np.float16), origin=lo * voxel, h=voxel)
    print('SDF', key(obj.name), f.shape, (lo * voxel).round(1), 'vol_ml', round(float((f < 0).sum()) * voxel**3 / 1000, 2))
