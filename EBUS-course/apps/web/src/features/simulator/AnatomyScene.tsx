import { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';

import {
  GLB_SCENE_TO_WEB_MM_MATRIX,
  cleanModelColor,
  cleanModelLayer,
  cleanModelStructureId,
  loadAnatomyModel,
  loadGlbModel,
  primaryCleanModel,
} from './anatomyModel';
import { cephalicImageAxis, sectorPlaneNormal, toVector, type SimulatorProbePose } from './pose';
import { createTissueWindow, dressTissueMesh, type TissueStructure } from './tissueModel';
import type {
  SimulatorCaseManifest,
  SimulatorLayerState,
  SimulatorLoadedAssets,
  SimulatorPreset,
  SimulatorScopeModelAsset,
  Vec3,
} from './types';

const AIRWAY_TRANSLUCENCY_REDUCTION = 0.15;
const FREE_DRIVE_ANTERIOR_CAMERA_OFFSET = new THREE.Vector3(0, 96, 390);

interface LockedCameraView {
  position: THREE.Vector3;
  target: THREE.Vector3;
}

export function resolveLockedAnatomyCameraView(
  lockView: boolean | undefined,
  previousView: LockedCameraView | null,
): LockedCameraView | null {
  return lockView ? previousView : null;
}

function withClipping<T extends THREE.Material>(material: T, clippingPlanes: THREE.Plane[] | null): T {
  if (clippingPlanes) {
    material.clippingPlanes = clippingPlanes;
  }

  return material;
}

function isTeachingFocus(
  structureId: string,
  selectedPreset: SimulatorPreset | null,
  intersectedStructureIds: Set<string>,
  activeStructure: string | null,
): boolean {
  return (
    structureId === 'airway_wall' ||
    structureId === selectedPreset?.station_key ||
    activeStructure === structureId ||
    intersectedStructureIds.has(structureId)
  );
}

function disposeMaterial(material: THREE.Material | THREE.Material[] | undefined): void {
  if (Array.isArray(material)) {
    material.forEach((item) => item.dispose());
    return;
  }

  material?.dispose();
}

function axisVector(axis: string | undefined, fallback: THREE.Vector3): THREE.Vector3 {
  const normalized = axis?.trim().toLowerCase();
  const sign = normalized?.startsWith('-') ? -1 : 1;
  const key = normalized?.replace(/^[+-]/, '');

  if (key === 'x') {
    return new THREE.Vector3(sign, 0, 0);
  }

  if (key === 'y') {
    return new THREE.Vector3(0, sign, 0);
  }

  if (key === 'z') {
    return new THREE.Vector3(0, 0, sign);
  }

  return fallback.clone().normalize();
}

function scopePoseQuaternion(pose: SimulatorProbePose, scopeModel: SimulatorScopeModelAsset): THREE.Quaternion {
  const depthAxis = pose.depthAxis.clone().normalize();
  const shaftAxis = scopeModel.lock_to_fan ? cephalicImageAxis(pose) : pose.tangent.clone().normalize();
  const lateralAxis = scopeModel.lock_to_fan
    ? new THREE.Vector3().crossVectors(depthAxis, shaftAxis).normalize()
    : pose.lateralAxis.clone().normalize();
  const worldBasis = new THREE.Matrix4().makeBasis(lateralAxis, depthAxis, shaftAxis);
  const modelBasis = new THREE.Matrix4().makeBasis(
    axisVector(scopeModel.lateral_axis, new THREE.Vector3(1, 0, 0)),
    axisVector(scopeModel.depth_axis, new THREE.Vector3(0, 1, 0)),
    axisVector(scopeModel.shaft_axis, new THREE.Vector3(0, 0, 1)),
  );

  return new THREE.Quaternion().setFromRotationMatrix(worldBasis.multiply(modelBasis.invert()));
}

function anchorCoordinate(minimum: number, maximum: number, mode: 'min' | 'center' | 'max' | undefined): number {
  if (mode === 'min') {
    return minimum;
  }

  if (mode === 'max') {
    return maximum;
  }

  return (minimum + maximum) / 2;
}

function scopeFanApexAnchorLocal(model: THREE.Group, scopeModel: SimulatorScopeModelAsset): THREE.Vector3 {
  if (scopeModel.fan_apex_anchor_point) {
    return toVector(scopeModel.fan_apex_anchor_point);
  }

  const bounds = new THREE.Box3().setFromObject(model);
  if (bounds.isEmpty()) {
    return new THREE.Vector3();
  }

  const anchor = scopeModel.fan_apex_anchor ?? {};
  return new THREE.Vector3(
    anchorCoordinate(bounds.min.x, bounds.max.x, anchor.x),
    anchorCoordinate(bounds.min.y, bounds.max.y, anchor.y),
    anchorCoordinate(bounds.min.z, bounds.max.z, anchor.z),
  );
}

/** Re-pose an already prepared scope model; cheap enough to run per frame while driving. */
function applyScopeModelPose(model: THREE.Group, pose: SimulatorProbePose, scopeModel: SimulatorScopeModelAsset) {
  const apexAnchorLocal = model.userData.apexAnchorLocal as THREE.Vector3;
  const scale = model.userData.scaleMmPerUnit as number;
  const poseQuaternion = scopePoseQuaternion(pose, scopeModel);
  const apexAnchorOffset = apexAnchorLocal.clone().multiplyScalar(scale).applyQuaternion(poseQuaternion);

  model.quaternion.copy(poseQuaternion);
  model.position.copy(pose.position.clone().sub(apexAnchorOffset));
}

function prepareScopeModel(
  template: THREE.Group,
  pose: SimulatorProbePose,
  scopeModel: SimulatorScopeModelAsset,
): THREE.Group {
  const model = template.clone(true);
  // The apex anchor comes from the untransformed clone's bounds; cache it (with the scale) so
  // per-frame re-posing never has to re-measure the model.
  const apexAnchorLocal = scopeFanApexAnchorLocal(model, scopeModel);
  const scale = Number.isFinite(scopeModel.scale_mm_per_unit) ? scopeModel.scale_mm_per_unit : 44;

  model.name = `scope-model:${scopeModel.key}`;
  model.userData.apexAnchorLocal = apexAnchorLocal;
  model.userData.scaleMmPerUnit = scale;
  model.scale.setScalar(scale);
  applyScopeModelPose(model, pose, scopeModel);
  model.traverse((object) => {
    const mesh = object as THREE.Mesh;

    if (!mesh.isMesh) {
      return;
    }

    if (!mesh.geometry.getAttribute('normal')) {
      mesh.geometry.computeVertexNormals();
    }

    mesh.userData.sharedAssetGeometry = true;
    mesh.frustumCulled = false;
    // Dark instrument polymer over the model's own markings: the one thing in the scene that is
    // not tissue, and readable through the airway wall.
    mesh.material = new THREE.MeshPhysicalMaterial({
      clearcoat: 0.6,
      clearcoatRoughness: 0.25,
      color: '#3d464e',
      map: (mesh.material as THREE.MeshStandardMaterial).map,
      metalness: 0.15,
      roughness: 0.4,
    });
    mesh.userData.generatedMaterial = true;
  });

  return model;
}

/** Dark studio backdrop, a little lighter behind the anatomy so its silhouette separates. */
function createBackdrop(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const context = canvas.getContext('2d');
  if (context) {
    const gradient = context.createRadialGradient(128, 118, 10, 128, 128, 178);
    gradient.addColorStop(0, '#2b363c');
    gradient.addColorStop(0.55, '#182025');
    gradient.addColorStop(1, '#0d1113');
    context.fillStyle = gradient;
    context.fillRect(0, 0, 256, 256);
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

export function AnatomyScene({
  activeStructure,
  assets,
  cameraPose,
  caseData,
  celebration = null,
  hiddenStructureIds,
  intersectedStructureIds,
  layers,
  lockView,
  pose,
  questBeacon = null,
  selectedPreset,
  teachingView,
}: {
  activeStructure: string | null;
  assets: SimulatorLoadedAssets;
  cameraPose: SimulatorProbePose;
  caseData: SimulatorCaseManifest;
  /** One-shot particle burst (Station Quest capture); each new nonce plays exactly once. */
  celebration?: { nonce: number; position: Vec3 } | null;
  hiddenStructureIds?: Set<string>;
  intersectedStructureIds: Set<string>;
  layers: SimulatorLayerState;
  lockView?: boolean;
  pose: SimulatorProbePose;
  /** Pulsing target marker for the Station Quest hint. */
  questBeacon?: { position: Vec3 } | null;
  selectedPreset: SimulatorPreset | null;
  teachingView: boolean;
}) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const lockedCameraViewRef = useRef<LockedCameraView | null>(null);
  const rendererRef = useRef<THREE.WebGLRenderer | null>(null);
  // Studio light and backdrop belong to the renderer, so scene rebuilds reuse them.
  const environmentRef = useRef<THREE.Texture | null>(null);
  const backdropRef = useRef<THREE.Texture | null>(null);
  // Nonce of the last celebration burst already played, so scene rebuilds (layer toggles etc.)
  // never replay an old burst.
  const celebrationPlayedRef = useRef(0);
  // Pose and highlight state flow through refs into the render loop (the BronchoscopyView
  // pattern): driving the scope updates transforms per frame instead of rebuilding the scene.
  const poseRef = useRef(pose);
  poseRef.current = pose;
  const cameraPoseRef = useRef(cameraPose);
  cameraPoseRef.current = cameraPose;
  const highlightStateRef = useRef({
    activeStructure,
    intersectedStructureIds,
    selectedStationKey: selectedPreset?.station_key ?? null,
    teachingView,
  });
  highlightStateRef.current = {
    activeStructure,
    intersectedStructureIds,
    selectedStationKey: selectedPreset?.station_key ?? null,
    teachingView,
  };

  // The scene-content effect below re-runs on every pose/layer change, but the WebGL context must
  // NOT be recreated with it: browsers cap the number of live WebGL contexts per page and evict
  // the oldest, which killed the optical pane's context while driving the probe. One renderer is
  // created lazily per mount, reused by every content rebuild, and disposed only on unmount.
  useEffect(
    () => () => {
      environmentRef.current?.dispose();
      backdropRef.current?.dispose();
      rendererRef.current?.dispose();
      rendererRef.current = null;
    },
    [],
  );

  useEffect(() => {
    const container = containerRef.current;

    if (!container) {
      return;
    }

    const width = container.clientWidth || 800;
    const height = container.clientHeight || 600;
    if (!rendererRef.current) {
      rendererRef.current = new THREE.WebGLRenderer({ antialias: true });
      rendererRef.current.setPixelRatio(Math.min(window.devicePixelRatio, 2));
      rendererRef.current.toneMapping = THREE.ACESFilmicToneMapping;
      rendererRef.current.toneMappingExposure = 1.12;
      const pmrem = new THREE.PMREMGenerator(rendererRef.current);
      environmentRef.current = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
      pmrem.dispose();
      backdropRef.current = createBackdrop();
    }
    const renderer = rendererRef.current;
    renderer.setSize(width, height);
    renderer.setClearColor('#101416', 1);
    container.replaceChildren(renderer.domElement);

    const scene = new THREE.Scene();
    scene.background = backdropRef.current;
    scene.environment = environmentRef.current;
    scene.environmentIntensity = 0.55;

    const boundsCenter = toVector(caseData.bounds.center);
    const size = toVector(caseData.bounds.size);
    const sceneRadius = Math.max(size.x, size.y, size.z, 180);
    const freeDriveView = selectedPreset === null;
    // Camera framing recomputes per pose while driving; the render loop eases toward it.
    const cameraFraming = (framingPose: SimulatorProbePose) => {
      const focus = freeDriveView
        ? boundsCenter.clone().lerp(framingPose.position, 0.52).add(new THREE.Vector3(0, 34, 0))
        : framingPose.position.clone().add(framingPose.depthAxis.clone().multiplyScalar(15));
      const position = freeDriveView
        ? focus.clone().add(FREE_DRIVE_ANTERIOR_CAMERA_OFFSET)
        : focus
            .clone()
            .add(framingPose.lateralAxis.clone().multiplyScalar(92))
            .add(framingPose.depthAxis.clone().multiplyScalar(-118))
            .add(framingPose.tangent.clone().multiplyScalar(58))
            .add(new THREE.Vector3(0, 54, 0));
      return { focus, position };
    };
    const initialFraming = cameraFraming(cameraPoseRef.current);
    const lockedCameraView = resolveLockedAnatomyCameraView(lockView, lockedCameraViewRef.current);
    const camera = new THREE.PerspectiveCamera(freeDriveView ? 52 : 42, width / height, 0.1, sceneRadius * 8);
    camera.position.copy(lockedCameraView?.position ?? initialFraming.position);
    camera.lookAt(lockedCameraView?.target ?? initialFraming.focus);

    const cutPlane = layers.cutPlane
      ? new THREE.Plane().setFromNormalAndCoplanarPoint(sectorPlaneNormal(poseRef.current), poseRef.current.position)
      : null;
    if (cutPlane && cutPlane.distanceToPoint(camera.position) > 0) {
      cutPlane.negate();
    }
    const anatomyClippingPlanes = cutPlane ? [cutPlane] : null;
    renderer.localClippingEnabled = Boolean(anatomyClippingPlanes);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.target.copy(lockedCameraView?.target ?? initialFraming.focus);
    controls.enableDamping = true;
    controls.dampingFactor = 0.08;
    controls.rotateSpeed = 0.55;
    controls.zoomSpeed = 0.8;

    scene.add(new THREE.HemisphereLight('#eaf2f8', '#1c1512', 0.5));
    // Key, fill and rim travel with the camera, so the side being looked at is always lit.
    for (const [color, intensity, x, y, z] of [
      ['#fff4e6', 1.9, -0.6, 0.85, 1],
      ['#a9c8ff', 0.4, 1, -0.4, 0.5],
      ['#dfe9ff', 1.1, 0.5, 0.7, -1],
    ] as const) {
      const lamp = new THREE.DirectionalLight(color, intensity);
      lamp.position.set(x, y, z);
      camera.add(lamp, lamp.target);
    }
    scene.add(camera);

    const cleanModel = primaryCleanModel(caseData);
    let cancelled = false;

    // Highlight targets (teaching focus, live sector intersections, hover) restyle in the render
    // loop from highlightStateRef — a highlight change never rebuilds the scene.
    const tissueStructures: TissueStructure[] = [];
    // Whatever stands between the camera and the scope tip thins out; the cut plane already
    // removes the near half, so the window closes while it is on.
    const tissueWindow = createTissueWindow();
    tissueWindow.uWindowStrength.value = anatomyClippingPlanes ? 0 : 1;
    const highlightPoints: Array<{ kind: 'node' | 'vessel'; material: THREE.PointsMaterial; structureId: string }> = [];
    let highlightKey: string | null = null;
    const applyHighlights = () => {
      const {
        activeStructure: active,
        intersectedStructureIds: intersected,
        selectedStationKey,
        teachingView: teaching,
      } = highlightStateRef.current;
      const key = `${active ?? ''}|${selectedStationKey ?? ''}|${teaching ? 1 : 0}|${[...intersected].sort().join(',')}`;

      if (key === highlightKey) {
        return;
      }

      highlightKey = key;
      const focused = (structureId: string) =>
        structureId === 'airway_wall' ||
        structureId === selectedStationKey ||
        structureId === active ||
        intersected.has(structureId);

      for (const structure of tissueStructures) {
        structure.setEmphasis(focused(structure.structureId), teaching);
      }
      for (const entry of highlightPoints) {
        const highlighted = focused(entry.structureId);
        if (entry.kind === 'node') {
          entry.material.opacity = highlighted ? 0.9 : teaching ? 0.1 : 0.48;
          entry.material.size = highlighted ? 2.5 : 1.55;
        } else {
          entry.material.opacity = highlighted ? 0.9 : teaching ? 0.12 : 0.4;
          entry.material.size = highlighted ? 2.25 : 1.2;
        }
      }
    };

    if (cleanModel) {
      loadAnatomyModel(caseData)
        .then((loaded) => {
          if (cancelled || !loaded) {
            return;
          }

          const model = loaded.template.clone(true);
          model.name = `clean-model:${cleanModel.key}`;
          model.applyMatrix4(GLB_SCENE_TO_WEB_MM_MATRIX);
          let visibleMeshCount = 0;
          const meshes: THREE.Mesh[] = [];
          model.traverse((object) => {
            if ((object as THREE.Mesh).isMesh) {
              meshes.push(object as THREE.Mesh);
            }
          });
          for (const mesh of meshes) {
            const structureId = cleanModelStructureId(mesh.name || mesh.parent?.name || '');
            const layer = cleanModelLayer(structureId);
            mesh.visible = Boolean(layers[layer]) && !hiddenStructureIds?.has(structureId);

            if (!mesh.visible) {
              continue;
            }

            visibleMeshCount += 1;
            if (!mesh.geometry.getAttribute('normal')) {
              mesh.geometry.computeVertexNormals();
            }
            tissueStructures.push(
              dressTissueMesh(mesh, {
                clippingPlanes: anatomyClippingPlanes,
                color: loaded.tissue ? null : cleanModelColor(structureId, caseData.color_map),
                layer,
                structureId,
                window: tissueWindow,
              }),
            );
          }
          scene.add(model);
          container.dataset.cleanMeshCount = String(visibleMeshCount);
          // Restyle the freshly loaded meshes on the next frame.
          highlightKey = null;
        })
        .catch((loadError) => {
          console.error('Failed to load simulator anatomy model', loadError);
        });
    }

    if (!cleanModel && layers.airway) {
      const geometry = new THREE.BufferGeometry();
      geometry.setAttribute('position', new THREE.Float32BufferAttribute(assets.airway.vertices.flat(), 3));
      geometry.setIndex(assets.airway.triangles.flat());
      geometry.computeVertexNormals();
      scene.add(
        new THREE.Mesh(
          geometry,
          withClipping(
            new THREE.MeshStandardMaterial({
              color: caseData.color_map.airway ?? '#22c7c9',
              metalness: 0.02,
              opacity: 0.34 + (1 - 0.34) * AIRWAY_TRANSLUCENCY_REDUCTION,
              roughness: 0.66,
              side: THREE.DoubleSide,
              transparent: true,
            }),
            anatomyClippingPlanes,
          ),
        ),
      );
    }

    if (layers.centerline) {
      const group = new THREE.Group();
      for (const polyline of assets.centerlines.polylines) {
        const geometry = new THREE.BufferGeometry().setFromPoints(polyline.points.map(toVector));
        const material = withClipping(
          new THREE.LineBasicMaterial({
            color: selectedPreset && polyline.line_index === selectedPreset.line_index ? '#eef4f2' : '#56666a',
            opacity: selectedPreset && polyline.line_index === selectedPreset.line_index ? 0.82 : 0.28,
            transparent: true,
          }),
          anatomyClippingPlanes,
        );
        group.add(new THREE.Line(geometry, material));
      }
      scene.add(group);
    }

    if (!cleanModel && layers.stations) {
      for (const station of caseData.assets.stations) {
        if (hiddenStructureIds?.has(station.key)) {
          continue;
        }

        const points = assets.stations[station.key]?.points ?? [];
        if (!points.length) {
          continue;
        }

        const stationMaterial = withClipping(
          new THREE.PointsMaterial({
            color: station.color,
            depthWrite: false,
            opacity: 0.48,
            size: 1.55,
            transparent: true,
          }),
          anatomyClippingPlanes,
        );
        highlightPoints.push({ kind: 'node', material: stationMaterial, structureId: station.key });
        scene.add(new THREE.Points(new THREE.BufferGeometry().setFromPoints(points.map(toVector)), stationMaterial));
      }
    }

    if (!cleanModel && layers.vessels) {
      for (const vessel of caseData.assets.vessels) {
        if (hiddenStructureIds?.has(vessel.key)) {
          continue;
        }

        const points = assets.vessels[vessel.key]?.points ?? [];
        if (!points.length) {
          continue;
        }

        const vesselMaterial = withClipping(
          new THREE.PointsMaterial({
            color: vessel.color,
            depthWrite: false,
            opacity: 0.4,
            size: 1.2,
            transparent: true,
          }),
          anatomyClippingPlanes,
        );
        highlightPoints.push({ kind: 'vessel', material: vesselMaterial, structureId: vessel.key });
        scene.add(new THREE.Points(new THREE.BufferGeometry().setFromPoints(points.map(toVector)), vesselMaterial));
      }
    }

    if (layers.nodes) {
      for (const node of caseData.anatomy.nodes) {
        if (hiddenStructureIds?.has(node.station_key) || hiddenStructureIds?.has(node.key)) {
          continue;
        }

        const active =
          isTeachingFocus(node.station_key, selectedPreset, intersectedStructureIds, activeStructure) ||
          activeStructure === node.key;
        const sphere = new THREE.Mesh(
          new THREE.SphereGeometry(active ? node.radius_mm * 1.1 : node.radius_mm, 18, 12),
          withClipping(
            new THREE.MeshStandardMaterial({
              color: node.color,
              opacity: active ? 0.94 : teachingView ? 0.08 : 0.46,
              roughness: 0.5,
              transparent: true,
            }),
            anatomyClippingPlanes,
          ),
        );
        sphere.position.copy(toVector(node.position));
        scene.add(sphere);
      }
    }

    // Scope, contact marker, and sector fan follow the probe pose per frame in the render loop —
    // driving never rebuilds the scene. Dynamic geometry skips frustum culling (stale bounds).
    const scopeGroup = new THREE.Group();
    const scopeModel = caseData.assets.scope_model ?? null;
    let auxShaftPositions: THREE.BufferAttribute | null = null;
    let scopeModelGroup: THREE.Group | null = null;
    let contactMarker: THREE.Mesh | null = null;
    if (!scopeModel || scopeModel.show_auxiliary_shaft !== false) {
      auxShaftPositions = new THREE.BufferAttribute(new Float32Array(6), 3);
      const shaftGeometry = new THREE.BufferGeometry();
      shaftGeometry.setAttribute('position', auxShaftPositions);
      const shaftLine = new THREE.Line(shaftGeometry, new THREE.LineBasicMaterial({ color: '#f5e4c8' }));
      shaftLine.frustumCulled = false;
      scopeGroup.add(shaftLine);
    }

    if (scopeModel) {
      loadGlbModel(scopeModel)
        .then((template) => {
          if (!cancelled) {
            scopeModelGroup = prepareScopeModel(template, poseRef.current, scopeModel);
            scopeGroup.add(scopeModelGroup);
          }
        })
        .catch((loadError) => {
          console.error('Failed to load simulator scope model', loadError);
        });
    } else {
      contactMarker = new THREE.Mesh(
        new THREE.SphereGeometry(3.1, 20, 12),
        new THREE.MeshStandardMaterial({ color: '#f5e166', emissive: '#3a2e05', emissiveIntensity: 0.35 }),
      );
      scopeGroup.add(contactMarker);
    }
    scene.add(scopeGroup);

    let fanPositions: THREE.BufferAttribute | null = null;
    let fanEdgePositions: THREE.BufferAttribute | null = null;
    if (layers.fan) {
      fanPositions = new THREE.BufferAttribute(new Float32Array(9), 3);
      const fanGeometry = new THREE.BufferGeometry();
      fanGeometry.setAttribute('position', fanPositions);
      fanGeometry.setIndex([0, 1, 2]);
      const fan = new THREE.Mesh(
        fanGeometry,
        new THREE.MeshBasicMaterial({
          color: '#8bd4ff',
          depthWrite: false,
          opacity: layers.cutPlane ? 0.12 : 0.18,
          side: THREE.DoubleSide,
          transparent: true,
        }),
      );
      fan.renderOrder = 6;
      fan.frustumCulled = false;
      scene.add(fan);
      fanEdgePositions = new THREE.BufferAttribute(new Float32Array(12), 3);
      const fanEdgeGeometry = new THREE.BufferGeometry();
      fanEdgeGeometry.setAttribute('position', fanEdgePositions);
      const fanEdge = new THREE.Line(
        fanEdgeGeometry,
        new THREE.LineBasicMaterial({ color: '#bfe7ff', opacity: 0.72, transparent: true }),
      );
      fanEdge.renderOrder = 7;
      fanEdge.frustumCulled = false;
      scene.add(fanEdge);
      // The part of the outline inside tissue stays faintly visible, so the plane keeps its shape.
      const fanEdgeHidden = new THREE.Line(
        fanEdgeGeometry,
        new THREE.LineBasicMaterial({ color: '#bfe7ff', depthTest: false, opacity: 0.24, transparent: true }),
      );
      fanEdgeHidden.renderOrder = 7;
      fanEdgeHidden.frustumCulled = false;
      scene.add(fanEdgeHidden);
    }

    const fanDepth = caseData.render_defaults.max_depth_mm;
    const fanHalfWidth = fanDepth * Math.tan(THREE.MathUtils.degToRad(caseData.render_defaults.sector_angle_deg / 2));
    let appliedPose: SimulatorProbePose | null = null;
    const applyProbePose = (probe: SimulatorProbePose) => {
      if (auxShaftPositions) {
        const shaftStart = probe.position.clone().add(probe.tangent.clone().multiplyScalar(-22));
        const shaftEnd = probe.position.clone().add(probe.tangent.clone().multiplyScalar(34));
        auxShaftPositions.setXYZ(0, shaftStart.x, shaftStart.y, shaftStart.z);
        auxShaftPositions.setXYZ(1, shaftEnd.x, shaftEnd.y, shaftEnd.z);
        auxShaftPositions.needsUpdate = true;
      }
      if (scopeModelGroup && scopeModel) {
        applyScopeModelPose(scopeModelGroup, probe, scopeModel);
      }
      contactMarker?.position.copy(probe.position);
      // Aim a little down the beam, so the window holds the tip, its contact and the near field.
      tissueWindow.uFocus.value.copy(probe.position).addScaledVector(probe.depthAxis, fanDepth * 0.25);

      if (fanPositions && fanEdgePositions) {
        const apex = probe.position;
        const imageAxis = cephalicImageAxis(probe);
        const farCenter = apex.clone().add(probe.depthAxis.clone().multiplyScalar(fanDepth));
        const left = farCenter.clone().add(imageAxis.clone().multiplyScalar(-fanHalfWidth));
        const right = farCenter.clone().add(imageAxis.clone().multiplyScalar(fanHalfWidth));
        fanPositions.setXYZ(0, apex.x, apex.y, apex.z);
        fanPositions.setXYZ(1, left.x, left.y, left.z);
        fanPositions.setXYZ(2, right.x, right.y, right.z);
        fanPositions.needsUpdate = true;
        for (const [index, point] of [apex, left, right, apex].entries()) {
          fanEdgePositions.setXYZ(index, point.x, point.y, point.z);
        }
        fanEdgePositions.needsUpdate = true;
      }

      if (cutPlane) {
        cutPlane.setFromNormalAndCoplanarPoint(sectorPlaneNormal(probe), probe.position);
        if (cutPlane.distanceToPoint(camera.position) > 0) {
          cutPlane.negate();
        }
      }
    };
    applyProbePose(poseRef.current);
    appliedPose = poseRef.current;

    // While driving, the unlocked camera eases toward the framing for the latest pose, then
    // releases so free orbiting is never fought when the scope is at rest.
    let followFraming: { focus: THREE.Vector3; position: THREE.Vector3 } | null = null;
    let followedCameraPose: SimulatorProbePose = cameraPoseRef.current;

    // Station Quest hint beacon: a camera-facing pulsing halo with a core glow and a vertical
    // light column, animated in the render loop below.
    let beaconHalo: THREE.Mesh | null = null;
    let beaconCore: THREE.Mesh | null = null;
    let beaconBeam: THREE.Mesh | null = null;
    if (questBeacon) {
      const beaconGroup = new THREE.Group();
      const beaconColor = '#ffd166';
      beaconHalo = new THREE.Mesh(
        new THREE.TorusGeometry(9, 0.7, 12, 48),
        new THREE.MeshBasicMaterial({ color: beaconColor, depthWrite: false, opacity: 0.9, transparent: true }),
      );
      beaconCore = new THREE.Mesh(
        new THREE.SphereGeometry(3.2, 18, 12),
        new THREE.MeshBasicMaterial({ color: beaconColor, depthWrite: false, opacity: 0.55, transparent: true }),
      );
      beaconBeam = new THREE.Mesh(
        new THREE.CylinderGeometry(0.7, 0.7, 70, 10, 1, true),
        new THREE.MeshBasicMaterial({ color: beaconColor, depthWrite: false, opacity: 0.22, transparent: true }),
      );
      beaconBeam.position.y = 35;
      for (const part of [beaconHalo, beaconCore, beaconBeam]) {
        part.userData.generatedMaterial = true;
        part.renderOrder = 7;
        beaconGroup.add(part);
      }
      beaconGroup.position.copy(toVector(questBeacon.position));
      scene.add(beaconGroup);
    }

    // Station Quest capture burst: a one-shot expanding particle shell, played once per nonce.
    let burstPoints: THREE.Points | null = null;
    let burstVelocities: Float32Array | null = null;
    let burstStartMs = 0;
    let burstOrigin: THREE.Vector3 | null = null;
    const BURST_DURATION_MS = 1400;
    if (celebration && celebrationPlayedRef.current !== celebration.nonce) {
      celebrationPlayedRef.current = celebration.nonce;
      const particleCount = 110;
      const positions = new Float32Array(particleCount * 3);
      const colors = new Float32Array(particleCount * 3);
      burstVelocities = new Float32Array(particleCount * 3);
      burstOrigin = toVector(celebration.position);
      const origin = burstOrigin;
      const palette = [new THREE.Color('#ffd166'), new THREE.Color('#8bd4ff'), new THREE.Color('#93c56f')];
      for (let index = 0; index < particleCount; index += 1) {
        positions[index * 3] = origin.x;
        positions[index * 3 + 1] = origin.y;
        positions[index * 3 + 2] = origin.z;
        // Random unit direction scaled to 24-62 mm/s so the shell reads as a firework.
        const theta = Math.random() * Math.PI * 2;
        const z = Math.random() * 2 - 1;
        const planar = Math.sqrt(Math.max(0, 1 - z * z));
        const speed = 24 + Math.random() * 38;
        burstVelocities[index * 3] = planar * Math.cos(theta) * speed;
        burstVelocities[index * 3 + 1] = planar * Math.sin(theta) * speed;
        burstVelocities[index * 3 + 2] = z * speed;
        const color = palette[index % palette.length];
        colors[index * 3] = color.r;
        colors[index * 3 + 1] = color.g;
        colors[index * 3 + 2] = color.b;
      }
      const burstGeometry = new THREE.BufferGeometry();
      burstGeometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
      burstGeometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
      burstPoints = new THREE.Points(
        burstGeometry,
        new THREE.PointsMaterial({
          depthWrite: false,
          opacity: 1,
          size: 2.6,
          transparent: true,
          vertexColors: true,
        }),
      );
      burstPoints.userData.generatedMaterial = true;
      burstPoints.renderOrder = 8;
      burstStartMs = performance.now();
      scene.add(burstPoints);
    }

    // Size sync shared by the ResizeObserver and the render loop, so focus-layout pane swaps
    // apply on the next frame even when observer delivery lags the grid reflow.
    let viewWidth = width;
    let viewHeight = height;
    const applyViewSize = (nextWidth: number, nextHeight: number) => {
      if (!nextWidth || !nextHeight || (nextWidth === viewWidth && nextHeight === viewHeight)) {
        return;
      }
      viewWidth = nextWidth;
      viewHeight = nextHeight;
      renderer.setSize(nextWidth, nextHeight);
      camera.aspect = nextWidth / nextHeight;
      camera.updateProjectionMatrix();
    };

    let frameId = 0;
    const render = () => {
      applyViewSize(container.clientWidth, container.clientHeight);

      const currentPose = poseRef.current;
      if (currentPose !== appliedPose) {
        appliedPose = currentPose;
        applyProbePose(currentPose);
      }

      const currentCameraPose = cameraPoseRef.current;
      if (currentCameraPose !== followedCameraPose) {
        followedCameraPose = currentCameraPose;
        if (!lockView) {
          followFraming = cameraFraming(currentCameraPose);
        }
      }
      if (followFraming) {
        camera.position.lerp(followFraming.position, 0.16);
        controls.target.lerp(followFraming.focus, 0.16);
        if (
          camera.position.distanceToSquared(followFraming.position) < 0.25 &&
          controls.target.distanceToSquared(followFraming.focus) < 0.25
        ) {
          camera.position.copy(followFraming.position);
          controls.target.copy(followFraming.focus);
          followFraming = null;
        }
      }

      applyHighlights();
      controls.update();

      if (beaconHalo && beaconCore && beaconBeam) {
        const pulse = performance.now() / 1000;
        const wave = (Math.sin(pulse * 3.4) + 1) / 2;
        beaconHalo.scale.setScalar(1 + wave * 0.45);
        beaconHalo.lookAt(camera.position);
        (beaconHalo.material as THREE.MeshBasicMaterial).opacity = 0.45 + wave * 0.45;
        beaconCore.scale.setScalar(0.85 + wave * 0.5);
        (beaconBeam.material as THREE.MeshBasicMaterial).opacity = 0.12 + wave * 0.18;
      }

      if (burstPoints && burstVelocities && burstOrigin) {
        const elapsedMs = performance.now() - burstStartMs;
        if (elapsedMs >= BURST_DURATION_MS) {
          scene.remove(burstPoints);
          burstPoints.geometry.dispose();
          disposeMaterial(burstPoints.material);
          burstPoints = null;
          burstVelocities = null;
        } else {
          const seconds = elapsedMs / 1000;
          const ease = 1 - Math.pow(1 - Math.min(elapsedMs / BURST_DURATION_MS, 1), 2);
          const positionAttribute = burstPoints.geometry.getAttribute('position') as THREE.BufferAttribute;
          const origin = burstOrigin;
          for (let index = 0; index < positionAttribute.count; index += 1) {
            positionAttribute.setXYZ(
              index,
              origin.x + burstVelocities[index * 3] * ease,
              // Gravity settle so the shell falls like sparks rather than only expanding.
              origin.y + burstVelocities[index * 3 + 1] * ease - 14 * seconds * seconds,
              origin.z + burstVelocities[index * 3 + 2] * ease,
            );
          }
          positionAttribute.needsUpdate = true;
          (burstPoints.material as THREE.PointsMaterial).opacity = 1 - elapsedMs / BURST_DURATION_MS;
        }
      }

      renderer.render(scene, camera);
      frameId = window.requestAnimationFrame(render);
    };
    render();

    const resizeObserver = new ResizeObserver(() => {
      applyViewSize(container.clientWidth, container.clientHeight);
    });
    resizeObserver.observe(container);

    return () => {
      lockedCameraViewRef.current = {
        position: camera.position.clone(),
        target: controls.target.clone(),
      };
      cancelled = true;
      window.cancelAnimationFrame(frameId);
      resizeObserver.disconnect();
      controls.dispose();
      // The renderer (and its WebGL context) persists across content rebuilds; the unmount-only
      // effect above owns its disposal.
      scene.traverse((object) => {
        const mesh = object as THREE.Mesh;
        if (mesh.geometry && !mesh.userData.sharedAssetGeometry) {
          mesh.geometry.dispose();
        }
        if (mesh.userData.generatedMaterial) {
          disposeMaterial(mesh.material);
        }
      });
    };
    // Pose, camera pose, highlight set, hover, and teaching-view state deliberately stay OUT of
    // these deps — they stream through refs into the render loop above, so driving the scope never
    // tears the scene down.
  }, [assets, caseData, celebration, hiddenStructureIds, layers, lockView, questBeacon, selectedPreset]);

  return (
    <div
      className="simulator-scene-canvas"
      data-clean-model={primaryCleanModel(caseData)?.asset ?? ''}
      data-fan-depth-axis={pose.depthAxis.toArray().map((value) => value.toFixed(3)).join(',')}
      data-fan-image-axis={cephalicImageAxis(pose).toArray().map((value) => value.toFixed(3)).join(',')}
      data-scope-model={caseData.assets.scope_model?.asset ?? ''}
      ref={containerRef}
    />
  );
}
