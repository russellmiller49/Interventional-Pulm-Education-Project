'use client'

import { useEffect, useMemo, useRef, useState } from 'react'
import { Clone, OrbitControls, useGLTF } from '@react-three/drei'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import type { OrbitControls as OrbitControlsImpl } from 'three-stdlib'

import type { EcmoSimulationState, SimulationAction } from '../../engine'
import {
  BLENDER_ASSET,
  BLENDER_MODEL_BOUNDS,
  BLENDER_PLACEMENT,
  bloodColor,
  CAMERA_TARGET,
  CAMERA_POSITION,
  CONSOLE_ASSET,
  CONSOLE_MODEL_BOUNDS,
  CONSOLE_PLACEMENT,
  FLOOR_Y,
  FURNITURE_ASSET,
  PALETTE,
  PATIENT_ASSET,
  PATIENT_POSITION,
  PATIENT_SCALE,
  ROOM_FLOOR_Y,
  SENSOR_ASSET,
  TUBE_RADII,
} from './constants'
import { drainageChatterActive } from './chatter'
import { applyBedsidePanFrameRules, lockBedsidePanOnNewInstance } from './panning'
import { bedsideViewWindow } from './framing'
import { groundAsset, type AssetPlacement, type ModelBounds } from './grounding'
import { buildCircuitLayout } from './layout'
import { FlowTube } from './FlowTube'
import { StaticFlowArrows } from './StaticFlowArrows'
import { PatientAccessSite } from './PatientAccessSite'
import { HlsModule } from './HlsModule'
import { InteractiveClamp } from './InteractiveClamp'
import { SceneLabels } from './SceneLabels'

const SWEEP_TINT = new THREE.Color(PALETTE.sweepGas)
const FLOOR_RADIUS = 4.2
const FLOOR_CENTRE = [0.1, 0.1] as const

/**
 * Clone a GLB so the *transformed* asset rests on the floor.
 *
 * The bounding box is taken after the rotation and scale are applied, not before. Grounding on the
 * unrotated box only ever worked for a yaw; the console needs a roll to stand on its base, and a
 * rolled asset placed by its unrotated `min.y` sinks through the floor or hovers above it.
 *
 * `bounds` is the model-local box, authored in constants rather than measured from the loaded GLB,
 * so the label layout and the offline harness ground the asset the same way this does without
 * having to load it.
 */
function GroundedAsset({
  url,
  bounds,
  placement,
}: {
  url: string
  bounds: ModelBounds
  placement: AssetPlacement
}) {
  const { scene } = useGLTF(url)
  const origin = useMemo(() => groundAsset(bounds, placement, FLOOR_Y).origin, [bounds, placement])
  return (
    <group position={origin} rotation={placement.rotation} scale={placement.scale}>
      <Clone object={scene} castShadow receiveShadow />
    </group>
  )
}

/** A pool of light on the floor that fades into the background, with soft shade under the furniture. */
function RoomFloor() {
  const texture = useMemo(() => {
    const canvas = document.createElement('canvas')
    canvas.width = 512
    canvas.height = 512
    const context = canvas.getContext('2d')
    if (context) {
      const size = FLOOR_RADIUS * 2
      const px = (metres: number) => ((metres + FLOOR_RADIUS) / size) * 512
      const pool = context.createRadialGradient(256, 256, 60, 256, 256, 256)
      pool.addColorStop(0, 'rgba(255, 255, 255, 1)')
      pool.addColorStop(0.55, 'rgba(255, 255, 255, 0.8)')
      pool.addColorStop(1, 'rgba(255, 255, 255, 0)')
      context.fillStyle = pool
      context.fillRect(0, 0, 512, 512)
      context.globalCompositeOperation = 'source-atop'
      context.filter = 'blur(12px)'
      context.fillStyle = 'rgba(8, 22, 27, 0.62)'
      context.fillRect(
        px(-1.9 - FLOOR_CENTRE[0]),
        px(-1.3 - FLOOR_CENTRE[1]),
        px(1.1) - px(0),
        px(2) - px(0),
      )
      context.translate(
        px(CONSOLE_PLACEMENT.x - FLOOR_CENTRE[0]),
        px(CONSOLE_PLACEMENT.z - FLOOR_CENTRE[1]),
      )
      context.rotate(-CONSOLE_PLACEMENT.rotation[1])
      context.fillRect(px(-0.4) - 256, px(-0.4) - 256, px(1.28) - 256, px(0.85) - 256)
    }
    const canvasTexture = new THREE.CanvasTexture(canvas)
    canvasTexture.colorSpace = THREE.SRGBColorSpace
    return canvasTexture
  }, [])

  useEffect(() => () => texture.dispose(), [texture])

  return (
    <mesh
      position={[FLOOR_CENTRE[0], ROOM_FLOOR_Y, FLOOR_CENTRE[1]]}
      rotation={[-Math.PI / 2, 0, 0]}
      receiveShadow
      renderOrder={-1}
    >
      <circleGeometry args={[FLOOR_RADIUS, 64]} />
      <meshStandardMaterial
        map={texture}
        color={PALETTE.floor}
        roughness={0.7}
        transparent
        depthWrite={false}
      />
    </mesh>
  )
}

export interface BedsideSceneProps {
  state: EcmoSimulationState
  dispatch: (action: SimulationAction) => void
  controlsEnabled: boolean
  reduceMotion: boolean
  labelsVisible: boolean
  /** Scene label ids the current teaching step is standing at. */
  emphasisSceneLabelIds?: readonly string[] | null
  onlyLabelId?: string | null
  overviewRequest?: number
  /** No graphics card: sky light instead of reflections, and no cast shadows. */
  plainLight?: boolean
}

export function BedsideScene({
  state,
  dispatch,
  controlsEnabled,
  reduceMotion,
  labelsVisible,
  emphasisSceneLabelIds = null,
  onlyLabelId = null,
  overviewRequest = 0,
  plainLight = false,
}: BedsideSceneProps) {
  const layout = useMemo(() => buildCircuitLayout(state.supportMode), [state.supportMode])
  const [orbiting, setOrbiting] = useState(false)
  const controls = useRef<OrbitControlsImpl>(null)
  const interacting = useRef(false)
  useEffect(() => {
    const instance = controls.current
    if (!instance || overviewRequest === 0) return
    instance.object.position.set(...CAMERA_POSITION)
    instance.target.set(...CAMERA_TARGET)
    instance.update()
  }, [overviewRequest])

  /*
   * Pan unlocks with zoom, and the target stays fenced to the scene.
   *
   * `applyBedsidePanFrameRules` is the single owner of `enablePan`. It is mutated directly on the
   * controls instance rather than through state or a prop: the distance changes every zoom frame,
   * a React round-trip per frame would buy nothing, and the JSX passing `enablePan={false}` beside
   * this write was a second authority over the same field — R3F v9 only re-applies props whose JSX
   * value changed, so the constant never actually fought the frame rule, but nothing said so where
   * the conflict sat. The prop is gone; the instance starts locked in `attachControls` and the
   * frame rule decides everything after.
   */
  useFrame((_, delta) => {
    const instance = controls.current
    if (!instance) return
    applyBedsidePanFrameRules(instance, delta, reduceMotion, interacting.current)
  })

  /*
   * The scene fills its canvas.
   *
   * `bedsideViewWindow` chooses which part of the authored view the canvas shows, so the bed, the
   * console and the gas source reach the edges of the pane at any size, with room kept for the
   * label rails. It is written to the camera here, per frame, because the canvas is resized by its
   * container (the pane, the full-width view, a window resize) and R3F rewrites the projection on
   * each resize. Applied only when the size changed.
   */
  const fittedTo = useRef('')
  useFrame(({ camera, size }) => {
    const key = `${size.width}x${size.height}`
    if (fittedTo.current === key || !(camera instanceof THREE.PerspectiveCamera)) return
    fittedTo.current = key
    const view = bedsideViewWindow(size.width, size.height)
    camera.setViewOffset(view.fullWidth, view.fullHeight, view.x, view.y, view.width, view.height)
  })

  /*
   * Locked before the first frame runs — once per instance, in `lockBedsidePanOnNewInstance`.
   *
   * Not inline: a callback ref re-runs on every commit whose identity changed, and this scene
   * re-renders with every simulation tick, so an unconditional `enablePan = false` here re-locked
   * the pan between frames — the split-authority defect again, from the other side. The helper
   * keys the lock to the instance, so the frame rule stays the only writer after mount.
   */
  const lockedControls = useRef<OrbitControlsImpl | null>(null)
  const attachControls = (instance: OrbitControlsImpl | null) => {
    controls.current = instance
    lockBedsidePanOnNewInstance(lockedControls, instance)
  }
  const patient = useGLTF(PATIENT_ASSET)
  const furniture = useGLTF(FURNITURE_ASSET)
  const sensor = useGLTF(SENSOR_ASSET)
  const sensorAlignment = useMemo(
    () =>
      new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), layout.sensorTangent),
    [layout.sensorTangent],
  )

  const bloodMoving = state.device.pumpRunning && Math.abs(state.circuit.bloodFlow) > 0.05
  const gasMoving = state.gas.sourceConnected && state.gas.sweepLpm > 0
  const flowTarget = bloodMoving ? 1 : 0
  const flowDirection: 1 | -1 = state.circuit.bloodFlow < 0 ? -1 : 1
  const flowSpeed = 0.1 + Math.min(Math.abs(state.circuit.bloodFlow) / 8, 1) * 0.25
  // The drainage limb carries venous-line blood, which under VV recirculation is brighter than the
  // systemic mixed-venous estimate. Tinting from the estimate would hide exactly that sign.
  const drainageTint = useMemo(
    () => bloodColor(state.circuit.preOxygenatorSaturation / 100),
    [state.circuit.preOxygenatorSaturation],
  )
  const returnTint = useMemo(
    () => bloodColor(state.circuit.postOxygenatorSaturation / 100),
    [state.circuit.postOxygenatorSaturation],
  )
  /*
   * Driven by the engine's own chatter flag, not by a second pressure threshold of this view's own.
   *
   * The previous rule here was `pVen.displayed <= -300`, which no authored drainage scenario ever
   * reaches — the preload sweep bottoms out near -143 mmHg — and the one state that does reach -350
   * is a closed clamp, whose narrow pinch then wins the `collapse > pinch` race in FlowTube. So the
   * bedside scene showed nothing at all while the lesson text, the pressure-zone map and the engine
   * all said the drainage line was juddering. `drainageChatter` already carries "past drainage
   * capacity and pVen < -75"; a view has no business deriving a competing one.
   */
  const drainageChattering = drainageChatterActive(state)
  const drainageCollapse = drainageChattering ? 1 : 0

  const clampLabelled = (id: string) => labelsVisible && (!onlyLabelId || onlyLabelId === id)

  return (
    <>
      <color attach="background" args={[PALETTE.background]} />
      <hemisphereLight args={['#e9f3f5', '#4a5a5e', plainLight ? 1.7 : 0.75]} />
      <directionalLight
        castShadow={!plainLight}
        color="#fff4e6"
        intensity={2.1}
        position={[2.6, 5.4, 3.2]}
        shadow-mapSize={[2048, 2048]}
        shadow-bias={-0.0003}
        shadow-normalBias={0.012}
        shadow-radius={4}
        shadow-camera-left={-3}
        shadow-camera-right={3}
        shadow-camera-top={3}
        shadow-camera-bottom={-3}
      />
      <directionalLight color="#a9cfe6" intensity={0.7} position={[-4, 2.5, -3]} />

      {/* Bed, cart and patient */}
      <Clone object={furniture.scene} castShadow receiveShadow />
      <group position={PATIENT_POSITION} scale={PATIENT_SCALE}>
        <Clone object={patient.scene} castShadow receiveShadow />
      </group>
      <PatientAccessSite layout={layout} returnTint={returnTint} />
      {(
        [
          ['drainage', layout.drainageCannula, drainageTint],
          ['return', layout.returnCannula, returnTint],
        ] as const
      ).map(([limb, curve, tint]) => (
        <FlowTube
          key={limb}
          curve={curve}
          wallRadius={TUBE_RADII.cannulaWall}
          coreRadius={TUBE_RADII.cannulaCore}
          tint={tint}
          flowTarget={flowTarget}
          speed={flowSpeed}
          direction={flowDirection}
          pinchTarget={0}
          pinchU={0.5}
          reduceMotion={reduceMotion}
          cacheKey={`${limb}-cannula`}
        />
      ))}

      {/* Equipment */}
      <GroundedAsset
        url={CONSOLE_ASSET}
        bounds={CONSOLE_MODEL_BOUNDS}
        placement={CONSOLE_PLACEMENT}
      />
      <GroundedAsset
        url={BLENDER_ASSET}
        bounds={BLENDER_MODEL_BOUNDS}
        placement={BLENDER_PLACEMENT}
      />
      <HlsModule
        layout={layout}
        running={state.device.pumpRunning}
        rpm={state.device.rpmSetpoint}
        animate={!reduceMotion}
      />
      <group position={layout.sensorPosition} quaternion={sensorAlignment} scale={0.85}>
        <Clone object={sensor.scene} castShadow receiveShadow />
      </group>

      {/* Circuit limbs */}
      <FlowTube
        curve={layout.drainageLine}
        wallRadius={TUBE_RADII.circuitWall}
        coreRadius={TUBE_RADII.circuitCore}
        tint={drainageTint}
        flowTarget={flowTarget}
        speed={flowSpeed}
        direction={flowDirection}
        pinchTarget={state.circuit.drainageClampClosed ? 1 : 0}
        pinchU={layout.drainageClampU}
        collapseTarget={drainageCollapse}
        chatter={drainageChattering}
        reduceMotion={reduceMotion}
        cacheKey="drainage-line"
      />
      <FlowTube
        curve={layout.returnLine}
        wallRadius={TUBE_RADII.circuitWall}
        coreRadius={TUBE_RADII.circuitCore}
        tint={returnTint}
        flowTarget={flowTarget}
        speed={flowSpeed}
        direction={flowDirection}
        pinchTarget={state.circuit.returnClampClosed ? 1 : 0}
        pinchU={layout.returnClampU}
        reduceMotion={reduceMotion}
        cacheKey="return-line"
      />
      <FlowTube
        curve={layout.sweepLine}
        wallRadius={TUBE_RADII.sweepWall}
        coreRadius={TUBE_RADII.sweepCore}
        tint={SWEEP_TINT}
        flowTarget={gasMoving ? 1 : 0}
        speed={0.13 + state.gas.sweepLpm / 80}
        direction={1}
        pinchTarget={0}
        pinchU={0.5}
        reduceMotion={reduceMotion}
        cacheKey="sweep-line"
      />
      {reduceMotion ? (
        <>
          <StaticFlowArrows
            curve={layout.drainageLine}
            tint={drainageTint}
            visible={bloodMoving}
            direction={flowDirection}
          />
          <StaticFlowArrows
            curve={layout.returnLine}
            tint={returnTint}
            visible={bloodMoving}
            direction={flowDirection}
          />
        </>
      ) : null}

      <InteractiveClamp
        limb="drainage"
        curve={layout.drainageLine}
        curvePosition={layout.drainageClampU}
        closed={state.circuit.drainageClampClosed}
        labelled={clampLabelled('drainage-clamp')}
        controlsEnabled={controlsEnabled}
        reduceMotion={reduceMotion}
        onToggle={() => dispatch({ type: 'TOGGLE_CIRCUIT_CLAMP', limb: 'drainage' })}
      />
      <InteractiveClamp
        limb="return"
        curve={layout.returnLine}
        curvePosition={layout.returnClampU}
        closed={state.circuit.returnClampClosed}
        labelled={clampLabelled('return-clamp')}
        controlsEnabled={controlsEnabled}
        reduceMotion={reduceMotion}
        onToggle={() => dispatch({ type: 'TOGGLE_CIRCUIT_CLAMP', limb: 'return' })}
      />

      <SceneLabels
        emphasisIds={emphasisSceneLabelIds}
        closedClampIds={[
          ...(state.circuit.drainageClampClosed ? ['drainage-clamp'] : []),
          ...(state.circuit.returnClampClosed ? ['return-clamp'] : []),
        ]}
        layout={
          onlyLabelId
            ? { ...layout, labels: layout.labels.filter((label) => label.id === onlyLabelId) }
            : layout
        }
        visible={labelsVisible}
        dimmed={orbiting}
      />

      <RoomFloor />

      <OrbitControls
        ref={attachControls}
        makeDefault
        target={CAMERA_TARGET}
        minDistance={4.1}
        maxDistance={7.2}
        minPolarAngle={0.65}
        maxPolarAngle={1.38}
        onStart={() => {
          interacting.current = true
          setOrbiting(true)
        }}
        onEnd={() => {
          interacting.current = false
          setOrbiting(false)
        }}
      />
    </>
  )
}
