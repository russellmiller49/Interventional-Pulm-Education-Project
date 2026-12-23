import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import {
  MUCOSA_ANATOMY_DEFINE,
  mucosaFragmentShader,
} from '@bronchoscopy-core/mucosa';

import { cleanModelLayer, cleanModelStructureId } from './anatomyModel';
import { seeThroughMucosaFragmentShader } from './BronchoscopyView';
import { createSeeThroughMaterial, createTissueWindow, dressTissueMesh } from './tissueModel';

const TISSUE_MODEL = resolve(process.cwd(), 'src/features/simulator/models/ebus-anatomy-tissue.glb');
const SOURCE_MODEL = resolve(process.cwd(), 'public/simulator/case-001/models/simplified_sim_model.glb');

interface Gltf {
  nodes: Array<{ name?: string; mesh?: number; matrix?: number[]; translation?: number[]; scale?: number[] }>;
  meshes: Array<{ primitives: Array<{ attributes: Record<string, number> }> }>;
  accessors: Array<{ min?: number[]; max?: number[] }>;
  extensionsRequired?: string[];
  images?: unknown[];
}

function readGltf(path: string): Gltf {
  const file = readFileSync(path);
  return JSON.parse(file.subarray(20, 20 + file.readUInt32LE(12)).toString('utf8')) as Gltf;
}

/** Each structure's bounding box in the simulator's web frame, mm. */
function structureBoxes(gltf: Gltf, toWebMm: (box: THREE.Box3, node: Gltf['nodes'][number]) => THREE.Box3) {
  return new Map(
    gltf.nodes
      .filter((node) => node.mesh !== undefined)
      .map((node) => {
        const accessor = gltf.accessors[gltf.meshes[node.mesh!].primitives[0].attributes.POSITION];
        const box = new THREE.Box3(new THREE.Vector3(...accessor.min!), new THREE.Vector3(...accessor.max!));
        return [cleanModelStructureId(node.name ?? ''), toWebMm(box, node)] as const;
      }),
  );
}

describe('tissue anatomy model', () => {
  const tissue = readGltf(TISSUE_MODEL);
  const tissueBoxes = structureBoxes(tissue, (box, node) => {
    // Quantized positions: 16-bit integers under the node's own scale and translation, meters.
    const scale = node.scale![0] / 32767;
    const move = new THREE.Vector3(...node.translation!);
    for (const corner of [box.min, box.max]) corner.multiplyScalar(scale).add(move).multiplyScalar(1000);
    return box;
  });
  // The source stores patient LPS mm; web = [L, S, -P].
  const sourceBoxes = structureBoxes(readGltf(SOURCE_MODEL), (box) =>
    new THREE.Box3().setFromPoints(
      [box.min, box.max].map((corner) => new THREE.Vector3(corner.x, corner.z, -corner.y)),
    ),
  );

  it('draws exactly the structures the ultrasound volume is cut from', () => {
    expect([...tissueBoxes.keys()].sort()).toEqual([...sourceBoxes.keys()].sort());
  });

  it('keeps every node where the ultrasound shows it', () => {
    const nodes = [...sourceBoxes].filter(([id]) => cleanModelLayer(id) === 'stations');
    expect(nodes).toHaveLength(10);
    for (const [id, source] of nodes) {
      const drawn = tissueBoxes.get(id)!;
      const centers = [drawn, source].map((box) => box.getCenter(new THREE.Vector3()));
      const sizes = [drawn, source].map((box) => box.getSize(new THREE.Vector3()));
      expect(centers[0].distanceTo(centers[1]), id).toBeLessThan(0.4);
      expect(sizes[0].distanceTo(sizes[1]), id).toBeLessThan(0.8);
    }
  });

  it('loads without a decoder or image files', () => {
    expect(tissue.extensionsRequired).toEqual(['KHR_mesh_quantization']);
    expect(tissue.images).toBeUndefined();
    expect(tissue.meshes.every((mesh) => 'COLOR_0' in mesh.primitives[0].attributes)).toBe(true);
  });
});

describe('tissue materials', () => {
  const dress = (layer: 'airway' | 'stations' | 'vessels', structureId: string) => {
    const mesh = new THREE.Mesh(new THREE.SphereGeometry(1, 8, 6), new THREE.MeshStandardMaterial());
    const structure = dressTissueMesh(mesh, {
      clippingPlanes: null,
      color: null,
      layer,
      structureId,
      window: createTissueWindow(),
    });
    return { mesh, structure };
  };

  it('opens a window through vessels, never through a node, and keeps the airway a shell', () => {
    const vessel = dress('vessels', 'aorta').mesh;
    expect((vessel.material as THREE.Material).transparent).toBe(false);
    expect(vessel.children).toHaveLength(2);

    const node = dress('stations', 'station_7').mesh;
    expect((node.material as THREE.Material).transparent).toBe(false);
    expect(node.children).toHaveLength(0);

    const airway = dress('airway', 'airway_wall').mesh;
    expect((airway.material as THREE.Material).transparent).toBe(true);
  });

  it('marks every material it makes for disposal and leaves the cached geometry alone', () => {
    dress('vessels', 'aorta').mesh.traverse((object) => {
      expect(object.userData).toMatchObject({ generatedMaterial: true, sharedAssetGeometry: true });
    });
  });

  it('draws see-through structures as solid surfaces, so near anatomy hides far anatomy', () => {
    const material = createSeeThroughMaterial(null);
    expect(material.transparent).toBe(false);
    expect(material.depthWrite).toBe(true);
    expect(material.vertexColors).toBe(true);
    expect(createSeeThroughMaterial('#d13f3f').vertexColors).toBe(false);
  });
});

describe('see-through airway wall shader', () => {
  it('changes only the wall opacity of the shared mucosa shader', () => {
    const shader = seeThroughMucosaFragmentShader(mucosaFragmentShader);
    const at = mucosaFragmentShader.indexOf('gl_FragColor=vec4(color,uWallAlpha);');
    expect(shader.slice(0, at)).toBe(mucosaFragmentShader.slice(0, at));
    expect(shader).toContain('if(uWallAlpha<1.0)');
    expect(shader).toContain(`#ifdef ${MUCOSA_ANATOMY_DEFINE}`);
  });

  it('fails loudly if the shared shader stops ending in the wall opacity', () => {
    expect(() => seeThroughMucosaFragmentShader('void main() {}')).toThrow(/wall opacity/);
  });
});
