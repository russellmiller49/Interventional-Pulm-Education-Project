'use client'

import { Environment, Html, Lightformer, OrbitControls } from '@react-three/drei'
import { useFrame, useThree } from '@react-three/fiber'
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef } from 'react'
import * as THREE from 'three'
import type { OrbitControls as OrbitControlsImpl } from 'three-stdlib'

import { isYExplorerArchitecture } from '../../explorer/architectures'
import { getAvailableStentExplorerHotspots } from '../../explorer/hotspots'
import { calculateMetric, SECTION_PROFILES } from '../../explorer/sectionMetrics'
import { deformStentPoint, EXPLORER_STENT_LENGTH as LENGTH } from '../../explorer/scaffoldGeometry'
import type {
  StentExplorerArchitectureId,
  StentExplorerPose,
  StentExplorerStation,
  StentExplorerStationId,
  StentExplorerViewMode,
  StentMechanicsModifiers,
} from '../../explorer/types'
import { StentFindings } from './StentFindings'
import { Airway, StentModel } from './StentModel'

interface SceneProps {
  architectureId: StentExplorerArchitectureId
  cameraCommand?: StentExplorerCameraCommand
  modifiers?: StentMechanicsModifiers
  onContextLost: () => void
  progress: number
  pose: StentExplorerPose
  showHotspots: boolean
  station: StentExplorerStation
  viewMode: StentExplorerViewMode
}

export type StentExplorerCameraAction =
  | 'orbit-left'
  | 'orbit-right'
  | 'pan-left'
  | 'pan-right'
  | 'reset'

export interface StentExplorerCameraCommand {
  action: StentExplorerCameraAction
  id: number
}

// The registry owns the text. These are positions in neutral model space.
type Anchor = readonly [number, number, number]
const anchors: Record<string, Anchor> = {
  'outer-envelope': [-1, 1.6, 0],
  'device-wall': [0.88, 2.4, 0],
  'open-lumen': [0, 2.4, 0],
  'wire-junctions': [0.65, 0.74, 0.76],
  'ring-connectors': [0.45, 0, 0.89],
  'continuous-strand': [0.78, -0.95, 0.62],
  'coverage-transitions': [-0.75, 1.44, 0.54],
  'proximal-end-marker': [1.02, 2.4, 0],
  'distal-end-marker': [-1.02, -2.4, 0],
  'crossing-or-wall': [0, 0.05, 1],
  'inner-curve-contact': [1, 0.45, 0],
  'outer-curve-gap': [-1.1, 0.25, 0],
  'central-involution': [0.79, 0.05, 0.1],
  'branch-origin': [0.73, -2.2, 0],
  'baseline-landing-zone': [-1.1, 2.4, 0],
  'apposition-gap': [1.08, -0.3, 0],
  'new-device-end': [-0.95, -2.4, 0],
  'inner-surface-coating': [0.33, -0.35, -0.73],
  'retention-pocket': [0, -0.88, -0.34],
  'residual-lumen': [-0.2, 0.2, 0.23],
  'distal-airway-context': [0, -2.4, 0.14],
  'device-end-contact': [1, 2.4, 0],
  'secretion-biofilm-context': [0, -0.36, -0.68],
  'tissue-margin': [-0.51, 2.23, 0.16],
  'remaining-lumen': [0, 2.36, 0],
  'open-scaffold-cells': [0.98, 0.15, 0.14],
  'cover-barrier': [-0.79, 0.45, 0.46],
  'device-end-margin': [-0.72, 2.27, 0.36],
  'recurrent-lumen': [0.22, 0.2, 0.18],
  'tortuous-curve': [-1.03, 0.68, 0],
  'wire-hotspot': [0.21, 0.03, 0.98],
  'cover-tear': [0.97, -0.2, 0],
  'focal-lumen-effect': [0.46, -0.55, 0],
  'carinal-saddle': [0, -0.65, 0.02],
  'posterior-wall': [0, 1.28, -0.64],
  'limb-ends': [1.65, -2.15, 0],
  'carinal-pocket': [0, 0.23, -0.45],
  'proximal-distal-ends': [0.9, 2.4, 0],
  'expansion-lumen': [0, 0.12, 0.78],
  'adjacent-branches': [0.8, -2.2, 0],
  'interface-findings': [-0.95, -0.42, 0],
}

export function getStationHotspots(
  station: StentExplorerStation,
  architectureId?: StentExplorerArchitectureId,
) {
  return getAvailableStentExplorerHotspots(station, architectureId).map((hotspot) => ({
    ...hotspot,
    position: anchors[hotspot.id],
  }))
}

function HotspotMarkers({
  station,
  architectureId,
  pose,
  translation,
  tilt,
}: Pick<SceneProps, 'station' | 'architectureId' | 'pose'> & {
  translation: number
  tilt: number
}) {
  const hotspots = getStationHotspots(station, architectureId)
  const { size, invalidate } = useThree()
  const groups = useRef<Array<SVGGElement | null>>([])
  const leftSide = ({ position, id }: (typeof hotspots)[number], index: number) =>
    position[0] < 0 || (position[0] === 0 && id !== 'open-lumen' && index % 2 === 0)
  const compact = size.width < 635 || size.height < 320
  const point = useMemo(() => new THREE.Vector3(), [])
  const axis = useMemo(() => new THREE.Vector3(0, 0, 1), [])
  useFrame(({ camera }) => {
    hotspots.forEach(({ position, id }, i) => {
      const group = groups.current[i]
      if (!group || !position) return
      const [x, y, z] = position
      const fixed =
        id.endsWith('-marker') ||
        id === 'baseline-landing-zone' ||
        id === 'adjacent-branches' ||
        id === 'branch-origin'
      if (fixed || isYExplorerArchitecture(architectureId)) point.set(x, y, z)
      else {
        point.copy(
          deformStentPoint({
            length: LENGTH,
            pose,
            radius: Math.hypot(x, z),
            theta: Math.atan2(z, x),
            t: y / LENGTH,
          }),
        )
        point.y += translation
      }
      point.applyAxisAngle(axis, tilt).project(camera)
      const px = ((1 + point.x) * size.width) / 2,
        py = ((1 - point.y) * size.height) / 2
      group.style.display =
        point.z > 1 || point.z < -1 || Math.abs(point.x) > 1 || Math.abs(point.y) > 1 ? 'none' : ''
      const line = group.querySelector('line')!
      line.setAttribute('x1', String(px))
      line.setAttribute('y1', String(py))
      group.querySelector('circle')!.setAttribute('cx', String(px))
      group.querySelector('circle')!.setAttribute('cy', String(py))
    })
  })
  return (
    <Html calculatePosition={() => [0, 0]} zIndexRange={[4, 4]} style={{ pointerEvents: 'none' }}>
      <svg width={size.width} height={size.height} aria-hidden="true">
        {hotspots.map(({ id, label }, i) => {
          const left = leftSide(hotspots[i], i)
          const sameSide = hotspots
            .filter((h, j) => leftSide(h, j) === left)
            .sort(
              (a, b) =>
                b.position[1] - a.position[1] + Math.sin(tilt) * (b.position[0] - a.position[0]),
            )
          const slot = sameSide.findIndex((h) => h.id === id)
          const x = left ? (compact ? 20 : 26) : size.width - (compact ? 20 : 26)
          const y = size.height * (0.2 + (0.6 * (slot + 0.5)) / sameSide.length)
          const width = compact ? 0 : Math.min(200, label.length * 6.2 + 16)
          const direction = left ? 1 : -1
          return (
            <g
              key={id}
              ref={(node) => {
                groups.current[i] = node
                if (node) invalidate()
              }}
            >
              <line
                x2={x + direction * width}
                y2={y}
                stroke="#ffdb88"
                strokeWidth="1.1"
                strokeOpacity="0.85"
              />
              <circle r="4" fill="#ffd57b" stroke="#44270f" strokeWidth="1.5" />
              <rect
                x={x - 12 - (left ? 0 : width)}
                y={y - 13}
                width={width + 24}
                height={26}
                rx="12"
                fill="#081828"
                fillOpacity=".94"
                stroke="#eeb95d"
                strokeOpacity=".45"
              />
              <text
                x={x}
                y={y + 4}
                textAnchor="middle"
                fill="#ffdc90"
                fontSize="11"
                fontWeight="700"
              >
                {i + 1}
              </text>
              {!compact && (
                <text
                  x={x + direction * 14}
                  y={y + 4}
                  textAnchor={left ? 'start' : 'end'}
                  fontWeight="600"
                  fontSize="11"
                  fill="#fff5e4"
                >
                  {label}
                </text>
              )}
            </g>
          )
        })}
      </svg>
    </Html>
  )
}

// Studio reflections are generated locally once for the whole explorer.
function Studio({ endoscopic }: { endoscopic: boolean }) {
  return (
    <>
      <Environment resolution={128} frames={1}>
        <Lightformer
          intensity={4}
          color="#e7f6ff"
          position={[-4, 3, 4]}
          rotation-y={-0.65}
          scale={[2, 9, 1]}
        />
        <Lightformer
          intensity={3}
          color="#fdeddc"
          position={[4, 1, 2]}
          rotation-y={1.1}
          scale={[1, 8, 1]}
        />
        <Lightformer intensity={5} color="#9be9ff" position={[0, 3, -4]} scale={[9, 2, 1]} />
        <Lightformer
          intensity={2}
          position={[0, -5, 0]}
          rotation-x={Math.PI / 2}
          scale={[5, 4, 1]}
        />
      </Environment>
      <hemisphereLight args={['#eff9ff', '#426381', endoscopic ? 0.28 : 0.72]} />
      <directionalLight
        castShadow={!endoscopic}
        intensity={endoscopic ? 0.14 : 2.2}
        position={[-4, 6, 5]}
        shadow-mapSize={[1024, 1024]}
        shadow-normalBias={0.014}
        shadow-bias={-0.0002}
        shadow-camera-near={1}
        shadow-camera-far={16}
        shadow-camera-left={-4}
        shadow-camera-right={4}
        shadow-camera-top={4}
        shadow-camera-bottom={-4}
      />
      <directionalLight
        intensity={endoscopic ? 0.15 : 2.1}
        color="#addfff"
        position={[3, -2, -4]}
      />
      <directionalLight intensity={endoscopic ? 0.12 : 0.42} color="#fff0dc" position={[4, 1, 5]} />
      {endoscopic && (
        <pointLight
          position={[-0.27, 2.68, 0.32]}
          intensity={4.5}
          distance={6.8}
          decay={1.4}
          color="#fff1df"
        />
      )}
    </>
  )
}

function CameraAndControls({
  cameraCommand,
  isY,
  viewMode,
  stationId,
}: {
  cameraCommand?: StentExplorerCameraCommand
  isY: boolean
  viewMode: StentExplorerViewMode
  stationId: StentExplorerStationId
}) {
  const controlsRef = useRef<OrbitControlsImpl>(null)
  const lastCommandIdRef = useRef(0)
  const { camera, invalidate, size } = useThree()
  const endoscopic = viewMode === 'endoscopic'
  const target = useMemo<[number, number, number]>(
    () => [
      stationId === 'curve-buckle' || stationId === 'fracture-cover-failure' ? 0.44 : 0,
      isY ? -0.12 : 0,
      0,
    ],
    [isY, stationId],
  )
  const applyPreset = useCallback(() => {
    if (!(camera instanceof THREE.PerspectiveCamera)) return
    const controls = controlsRef.current
    const aspect = size.width / size.height
    const cutaway = viewMode === 'cutaway'
    const focus = new THREE.Vector3(...target)
    if (endoscopic) {
      camera.position.set(0, isY ? 1.88 : stationId === 'migration' ? 4.9 : 3.82, 0.001)
      camera.setFocalLength((camera.getFilmHeight() * Math.min(1, aspect)) / (isY ? 1.02 : 1.66))
    } else {
      const height = isY
        ? 7.45
        : stationId === 'migration'
          ? 8.55
          : stationId === 'curve-buckle' ||
              stationId === 'fracture-cover-failure' ||
              stationId === 'cough-motion'
            ? 7.4
            : 6.6
      const width = isY ? 6.6 : 4.5
      const distance = 13
      camera.setFocalLength(
        (camera.getFilmHeight() * distance) /
          Math.max(height * (aspect < 1.12 ? 1.17 : 1), width / aspect),
      )
      camera.position
        .set(isY ? 0.15 : cutaway ? 0.1 : 0.23, isY ? 0.41 : cutaway ? 0.28 : 0.72, 1)
        .setLength(distance)
        .add(focus)
    }
    camera.lookAt(focus)
    camera.updateProjectionMatrix()
    if (controls) {
      controls.target.copy(focus)
      controls.update()
    }
    invalidate()
  }, [camera, endoscopic, invalidate, isY, size.height, size.width, stationId, target, viewMode])
  useLayoutEffect(() => applyPreset(), [applyPreset])
  useEffect(() => {
    if (!cameraCommand || cameraCommand.id === lastCommandIdRef.current) return
    lastCommandIdRef.current = cameraCommand.id
    const controls = controlsRef.current

    if (cameraCommand.action === 'reset' || viewMode === 'endoscopic') {
      applyPreset()
      return
    }

    const focus = controls?.target.clone() ?? new THREE.Vector3(...target)
    if (cameraCommand.action === 'orbit-left' || cameraCommand.action === 'orbit-right') {
      const direction = cameraCommand.action === 'orbit-left' ? 1 : -1
      const offset = camera.position.clone().sub(focus)
      offset.applyAxisAngle(new THREE.Vector3(0, 1, 0), direction * 0.2)
      camera.position.copy(focus.clone().add(offset))
    } else {
      camera.updateMatrixWorld()
      const direction = cameraCommand.action === 'pan-left' ? -1 : 1
      const right = new THREE.Vector3().setFromMatrixColumn(camera.matrixWorld, 0)
      right.normalize().multiplyScalar(direction * 0.32)
      camera.position.add(right)
      focus.add(right)
      if (controls) controls.target.copy(focus)
    }

    camera.lookAt(focus)
    camera.updateProjectionMatrix()
    controls?.update()
    invalidate()
  }, [applyPreset, camera, cameraCommand, invalidate, target, viewMode])

  return (
    <OrbitControls
      ref={controlsRef}
      enableDamping={!endoscopic}
      enablePan={!endoscopic}
      enableRotate={!endoscopic}
      enableZoom={!endoscopic}
      makeDefault
      maxDistance={24}
      minDistance={endoscopic ? 0.4 : 2.6}
      screenSpacePanning
      target={target}
    />
  )
}

function WebGLContextGuard({ onContextLost }: { onContextLost: () => void }) {
  const { gl } = useThree()

  useEffect(() => {
    const canvas = gl.domElement
    const handleContextLost = (event: Event) => {
      event.preventDefault()
      onContextLost()
    }
    canvas.addEventListener('webglcontextlost', handleContextLost)
    return () => canvas.removeEventListener('webglcontextlost', handleContextLost)
  }, [gl, onContextLost])

  return null
}

function LumenReveal({ progress, inner }: { progress: number; inner: number }) {
  const wall = THREE.MathUtils.smoothstep(progress, 0.18, 0.55)
  const open = THREE.MathUtils.smoothstep(progress, 0.52, 0.95)
  return (
    <group position={[0, LENGTH / 2 + 0.04, 0]} rotation={[-Math.PI / 2, 0, 0]}>
      <mesh>
        <torusGeometry args={[1.015, 0.012, 8, 96]} />
        <meshBasicMaterial color="#ffe0a0" />
      </mesh>
      <mesh>
        <ringGeometry args={[inner, 1, 96]} />
        <meshBasicMaterial
          color="#ffce78"
          transparent
          opacity={0.78 * wall}
          side={THREE.DoubleSide}
          depthWrite={false}
        />
      </mesh>
      <mesh scale={open}>
        <circleGeometry args={[inner, 96]} />
        <meshBasicMaterial
          color="#31ecd8"
          transparent
          opacity={0.24 * open}
          side={THREE.DoubleSide}
          depthWrite={false}
        />
      </mesh>
      <mesh visible={wall > 0} scale={1 - (1 - inner) * wall}>
        <torusGeometry args={[1, 0.016, 8, 96]} />
        <meshBasicMaterial color="#8bfff0" transparent opacity={wall} />
      </mesh>
    </group>
  )
}

export function StentExplorerScene({
  architectureId,
  cameraCommand,
  modifiers,
  onContextLost,
  progress,
  pose,
  showHotspots,
  station,
  viewMode,
}: SceneProps) {
  const isY = isYExplorerArchitecture(architectureId)
  const lumen = station.id === 'architecture-lumen'
  const visualPose = useMemo(() => {
    if (station.id === 'deploy-rescue') return pose
    if (station.id === 'architecture-lumen')
      return { ...pose, deployment: 1, airwayCompression: 0, radialCompression: 0 }
    return { ...pose, deployment: 1 }
  }, [pose, station.id])
  const inner = calculateMetric(
    SECTION_PROFILES[architectureId],
    lumen ? modifiers?.wallOccupancy : undefined,
  ).innerToOuterRatio
  const migrationDirection =
    (modifiers?.proximalDisplacement ?? 0) > (modifiers?.distalDisplacement ?? 0) ? 1 : -1
  const translationY =
    visualPose.migration * 1.22 * migrationDirection + visualPose.axialExcursion * 0.62
  const controlAllowsHotspots =
    station.id === 'metal-architecture'
      ? (modifiers?.structuralHotspot ?? 1) > 0
      : station.id === 'cough-motion'
        ? (modifiers?.endTracking ?? 1) > 0
        : station.id === 'curve-buckle'
          ? (modifiers?.focalContact ?? 1) > 0
          : station.id === 'migration'
            ? (modifiers?.landmarkTracking ?? 1) > 0
            : station.id === 'fracture-cover-failure'
              ? (modifiers?.structuralHotspot ?? 1) > 0
              : station.id === 'deploy-rescue'
                ? (modifiers?.inspectionReveal ?? 1) > 0
                : true
  const model = {
    architectureId,
    inner,
    modifiers,
    stationId: station.id,
    viewMode,
    pose: visualPose,
  }
  const { size, invalidate } = useThree()
  useLayoutEffect(() => invalidate(), [invalidate, visualPose, progress, modifiers, viewMode])
  const tilt =
    isY || viewMode === 'endoscopic'
      ? 0
      : -THREE.MathUtils.smoothstep(size.width / size.height, 0.78, 1.88) *
        (viewMode === 'cutaway' ? 0.38 : 0.78)
  const markers =
    controlAllowsHotspots && (station.id === 'migration' || station.id === 'cough-motion')
  return (
    <>
      <WebGLContextGuard onContextLost={onContextLost} />
      <CameraAndControls
        cameraCommand={cameraCommand}
        isY={isY}
        viewMode={viewMode}
        stationId={station.id}
      />
      <Studio endoscopic={viewMode === 'endoscopic'} />
      {viewMode === 'endoscopic' && (
        <pointLight
          position={[0, isY ? 0.5 : 0.1, 0.2]}
          intensity={isY ? 1.5 : 0.8}
          distance={3}
          decay={1.6}
        />
      )}
      {viewMode === 'endoscopic' && <fog attach="fog" args={['#100c15', 1.4, isY ? 5.7 : 6.8]} />}
      <group rotation={[0, 0, tilt]}>
        <Airway {...model} />
        <group
          position={[
            (modifiers?.saddleMismatch ?? 0) * 0.34,
            translationY + (modifiers?.saddleMismatch ?? 0) * 0.12,
            0,
          ]}
        >
          <StentModel {...model} />
          <StentFindings {...model} />
          {lumen && <LumenReveal progress={progress} inner={inner} />}
        </group>
        {markers &&
          [-1, 1].map((sign) => (
            <mesh key={sign} position={[0, (sign * LENGTH) / 2, 0]} rotation={[Math.PI / 2, 0, 0]}>
              <torusGeometry args={[1.1, 0.018, 10, 96]} />
              <meshBasicMaterial color="#ffd180" />
            </mesh>
          ))}
        {showHotspots && controlAllowsHotspots && (
          <HotspotMarkers
            station={station}
            architectureId={architectureId}
            pose={visualPose}
            translation={translationY}
            tilt={tilt}
          />
        )}
      </group>
    </>
  )
}
