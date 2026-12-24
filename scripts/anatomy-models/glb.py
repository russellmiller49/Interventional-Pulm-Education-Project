"""Minimal glTF-binary writer: one node, mesh and material per structure, in metres."""

import json
import struct

import numpy as np


def box_uv(v, faces, n, tile):
    """Project along the dominant axis per face; vertices are split where the axis changes."""
    axis = np.argmax(np.abs(n[faces].sum(1)), axis=1)
    key = faces.astype(np.int64) * 3 + axis[:, None]
    uniq, inv = np.unique(key.ravel(), return_inverse=True)
    vi, ax = uniq // 3, uniq % 3
    p = v[vi] / tile
    uv = np.where(ax[:, None] == 0, p[:, [2, 1]], np.where(ax[:, None] == 1, p[:, [0, 2]], p[:, [0, 1]]))
    return vi, inv.reshape(-1, 3).astype(np.uint32), (uv - np.floor(uv.min(0))).astype(np.float32)


class Glb:
    def __init__(self):
        self.bin = bytearray()
        self.j = dict(
            asset=dict(version='2.0', generator='scripts/anatomy-models'),
            scene=0,
            scenes=[dict(nodes=[])],
            nodes=[],
            meshes=[],
            materials=[],
            accessors=[],
            bufferViews=[],
            images=[],
            textures=[],
            samplers=[dict(magFilter=9729, minFilter=9987, wrapS=10497, wrapT=10497)],
        )
        self.tex = {}

    def view(self, data, target=None):
        while len(self.bin) % 4:
            self.bin.append(0)
        self.j['bufferViews'].append(
            dict(buffer=0, byteOffset=len(self.bin), byteLength=len(data), **({'target': target} if target else {}))
        )
        self.bin += data
        return len(self.j['bufferViews']) - 1

    def accessor(self, a, kind, comp, target, **kw):
        self.j['accessors'].append(
            dict(bufferView=self.view(a.tobytes(), target), componentType=comp, count=len(a) if kind != 'SCALAR' else a.size, type=kind, **kw)
        )
        return len(self.j['accessors']) - 1

    def texture(self, key, data):
        if key not in self.tex:
            self.j['images'].append(dict(name=key, mimeType='image/jpeg', bufferView=self.view(data)))
            self.j['textures'].append(dict(sampler=0, source=len(self.j['images']) - 1))
            self.tex[key] = len(self.j['textures']) - 1
        return self.tex[key]

    def add(self, name, v_mm, faces, n, colour, *, swatch, roughness, normal_scale=0, tile=20, detail=None, opacity=1.0, rim=None, metallic=0, two_sided=False, simplify_mm=None, uv=None, morphs=None, morph_normals=None):
        attrs = {}
        if detail:
            vi, faces, uv = box_uv(v_mm, faces, n, tile)
            v_mm, n, colour = v_mm[vi], n[vi], colour[vi]
            morphs = {k: d[vi] for k, d in (morphs or {}).items()}
            morph_normals = {k: d[vi] for k, d in (morph_normals or {}).items()}
        pos = (v_mm * 0.001).astype(np.float32)
        attrs['POSITION'] = self.accessor(pos, 'VEC3', 5126, 34962, min=pos.min(0).tolist(), max=pos.max(0).tolist())
        attrs['NORMAL'] = self.accessor((n / np.linalg.norm(n, axis=1, keepdims=True)).astype(np.float32), 'VEC3', 5126, 34962)
        rgba = np.concatenate([np.clip(colour, 0, 1), np.ones((len(colour), 1))], 1)
        attrs['COLOR_0'] = self.accessor((rgba * 65535 + 0.5).astype(np.uint16), 'VEC4', 5123, 34962, normalized=True)
        for key, offset in (morphs or {}).items():  # carried as attributes; the finishing step makes them morph targets
            attrs[f'_MORPH_{key}'] = self.accessor((offset * 0.001).astype(np.float32), 'VEC3', 5126, 34962)
        for key, offset in (morph_normals or {}).items():
            attrs[f'_MORPHNORMAL_{key}'] = self.accessor(offset.astype(np.float32), 'VEC3', 5126, 34962)
        mat = dict(name=name, pbrMetallicRoughness=dict(baseColorFactor=[1, 1, 1, opacity], metallicFactor=metallic, roughnessFactor=roughness))
        if uv is not None and not detail:
            attrs['TEXCOORD_0'] = self.accessor(uv.astype(np.float32), 'VEC2', 5126, 34962)
        if detail:
            attrs['TEXCOORD_0'] = self.accessor(uv, 'VEC2', 5126, 34962)
            kind, normal, orm = detail
            mat['normalTexture'] = dict(index=self.texture(kind + '-normal', normal), scale=normal_scale)
            mat['pbrMetallicRoughness']['metallicRoughnessTexture'] = dict(index=self.texture(kind + '-roughness', orm))
        if opacity < 1:
            mat['alphaMode'] = 'BLEND'
        if two_sided:
            mat['doubleSided'] = True
        if rim:
            mat['extras'] = dict(rimOpacity=rim)
        self.j['materials'].append(mat)
        idx = self.accessor(faces.astype(np.uint32).ravel(), 'SCALAR', 5125, 34963)
        self.j['meshes'].append(dict(name=name, primitives=[dict(attributes=attrs, indices=idx, material=len(self.j['materials']) - 1)]))
        self.j['nodes'].append(dict(name=name, mesh=len(self.j['meshes']) - 1, extras=dict(segmentId=name, swatch=swatch, **({'simplifyMm': simplify_mm} if simplify_mm else {}))))
        self.j['scenes'][0]['nodes'].append(len(self.j['nodes']) - 1)

    def save(self, path):
        for k in ('images', 'textures'):
            if not self.j[k]:
                del self.j[k]
        while len(self.bin) % 4:
            self.bin.append(0)
        self.j['buffers'] = [dict(byteLength=len(self.bin))]
        head = json.dumps(self.j, separators=(',', ':')).encode()
        head += b' ' * (-len(head) % 4)
        with open(path, 'wb') as f:
            f.write(struct.pack('<4sII', b'glTF', 2, 12 + 8 + len(head) + 8 + len(self.bin)))
            f.write(struct.pack('<I4s', len(head), b'JSON') + head)
            f.write(struct.pack('<I4s', len(self.bin), b'BIN\0') + self.bin)
