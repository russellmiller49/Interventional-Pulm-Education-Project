import * as THREE from 'three'

import { ecmoSceneLabelName } from '../../content/circuitSceneAnchors'
import type { SupportMode } from '../../engine/types'
import {
  BLENDER_MODEL_BOUNDS,
  BLENDER_OUTLET_LOCAL,
  BLENDER_PLACEMENT,
  CONSOLE_MODEL_BOUNDS,
  CONSOLE_PLACEMENT,
  DRAINAGE_CLAMP_U,
  FLOOR_Y,
  PATIENT_POSITION,
  PATIENT_SCALE,
  RETURN_CLAMP_U,
} from './constants'
import { groundAsset } from './grounding'

// Pure scene geometry: every curve, anchor, and label position for the bedside
// scene, derived from patient-local anchors so the runtime scene and the
// offline Blender preview harness share one source of truth. No react and no
// @react-three imports — node scripts import this file directly.

export interface CircuitLabel {
  id: string
  text: string
  position: THREE.Vector3
  /**
   * The object itself: the point a leader line ends on.
   *
   * `position` is where a pill used to rest, offset from its object so that eight pills did not
   * pile on each other. The overview now sets its pills in rails along the top and bottom of the
   * view, off the model, and draws a line from each to the object it names; that line has to end
   * on the object, not beside it.
   */
  target: THREE.Vector3
}

export interface AccessSite {
  position: THREE.Vector3
  ringColorKey: 'drainageRing' | 'returnVeinRing' | 'returnArteryRing'
  site: 'drainage' | 'return'
}

export interface CircuitLayout {
  supportMode: SupportMode
  drainageInsertion: THREE.Vector3
  returnInsertion: THREE.Vector3
  drainageSite: AccessSite
  returnSite: AccessSite
  drainageCannula: THREE.CatmullRomCurve3
  returnCannula: THREE.CatmullRomCurve3
  drainageLine: THREE.CatmullRomCurve3
  returnLine: THREE.CatmullRomCurve3
  sweepLine: THREE.CatmullRomCurve3
  /** VA only: distal perfusion catheter teeing off the return limb, directed caudally. */
  dpc: THREE.CatmullRomCurve3 | null
  drainageClampU: number
  returnClampU: number
  hlsModulePosition: THREE.Vector3
  pumpInlet: THREE.Vector3
  oxygenatorOutlet: THREE.Vector3
  sensorPosition: THREE.Vector3
  sensorTangent: THREE.Vector3
  /** World box the grounded, rotated console occupies. Labels and the holder arm derive from it. */
  consoleOrigin: THREE.Vector3
  consoleBounds: THREE.Box3
  /** Where the HLS holder arm meets the console, on its upper body rather than in mid-air. */
  consoleHolderAnchor: THREE.Vector3
  labels: readonly CircuitLabel[]
}

/**
 * The console, stood up and grounded once for the whole scene.
 *
 * Derived rather than authored: the label anchors and the holder arm all hang off these numbers, so
 * changing the placement moves them together instead of leaving a label floating over empty floor.
 */
export const consolePlacement = groundAsset(CONSOLE_MODEL_BOUNDS, CONSOLE_PLACEMENT, FLOOR_Y)

/** The sweep-gas blender, grounded like the console. */
export const blenderPlacement = groundAsset(BLENDER_MODEL_BOUNDS, BLENDER_PLACEMENT, FLOOR_Y)

/** World position of the blender's mixed-gas outlet stub — the sweep line origin. */
export const blenderOutlet = new THREE.Vector3(...BLENDER_OUTLET_LOCAL)
  .applyEuler(new THREE.Euler(...BLENDER_PLACEMENT.rotation))
  .multiplyScalar(BLENDER_PLACEMENT.scale)
  .add(blenderPlacement.origin)

export function patientWorldPoint(x: number, y: number, z: number): THREE.Vector3 {
  return new THREE.Vector3(
    PATIENT_POSITION[0] + x * PATIENT_SCALE,
    PATIENT_POSITION[1] + y * PATIENT_SCALE,
    PATIENT_POSITION[2] + z * PATIENT_SCALE,
  )
}

const vec = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z)

// Patient-local access anchors, named by the patient's own side (see
// PATIENT_LEFT_AXIS: the patient's left is +x, the right is −x). Drainage is
// from the patient's RIGHT femoral vein. The patient's LEFT groin carries the
// return access: vein for VV, artery (lateral to the vein, per NAVL) for VA,
// with the distal perfusion catheter below it. The pressure-zone map draws the
// same groins in its anterior view.
//
// These were GROIN_VEIN_LEFT (−x), GROIN_VEIN_RIGHT and GROIN_ARTERY_RIGHT
// (+x): left and right of the model's x axis, not of the patient. Only the
// names changed (ECMO-OWNER-12, 2026-11-10); every coordinate is as it was.
//
// Each y is the skin height the builder prints for that point (build-bedside.py), a few millimetres
// proud so the dressing sits on the skin. `b7-asset-contracts.test.ts` measures them on the model.
const GROIN_VEIN_PATIENT_RIGHT = patientWorldPoint(-0.085, 0.109, 0.09)
const GROIN_VEIN_PATIENT_LEFT = patientWorldPoint(0.085, 0.109, 0.09)
const GROIN_ARTERY_PATIENT_LEFT = patientWorldPoint(0.112, 0.101, 0.085)
const DPC_ENTRY = patientWorldPoint(0.108, 0.077, 0.154)

// Line hubs where cannulas meet circuit tubing, on the near bed edge.
const DRAINAGE_HUB = vec(-0.73, -0.08, 0.08)
const RETURN_HUB = vec(-0.71, -0.1, -0.13)

// Integrated HLS module (pump head under oxygenator) on the console holder.
// Positioned within holder-arm reach of the console's module-facing side
// (the B7 console's holder plate faces −X/−Z under its −0.35 yaw); the old
// (0.9, −0.05, 0.3) sat 0.65 m from the console body, so the disposable read
// as floating on a pedestal in mid-air rather than carried by the console.
const HLS_MODULE = vec(0.57, -0.05, 0.33)
const PUMP_INLET = vec(0.57, -0.3, 0.37)
const OXYGENATOR_OUTLET = vec(0.43, 0.1, 0.23)
// The sweep line now leaves a MODELED gas source: the pole-mounted air/O2
// blender's outlet stub (see BLENDER_PLACEMENT). Its floor-origin predecessor
// existed only because nothing represented the source.
const SWEEP_CAP = vec(0.6, 0.24, 0.44)

function curve(points: THREE.Vector3[]): THREE.CatmullRomCurve3 {
  return new THREE.CatmullRomCurve3(points, false, 'centripetal', 0.5)
}

export function buildCircuitLayout(supportMode: SupportMode): CircuitLayout {
  const drainageInsertion = GROIN_VEIN_PATIENT_RIGHT
  const returnInsertion = supportMode === 'va' ? GROIN_ARTERY_PATIENT_LEFT : GROIN_VEIN_PATIENT_LEFT

  // Both cannulas enter toward the head, so outside the skin they run toward the feet first. The
  // drainage cannula then lies across the thighs to the near bed edge and the return cannula goes
  // straight to it, so they never cross over the abdomen (owner-approved routing, B7 follow-up).
  const drainageCannula = curve([
    drainageInsertion,
    patientWorldPoint(-0.088, 0.13, 0.15),
    patientWorldPoint(-0.05, 0.106, 0.31),
    patientWorldPoint(0.09, 0.1, 0.46),
    patientWorldPoint(0.3, 0.1, 0.55),
    patientWorldPoint(0.52, 0.2, 0.51),
    DRAINAGE_HUB,
  ])
  const returnCannula = curve([
    RETURN_HUB,
    patientWorldPoint(0.57, 0.24, 0.26),
    patientWorldPoint(0.4, 0.13, 0.31),
    patientWorldPoint(0.22, 0.118, 0.25),
    returnInsertion.clone().add(vec(0.022, 0.024, 0.062)),
    returnInsertion,
  ])

  const drainageLine = curve([
    DRAINAGE_HUB,
    vec(-0.52, 0.02, 0.28),
    vec(-0.24, 0.08, 0.44),
    vec(0.08, -0.03, 0.44),
    vec(0.36, -0.22, 0.4),
    PUMP_INLET,
  ])
  const returnLine = curve([
    OXYGENATOR_OUTLET,
    vec(0.5, 0.2, 0.0),
    vec(0.44, 0.1, -0.28),
    vec(0.14, -0.03, -0.46),
    vec(-0.24, 0.0, -0.4),
    vec(-0.53, -0.05, -0.26),
    RETURN_HUB,
  ])
  // From the blender outlet, drooping toward the floor and rounding the
  // console's near corner (never through its oriented box) up to the
  // oxygenator's sweep cap.
  const sweepLine = curve([
    blenderOutlet.clone(),
    vec(1.62, -0.3, 1.2),
    vec(1.05, -0.55, 1.22),
    vec(0.6, -0.3, 0.85),
    vec(0.45, -0.02, 0.55),
    SWEEP_CAP,
  ])

  // The perfusion catheter enters below the arterial cannula and points down the leg. Its line
  // loops back over the drape and is fed from the side of the return cannula.
  const dpc =
    supportMode === 'va'
      ? curve([
          DPC_ENTRY,
          patientWorldPoint(0.1, 0.098, 0.125),
          patientWorldPoint(0.076, 0.1, 0.128),
          patientWorldPoint(0.062, 0.086, 0.18),
          patientWorldPoint(0.085, 0.082, 0.26),
          patientWorldPoint(0.18, 0.084, 0.33),
          patientWorldPoint(0.3, 0.104, 0.335),
          returnCannula.getPointAt(0.42),
        ])
      : null

  const sensorU = 0.12
  const sensorPosition = returnLine.getPointAt(sensorU)
  const sensorTangent = returnLine.getTangentAt(sensorU).normalize()

  // Label anchors fan out around the objects they name. At the default camera
  // the old offsets stacked five pills over the groin and two over the HLS
  // module (owner screenshots, B7); each label now takes its own quadrant —
  // sites toward the feet-left / head-right, clamps split head/feet side,
  // module and sensor vertically separated — while staying adjacent to its
  // object after modest orbiting.
  /*
   * The words come from `content/circuitSceneAnchors.ts`, which is the same table the circuit walk
   * reads to tell a learner in words which object it has just lit. This file still owns every
   * position; it no longer owns any prose, so the two cannot drift.
   */
  const labelText = (id: string) => ecmoSceneLabelName(id, supportMode)

  const labels: CircuitLabel[] = [
    {
      id: 'drainage-site',
      text: labelText('drainage-site'),
      position: drainageInsertion.clone().add(vec(-0.42, -0.06, 0.52)),
      target: drainageInsertion.clone(),
    },
    {
      id: 'return-site',
      text: labelText('return-site'),
      position: returnInsertion.clone().add(vec(0.16, -0.26, -0.72)),
      target: returnInsertion.clone(),
    },
    ...(supportMode === 'va'
      ? [
          {
            id: 'dpc',
            text: labelText('dpc'),
            position: DPC_ENTRY.clone().add(vec(0.24, 0.0, 0.42)),
            target: DPC_ENTRY.clone(),
          },
        ]
      : []),
    {
      id: 'drainage-clamp',
      text: labelText('drainage-clamp'),
      position: drainageLine
        .getPointAt(DRAINAGE_CLAMP_U)
        .clone()
        .add(vec(0.05, 0.34, 0.3)),
      target: drainageLine.getPointAt(DRAINAGE_CLAMP_U).clone(),
    },
    {
      id: 'return-clamp',
      text: labelText('return-clamp'),
      position: returnLine
        .getPointAt(RETURN_CLAMP_U)
        .clone()
        .add(vec(-0.1, 0.62, -0.35)),
      target: returnLine.getPointAt(RETURN_CLAMP_U).clone(),
    },
    {
      id: 'hls-module',
      text: labelText('hls-module'),
      position: HLS_MODULE.clone().add(vec(-0.1, 0.72, 0.05)),
      target: HLS_MODULE.clone().add(vec(0, 0.12, 0)),
    },
    {
      id: 'sensor',
      text: labelText('sensor'),
      position: sensorPosition.clone().add(vec(-0.85, -0.42, -0.7)),
      target: sensorPosition.clone(),
    },
    {
      // The blender is modeled now, so the label names the device. Anchored
      // just above the outlet, which keeps it beside both the mixer box and
      // the start of the sweep line.
      id: 'sweep',
      text: labelText('sweep'),
      position: blenderOutlet.clone().add(vec(-0.12, 0.08, -0.04)),
      target: blenderOutlet.clone(),
    },
    {
      // Sits just above the transformed console box, so it stays on the console when the placement
      // changes. It was a fixed 0.62 m, which floated 0.70 m clear of the model it names.
      id: 'console',
      text: labelText('console'),
      position: vec(
        // Offset outboard of the HLS module so the pill reads as the console's, not the pump's.
        consolePlacement.origin.x + 0.26,
        consolePlacement.worldBounds.max.y + 0.2,
        consolePlacement.origin.z + 0.1,
      ),
      // The console's own body: the middle of its screen face, well inside its box.
      target: consolePlacement.worldBounds.getCenter(new THREE.Vector3()).add(vec(0, 0.2, 0)),
    },
  ]

  return {
    supportMode,
    drainageInsertion,
    returnInsertion,
    drainageSite: { position: drainageInsertion, ringColorKey: 'drainageRing', site: 'drainage' },
    returnSite: {
      position: returnInsertion,
      ringColorKey: supportMode === 'va' ? 'returnArteryRing' : 'returnVeinRing',
      site: 'return',
    },
    drainageCannula,
    returnCannula,
    drainageLine,
    returnLine,
    sweepLine,
    dpc,
    drainageClampU: DRAINAGE_CLAMP_U,
    returnClampU: RETURN_CLAMP_U,
    hlsModulePosition: HLS_MODULE,
    pumpInlet: PUMP_INLET,
    oxygenatorOutlet: OXYGENATOR_OUTLET,
    sensorPosition,
    sensorTangent,
    // Cloned per layout: `consolePlacement` is computed once at module load, and handing every
    // caller the same Box3 would let one consumer's `translate` move the console for all of them.
    consoleOrigin: consolePlacement.origin.clone(),
    consoleBounds: consolePlacement.worldBounds.clone(),
    consoleHolderAnchor: new THREE.Vector3(
      consolePlacement.origin.x - 0.18,
      consolePlacement.worldBounds.max.y - 0.06,
      consolePlacement.origin.z - 0.05,
    ),
    labels,
  }
}
