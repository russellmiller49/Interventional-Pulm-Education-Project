import * as THREE from 'three'

// Pure constants shared by the R3F scene and the offline render harness.
// Keep this file free of react/@react-three imports so node scripts can load it.

export const ASSET_ROOT = '/models/cardiohelp-ecmo'
export const PATIENT_ASSET = `${ASSET_ROOT}/bedside-v1/patient.glb`
export const FURNITURE_ASSET = `${ASSET_ROOT}/bedside-v1/furniture.glb`
/** The site's own Draco decoder, for the two bedside models. */
export const DRACO_PATH = '/fluoroview/draco/'
export const CONSOLE_ASSET = `${ASSET_ROOT}/cardiohelp-console.glb`
export const OXYGENATOR_ASSET = `${ASSET_ROOT}/oxygenator.glb`
export const CLAMP_ASSET = `${ASSET_ROOT}/circuit-clamp.glb`
export const SENSOR_ASSET = `${ASSET_ROOT}/hls-sensor-connector.glb`
export const BLENDER_ASSET = `${ASSET_ROOT}/sweep-gas-blender.glb`

export const PATIENT_POSITION: [number, number, number] = [-1.35, -0.405, -0.3]
export const PATIENT_SCALE = 0.92

/**
 * Which way the patient's own left points, in the patient model's frame.
 *
 * `patient.glb` is authored supine in the runtime frame: head toward −z, feet toward
 * +z, anterior surface up (+y). It is placed with a positive scale and no rotation. A supine
 * patient's left is superior × anterior, which here is (0, 0, −1) × (0, 1, 0) = (+1, 0, 0). So the
 * patient's LEFT is +x and the patient's RIGHT is −x.
 *
 * That is the opposite of the viewer's-frame naming the asset scripts use ("x right";
 * `left_vein` at −x in `scripts/cardiohelp-ecmo/build_fidelity_assets.py`). Reading those names as
 * anatomy is how ECMO-OWNER-12 came to record the scene and the pressure-zone map as draining from
 * opposite groins when they drain from the same one. `circuit-map-laterality.test.tsx` checks this
 * axis against the model file.
 */
export const PATIENT_LEFT_AXIS: [number, number, number] = [1, 0, 0]
/** The deck of the equipment cart: what the console and the blender stand on. */
export const FLOOR_Y = -0.72
/** The floor of the room, under the bed and the cart (`build-bedside.py`, FLOOR and DECK). */
export const ROOM_FLOOR_Y = -1

/**
 * The console GLB's model-local bounding box, measured from `cardiohelp-console.glb`.
 *
 * Held here rather than read at runtime so `layout.ts` stays free of asset loading and the label
 * anchors can be computed in node and in jest. `bedside-scene-geometry.test.ts` reads the GLB's own
 * POSITION accessor and fails if this drifts from the shipped asset.
 */
export const CONSOLE_MODEL_BOUNDS = {
  min: [-0.334, -0.4725, -0.3928],
  max: [0.334, 0.4725, 0.3928],
} as const

/**
 * Where the console stands, and which way up.
 *
 * The B7 console (scripts/cardiohelp-ecmo/build_fidelity_assets.py, owner-approved Gate 1
 * 2026-08-11) is authored upright: base at local −Y, carry hoop at +Y, operated face on +Z. The
 * legacy supplied-scan asset was authored base-up and needed a flip about X ([π, yaw, 0]) to stand;
 * that flip is retired with the asset.
 *
 * Read the render, not the numbers, if you change this. The B5.1 lesson stands: geometric metrics
 * (flat contact area, support span, mass distribution) do not discriminate orientations for a
 * cage-framed unit, and the owner-confirmed render is the arbiter. The offline harness in
 * `scripts/cardiohelp-ecmo/` renders the same placement this scene uses.
 *
 * Order is three.js 'XYZ'. Single source of truth: the runtime scene, the label layout and the
 * offline Blender harness all read this.
 */
export const CONSOLE_PLACEMENT = {
  x: 1.17,
  z: 0.56,
  rotation: [0, -0.35, 0] as [number, number, number],
  scale: 1,
} as const

/**
 * The sweep-gas air/O2 blender's model-local bounding box and placement.
 *
 * Measured from `sweep-gas-blender.glb` (build_fidelity_assets.py); origin at
 * the pole base, mixer and flowmeters offset toward +x. The outlet is the tip
 * of the green mixed-gas stub — the sweep line begins there, so the tubing
 * visibly leaves a modeled gas source instead of rising out of the floor.
 */
export const BLENDER_MODEL_BOUNDS = {
  min: [-0.17, -0.014, -0.17],
  max: [0.2978, 1.396, 0.17],
} as const

export const BLENDER_PLACEMENT = {
  x: 1.75,
  z: 0.96,
  rotation: [0, -0.35, 0] as [number, number, number],
  scale: 1,
} as const

/**
 * Yaw of the HLS oxygenator on its pump head, shared by the runtime scene and
 * the offline harness (each used to hardcode its own copy, tuned for the old
 * scan's arbitrary frame). The B7 module's label face is authored on +Z; this
 * turns it toward the default camera.
 */
export const OXYGENATOR_ROTATION: [number, number, number] = [0, 0.6, 0]

/** Mixed-gas outlet stub tip in the blender's local frame (three.js axes). */
export const BLENDER_OUTLET_LOCAL: [number, number, number] = [0.29, 0.93, 0.03]

// Seen from beyond the foot of the bed, a little to the console's side: the patient and the console
// are then at nearly the same distance, both groins face the viewer, and so does the console's screen.
export const CAMERA_POSITION: [number, number, number] = [2.0, 2.65, 5.6]
export const CAMERA_TARGET: [number, number, number] = [-0.35, -0.12, 0.0]
export const CAMERA_FOV = 36

/** Tube outer-wall and blood-core radii per limb role. */
export const TUBE_RADII = {
  circuitWall: 0.033,
  circuitCore: 0.024,
  cannulaWall: 0.018,
  cannulaCore: 0.0135,
  sweepWall: 0.022,
  sweepCore: 0.013,
  dpc: 0.009,
} as const

/** Curve parameter of each clamp station along its circuit limb ("near patient"). */
export const DRAINAGE_CLAMP_U = 0.18
export const RETURN_CLAMP_U = 0.88

export const PALETTE = {
  background: '#0b1b20',
  floor: '#5f7a80',
  tubeWall: '#dfeef0',
  sweepGas: '#5ed8df',
  dressingFilm: '#dcece8',
  drainageRing: '#5c7897',
  returnVeinRing: '#d85b6b',
  returnArteryRing: '#c62839',
  dpcLine: '#e8ecef',
  pumpHousing: '#e9f1f2',
  rotorRunning: '#71e1e5',
  rotorStopped: '#5f7478',
  holderArm: '#3d5259',
} as const

const VENOUS_BLOOD = new THREE.Color('#38060f')
const ARTERIAL_BLOOD = new THREE.Color('#d3202b')

/**
 * Blood tint as a function of oxygen saturation (0-1). Dark venous up to 70%,
 * bright arterial at 100%, smooth in between — so drainage blood lightens
 * automatically during recirculation and return blood darkens with a failing
 * oxygenator, straight from engine state.
 */
export function bloodColor(saturation: number): THREE.Color {
  const clamped = Math.min(1, Math.max(0, saturation))
  const t = Math.min(1, Math.max(0, (clamped - 0.7) / 0.3))
  const smooth = t * t * (3 - 2 * t)
  return VENOUS_BLOOD.clone().lerp(ARTERIAL_BLOOD, smooth)
}
