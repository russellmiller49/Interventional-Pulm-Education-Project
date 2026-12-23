import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';

import tissueModelUrl from './models/ebus-anatomy-tissue.glb?url';
import { simulatorCaseAssetUrl } from './paths';
import type {
  SimulatorCaseManifest,
  SimulatorCleanModelAsset,
  SimulatorLayerState,
  SimulatorScopeModelAsset,
} from './types';

export const GLB_SCENE_TO_WEB_MM_MATRIX = new THREE.Matrix4().set(
  1000,
  0,
  0,
  0,
  0,
  1000,
  0,
  0,
  0,
  0,
  1000,
  0,
  0,
  0,
  0,
  1,
);

type GlbAsset = Pick<SimulatorCleanModelAsset, 'asset'> | Pick<SimulatorScopeModelAsset, 'asset'>;

const glbModelCache = new Map<string, Promise<THREE.Group>>();

export function loadGlbModel(asset: GlbAsset): Promise<THREE.Group> {
  return loadGlbUrl(simulatorCaseAssetUrl(asset.asset));
}

function loadGlbUrl(url: string): Promise<THREE.Group> {
  const cached = glbModelCache.get(url);

  if (cached) {
    return cached;
  }

  const loader = new GLTFLoader();
  const promise = loader.loadAsync(url).then((gltf) => gltf.scene);
  glbModelCache.set(url, promise);
  return promise;
}

export function primaryCleanModel(caseData: SimulatorCaseManifest): SimulatorCleanModelAsset | null {
  const models = caseData.assets.clean_models ?? [];
  return models.find((asset) => asset.primary) ?? models[0] ?? null;
}

function normalizedAnatomyName(name: string): string {
  return name
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function cleanModelStructureId(name: string): string {
  const normalized = normalizedAnatomyName(name);

  if (!normalized) {
    return 'context';
  }

  if (normalized === 'airway') {
    return 'airway_wall';
  }

  if (normalized.startsWith('station ')) {
    return normalized.replace('station ', 'station_').replace(/\s+/g, '').toLowerCase();
  }

  const exact: Record<string, string> = {
    'left atrial appendage': 'atrial_appendage_left',
    'azygous vein': 'azygous',
    'superior vena cava': 'superior_vena_cava',
  };

  return exact[normalized] ?? normalized.replace(/\s+/g, '_');
}

export function cleanModelLayer(structureId: string): keyof SimulatorLayerState {
  if (structureId === 'airway_wall') {
    return 'airway';
  }

  if (structureId.startsWith('station_')) {
    return 'stations';
  }

  if (structureId.includes('atrium') || structureId.includes('ventricle') || structureId.includes('appendage')) {
    return 'heart';
  }

  if (
    structureId.includes('artery') ||
    structureId.includes('vein') ||
    structureId.includes('venous') ||
    structureId.includes('cava') ||
    structureId.includes('aorta') ||
    structureId.includes('azygous') ||
    structureId.includes('trunk')
  ) {
    return 'vessels';
  }

  return 'context';
}

export function cleanModelColor(structureId: string, colorMap: Record<string, string>): string {
  if (structureId === 'airway_wall') {
    return colorMap.airway ?? '#22c7c9';
  }

  if (structureId.startsWith('station_')) {
    return colorMap.lymph_node ?? colorMap.station ?? '#93c56f';
  }

  if (colorMap[structureId]) {
    return colorMap[structureId];
  }

  if (structureId.includes('artery') || structureId.includes('aorta') || structureId.includes('trunk')) {
    return '#d13f3f';
  }

  if (structureId.includes('vein') || structureId.includes('venous') || structureId.includes('cava')) {
    return '#2276c9';
  }

  if (structureId.includes('esophagus')) {
    return '#b79667';
  }

  return '#7b8587';
}

/**
 * The realistic anatomy both 3D panes draw: the case's own display meshes resurfaced with tissue
 * color, cartilage, epicardial fat and contact shading in the vertices (built by
 * `scripts/anatomy-models/build.py ebus-simulator`). The ultrasound volume is cut from the same
 * source meshes, so what is drawn here is what the scan plane meets.
 *
 * It is bundled with the app rather than named in the case manifest: the manifest's primary model
 * stays the ultrasound volume's source, and the bundled file's name changes with its content.
 */
const TISSUE_SOURCE_MODEL_KEY = 'simplified_sim_model';

export interface SimulatorAnatomyModel {
  template: THREE.Group;
  /** True for the tissue model, whose color is in the vertices; false for the plain case model. */
  tissue: boolean;
}

/** The tissue model when it was built from this case's meshes, otherwise the case's own model. */
export async function loadAnatomyModel(caseData: SimulatorCaseManifest): Promise<SimulatorAnatomyModel | null> {
  const cleanModel = primaryCleanModel(caseData);
  if (!cleanModel) {
    return null;
  }
  if (cleanModel.key === TISSUE_SOURCE_MODEL_KEY) {
    try {
      return { template: await loadGlbUrl(tissueModelUrl), tissue: true };
    } catch (error) {
      console.warn('Tissue anatomy model unavailable; using the plain case model', error);
    }
  }
  return { template: await loadGlbModel(cleanModel), tissue: false };
}
