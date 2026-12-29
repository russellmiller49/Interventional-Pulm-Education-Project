'use client'

import { OrbitControls } from '@react-three/drei'
import { Canvas, useFrame, useThree } from '@react-three/fiber'
import { useEffect, useMemo, useRef, useState } from 'react'
import * as THREE from 'three'

import type { PatientId } from '../content/types'
import { skinDepth } from '../engine/anatomy'
import type { ProbeKind, Vec3 } from '../engine/geometry'
import { imageLayout, normalize, TRANSDUCERS } from '../engine/geometry'
import { planePoint, runNeedle } from '../engine/needle'
import type { Surface } from '../engine/surfaces'
import { loadSurfaces } from '../engine/surfaces'
import type { Scanner } from '../state/scanner'
import { useStore } from '../state/store'
import type { ScanPicture } from './UltrasoundScreen'

export type Layer = 'skin' | 'ribs' | 'inside'
export type Side = 'back' | 'right' | 'front' | 'left'

/** Middle of the trunk in patient millimeters (left, back, head). */
const CENTER: Vec3 = [15, -178, -352]
const FOV = 30
/** What the view must take in, across and down (mm). */
const SPAN = { wide: 430, tall: 380 }

/** How far to stand back in a view of this shape. */
const distance = (aspect: number) =>
  Math.max(SPAN.wide / aspect, SPAN.tall) / (2 * Math.tan((FOV * Math.PI) / 360)) + 60

/** Patient millimeters to the scene: head up, the patient's back facing -z. */
const toScene = (p: Vec3) => new THREE.Vector3(p[0], p[2], -p[1])
const toPatient = (v: THREE.Vector3): Vec3 => [v.x, -v.z, v.y]

const VIEW: Record<Side, Vec3> = {
  back: [0, 1, 0.08],
  right: [-1, 0.12, 0.08],
  front: [0, -1, 0.08],
  left: [1, 0.12, 0.08],
}

export default function PatientScene({
  scanner,
  picture,
  layer,
  look,
}: {
  scanner: Scanner
  picture: ScanPicture | null
  layer: Layer
  /** A request to turn the patient; `at` makes a repeat of the same side count. */
  look: { side: Side; at: number }
}) {
  return (
    <Canvas
      dpr={[1, 2]}
      camera={{ fov: FOV, near: 10, far: 4000, position: toScene(eye(look.side, 0.7)).toArray() }}
      gl={{ antialias: true, alpha: true }}
      aria-label="Patient with the ultrasound probe. Drag the probe to move it; drag elsewhere to turn the patient."
    >
      <ambientLight intensity={0.55} />
      <hemisphereLight args={['#ffffff', '#5b6b80', 0.9]} />
      <directionalLight position={[-420, 620, -700]} intensity={1.9} />
      <directionalLight position={[600, 200, 500]} intensity={1.1} />
      <directionalLight position={[500, 100, -600]} intensity={0.45} color="#bcd4ff" />
      <Body scanner={scanner} layer={layer} />
      <Probe scanner={scanner} />
      {picture ? <ScanPlane scanner={scanner} picture={picture} /> : null}
      <SkinMark scanner={scanner} />
      <Needle scanner={scanner} />
      <Hands scanner={scanner} look={look} />
    </Canvas>
  )
}

const eye = (side: Side, aspect: number): Vec3 => {
  const d = normalize(VIEW[side])
  const far = distance(aspect)
  return [CENTER[0] + d[0] * far, CENTER[1] + d[1] * far, CENTER[2] + d[2] * far]
}

/** Orbiting, turning to a side, and putting the probe somewhere by click or drag. */
function Hands({ scanner, look }: { scanner: Scanner; look: { side: Side; at: number } }) {
  const { camera, gl, size } = useThree()
  const aspect = size.width / Math.max(1, size.height)
  const orbit = useRef<React.ComponentRef<typeof OrbitControls>>(null)
  const goal = useRef<THREE.Vector3 | null>(null)
  const target = useMemo(() => toScene(CENTER), [])

  useEffect(() => {
    goal.current = toScene(eye(look.side, aspect))
  }, [look, aspect])

  useFrame((_, delta) => {
    if (!goal.current) return
    // Turn around the patient rather than through.
    const from = new THREE.Spherical().setFromVector3(camera.position.clone().sub(target))
    const to = new THREE.Spherical().setFromVector3(goal.current.clone().sub(target))
    const turn = Math.atan2(Math.sin(to.theta - from.theta), Math.cos(to.theta - from.theta))
    const k = Math.min(1, delta * 5)
    from.theta += turn * k
    from.phi += (to.phi - from.phi) * k
    from.radius += (to.radius - from.radius) * k
    camera.position.setFromSpherical(from).add(target)
    camera.lookAt(target)
    const near = Math.abs(to.radius - from.radius) < 1 && Math.abs(to.phi - from.phi) < 0.01
    if (near && Math.abs(turn) < 0.01) goal.current = null
  })

  useEffect(() => {
    const element = gl.domElement
    let dragging = false
    let start = { x: 0, y: 0 }
    let moved = false
    const ray = (event: PointerEvent) => {
      const box = element.getBoundingClientRect()
      const at = new THREE.Vector2(
        ((event.clientX - box.left) / box.width) * 2 - 1,
        1 - ((event.clientY - box.top) / box.height) * 2,
      )
      const caster = new THREE.Raycaster()
      caster.setFromCamera(at, camera)
      return { from: toPatient(caster.ray.origin), along: toPatient(caster.ray.direction) }
    }
    const skinUnder = (event: PointerEvent): { point: Vec3; toward: Vec3 } | null => {
      if (!scanner.anatomy) return null
      const { from, along } = ray(event)
      for (let s = 200; s < 1900; s += 2) {
        const point: Vec3 = [from[0] + along[0] * s, from[1] + along[1] * s, from[2] + along[2] * s]
        if (point[2] > -178 || point[2] < -508) continue
        if (skinDepth(scanner.anatomy, point) > 0.4) return { point, toward: along }
      }
      return null
    }
    const put = (event: PointerEvent) => {
      const hit = skinUnder(event)
      if (hit) scanner.moveTo(hit.point, [-hit.toward[0], -hit.toward[1], -hit.toward[2]])
    }
    const onProbe = (event: PointerEvent) => {
      const { contact, normal } = scanner.state.get().pose
      const viewer = toPatient(camera.position)
      const facing = [0, 1, 2].reduce((sum, i) => sum + normal[i] * (viewer[i] - contact[i]), 0)
      if (facing < 0) return false
      const box = element.getBoundingClientRect()
      return [6, 35, 70].some((out) => {
        const p = toScene([
          contact[0] + normal[0] * out,
          contact[1] + normal[1] * out,
          contact[2] + normal[2] * out,
        ]).project(camera)
        const x = box.left + ((p.x + 1) / 2) * box.width
        const y = box.top + ((1 - p.y) / 2) * box.height
        return Math.hypot(event.clientX - x, event.clientY - y) < 24
      })
    }
    const down = (event: PointerEvent) => {
      start = { x: event.clientX, y: event.clientY }
      moved = false
      goal.current = null
      dragging = event.button === 0 && onProbe(event)
      if (orbit.current) orbit.current.enabled = !dragging
      if (dragging) element.setPointerCapture(event.pointerId)
    }
    const move = (event: PointerEvent) => {
      if (Math.hypot(event.clientX - start.x, event.clientY - start.y) > 4) moved = true
      if (dragging && moved) put(event)
      else if (!event.buttons) element.style.cursor = onProbe(event) ? 'grab' : 'default'
    }
    const up = (event: PointerEvent) => {
      if (!moved && event.button === 0 && !dragging) put(event)
      dragging = false
      if (orbit.current) orbit.current.enabled = true
    }
    element.addEventListener('pointerdown', down, { capture: true })
    element.addEventListener('pointermove', move)
    element.addEventListener('pointerup', up)
    return () => {
      element.removeEventListener('pointerdown', down, { capture: true })
      element.removeEventListener('pointermove', move)
      element.removeEventListener('pointerup', up)
    }
  }, [camera, gl, scanner])

  return (
    <OrbitControls
      ref={orbit}
      target={target}
      enablePan={false}
      enableDamping
      minDistance={330}
      maxDistance={1700}
      // Stay beside the patient: the trunk is cut above and below.
      minPolarAngle={0.95}
      maxPolarAngle={1.95}
    />
  )
}

function useSurfaces(file: string): readonly Surface[] {
  const [loaded, setLoaded] = useState<{ file: string; parts: readonly Surface[] } | null>(null)
  useEffect(() => {
    const control = new AbortController()
    loadSurfaces(file, control.signal)
      .then((parts) => setLoaded({ file, parts }))
      .catch(() => undefined)
    return () => control.abort()
  }, [file])
  return loaded?.file === file ? loaded.parts : []
}

interface Paint {
  readonly color: string
  readonly rough?: number
  /** Opacity in each layer; zero leaves it out. */
  readonly skin: number
  readonly ribs: number
  readonly inside: number
  /** Share of the breath this part moves with. */
  readonly moves?: number
}

const PAINT: Record<string, Paint> = {
  skin: { color: '#cf9c80', rough: 0.62, skin: 1, ribs: 0.2, inside: 0.1 },
  bone: { color: '#efe6d2', rough: 0.55, skin: 0, ribs: 1, inside: 0.42 },
  cartilage: { color: '#b9cfd6', rough: 0.5, skin: 0, ribs: 1, inside: 0.35 },
  diaphragm: { color: '#b4584f', rough: 0.6, skin: 0, ribs: 0, inside: 0.42, moves: 1 },
  liver: { color: '#8d4636', rough: 0.45, skin: 0, ribs: 0, inside: 1, moves: 1 },
  spleen: { color: '#7b3a5a', rough: 0.45, skin: 0, ribs: 0, inside: 1, moves: 1 },
  kidney: { color: '#9c5647', rough: 0.45, skin: 0, ribs: 0, inside: 1, moves: 1 },
  heart: { color: '#b03a3a', rough: 0.4, skin: 0, ribs: 0, inside: 1, moves: 0.4 },
  lung: { color: '#e5a9a4', rough: 0.7, skin: 0, ribs: 0, inside: 0.5, moves: 0.5 },
  fluid: { color: '#4aa8e8', rough: 0.15, skin: 0, ribs: 0, inside: 0.55, moves: 0.8 },
  ascites: { color: '#d9b64a', rough: 0.15, skin: 0, ribs: 0, inside: 0.5, moves: 1 },
  air: { color: '#bdeaff', rough: 0.1, skin: 0, ribs: 0, inside: 0.4, moves: 0.3 },
}

function Body({ scanner, layer }: { scanner: Scanner; layer: Layer }) {
  const { patientId } = useStore(scanner.state)
  const shared = useSurfaces('patient-surfaces.bin')
  const own = useSurfaces(`case-${patientId satisfies PatientId}-surfaces.bin`)
  return (
    <>
      {[...shared, ...own].map((surface) => (
        <Part
          key={`${surface.name}-${surface.positions.length}`}
          scanner={scanner}
          surface={surface}
          layer={layer}
        />
      ))}
    </>
  )
}

function Part({ scanner, surface, layer }: { scanner: Scanner; surface: Surface; layer: Layer }) {
  const mesh = useRef<THREE.Mesh>(null)
  const geometry = useMemo(() => {
    const built = new THREE.BufferGeometry()
    const p = surface.positions
    const scene = new Float32Array(p.length)
    for (let i = 0; i < p.length; i += 3) {
      scene[i] = p[i]
      scene[i + 1] = p[i + 2]
      scene[i + 2] = -p[i + 1]
    }
    built.setAttribute('position', new THREE.BufferAttribute(scene, 3))
    built.setIndex(new THREE.BufferAttribute(surface.indices, 1))
    built.computeVertexNormals()
    return built
  }, [surface])
  useEffect(() => () => geometry.dispose(), [geometry])
  const paint = PAINT[surface.name] ?? PAINT.liver
  const opacity = paint[layer]
  const home = useMemo(() => toScene(surface.center), [surface])
  useFrame(() => {
    if (mesh.current && paint.moves) {
      mesh.current.position.y = home.y - scanner.motion.breathMm * paint.moves
    }
  })
  if (opacity === 0) return null
  const solid = opacity === 1
  return (
    <mesh
      ref={mesh}
      geometry={geometry}
      position={home}
      renderOrder={surface.name === 'skin' ? 5 : solid ? 0 : 2}
    >
      <meshStandardMaterial
        key={solid ? 'solid' : 'clear'}
        color={paint.color}
        roughness={paint.rough ?? 0.6}
        transparent={!solid}
        opacity={opacity}
        depthWrite={solid}
        side={solid ? THREE.FrontSide : THREE.DoubleSide}
      />
    </mesh>
  )
}

/** Turns a group so x runs along the image, y out of the patient and z across the plane. */
function useProbeFrame(scanner: Scanner) {
  const group = useRef<THREE.Group>(null)
  useFrame(() => {
    if (!group.current) return
    const { face, lateral, depth, elevation } = scanner.frame
    const x = toScene(lateral)
    const y = toScene(depth).negate()
    const z = toScene(elevation)
    if (x.clone().cross(y).dot(z) < 0) z.negate()
    group.current.matrix.makeBasis(x, y, z).setPosition(toScene(face))
    group.current.matrixWorldNeedsUpdate = true
  })
  return group
}

function probeOutline(kind: ProbeKind): THREE.Shape {
  const shape = new THREE.Shape()
  const { faceRadius, halfAngle, halfWidth } = TRANSDUCERS[kind]
  const w = kind === 'linear' ? halfWidth + 3 : faceRadius * Math.sin(halfAngle) + 3
  const sag = kind === 'linear' ? 0 : faceRadius * (1 - Math.cos(halfAngle))
  const grip = 11
  shape.moveTo(-w, sag)
  if (sag > 0) shape.quadraticCurveTo(0, -sag, w, sag)
  else shape.lineTo(w, 0)
  shape.lineTo(w, sag + 13)
  shape.bezierCurveTo(w, sag + 36, grip, sag + 30, grip, sag + 54)
  shape.lineTo(grip - 2, 104)
  shape.quadraticCurveTo(0, 112, 2 - grip, 104)
  shape.lineTo(-grip, sag + 54)
  shape.bezierCurveTo(-grip, sag + 30, -w, sag + 36, -w, sag + 13)
  shape.closePath()
  return shape
}

function Probe({ scanner }: { scanner: Scanner }) {
  const { probe } = useStore(scanner.state)
  const group = useProbeFrame(scanner)
  const { shell, cable, edge } = useMemo(() => {
    const built = new THREE.ExtrudeGeometry(probeOutline(probe), {
      depth: 13,
      bevelEnabled: true,
      bevelSize: 2.5,
      bevelThickness: 3.5,
      bevelSegments: 5,
      curveSegments: 20,
    })
    built.translate(0, 2.5, -6.5)
    const path = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 104, 0),
      new THREE.Vector3(0, 134, 0),
      new THREE.Vector3(16, 152, 2),
      new THREE.Vector3(58, 150, 6),
      new THREE.Vector3(120, 92, 12),
    ])
    const spec = TRANSDUCERS[probe]
    const half =
      probe === 'linear' ? spec.halfWidth + 3 : spec.faceRadius * Math.sin(spec.halfAngle) + 3
    const sag = probe === 'linear' ? 0 : spec.faceRadius * (1 - Math.cos(spec.halfAngle))
    return { shell: built, cable: new THREE.TubeGeometry(path, 40, 2.6, 10), edge: { half, sag } }
  }, [probe])
  useEffect(
    () => () => {
      shell.dispose()
      cable.dispose()
    },
    [shell, cable],
  )
  return (
    <group ref={group} matrixAutoUpdate={false}>
      <mesh geometry={shell}>
        <meshStandardMaterial color="#e6ebf0" roughness={0.38} metalness={0.05} />
      </mesh>
      <mesh geometry={cable}>
        <meshStandardMaterial color="#334155" roughness={0.7} />
      </mesh>
      {/* The ridge that marks the image's left side. */}
      <mesh position={[-edge.half - 2.2, edge.sag + 13, 0]}>
        <capsuleGeometry args={[2.4, 13, 6, 12]} />
        <meshStandardMaterial color="#10b981" emissive="#10b981" emissiveIntensity={0.7} />
      </mesh>
      {/* Points from that ridge along the skin, and shows from any side. */}
      <mesh
        position={[-edge.half - 17, edge.sag + 8, 0]}
        rotation={[0, 0, Math.PI / 2]}
        renderOrder={12}
      >
        <coneGeometry args={[6.5, 15, 24]} />
        <meshBasicMaterial color="#10b981" depthTest={false} transparent />
      </mesh>
    </group>
  )
}

/** The live picture, standing where the sound travels. */
function ScanPlane({ scanner, picture }: { scanner: Scanner; picture: ScanPicture }) {
  const { probe: kind, depthCm, status } = useStore(scanner.state)
  const group = useProbeFrame(scanner)
  const seen = useRef(0)
  const surface = useRef<THREE.MeshBasicMaterial>(null)
  const texture = useMemo(() => {
    const made = new THREE.CanvasTexture(picture.canvas)
    made.colorSpace = THREE.SRGBColorSpace
    return made
  }, [picture])
  useEffect(() => () => texture.dispose(), [texture])
  const { width, height } = picture.canvas
  const { fan, rim } = useMemo(() => {
    const probe = TRANSDUCERS[kind]
    const depth = depthCm * 10
    const layout = imageLayout(probe, depth, width, height)
    const columns = 24
    const positions: number[] = []
    const uvs: number[] = []
    const indices: number[] = []
    const edge: THREE.Vector3[] = []
    for (let i = 0; i <= columns; i += 1) {
      const beam = (i / columns) * 2 - 1
      for (const d of [0, depth]) {
        const angle = beam * probe.halfAngle
        const x =
          kind === 'linear' ? beam * probe.halfWidth : (probe.faceRadius + d) * Math.sin(angle)
        const y =
          kind === 'linear' ? d : (probe.faceRadius + d) * Math.cos(angle) - probe.faceRadius
        positions.push(x, -y, 0)
        uvs.push(
          (layout.centerX + x * layout.scale) / width,
          1 - (layout.top + y * layout.scale) / height,
        )
        if (d > 0) edge.push(new THREE.Vector3(x, -y, 0))
      }
      if (i > 0) {
        const b = i * 2
        indices.push(b - 2, b - 1, b, b, b - 1, b + 1)
      }
    }
    const built = new THREE.BufferGeometry()
    built.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3))
    built.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2))
    built.setIndex(indices)
    const outline = [
      new THREE.Vector3(positions[0], positions[1], 0),
      ...edge,
      new THREE.Vector3(positions[columns * 6], positions[columns * 6 + 1], 0),
    ]
    return {
      fan: built,
      rim: new THREE.Line(
        new THREE.BufferGeometry().setFromPoints(outline),
        new THREE.LineBasicMaterial({ color: '#38bdf8' }),
      ),
    }
  }, [kind, depthCm, width, height])
  useEffect(
    () => () => {
      fan.dispose()
      rim.geometry.dispose()
      rim.material.dispose()
    },
    [fan, rim],
  )
  useFrame(() => {
    if (seen.current === picture.version) return
    seen.current = picture.version
    if (surface.current?.map) surface.current.map.needsUpdate = true
  })
  if (status !== 'ready') return null
  return (
    <group ref={group} matrixAutoUpdate={false}>
      <mesh geometry={fan} renderOrder={3}>
        <meshBasicMaterial ref={surface} map={texture} side={THREE.DoubleSide} toneMapped={false} />
      </mesh>
      <primitive object={rim} />
      {/* A trace of the plane that shows through the skin. */}
      <mesh geometry={fan} renderOrder={9}>
        <meshBasicMaterial
          color="#38bdf8"
          transparent
          opacity={0.13}
          depthTest={false}
          depthWrite={false}
          side={THREE.DoubleSide}
        />
      </mesh>
    </group>
  )
}

function SkinMark({ scanner }: { scanner: Scanner }) {
  const { mark } = useStore(scanner.state)
  if (!mark) return null
  const place = toScene([
    mark.contact[0] + mark.normal[0] * 0.8,
    mark.contact[1] + mark.normal[1] * 0.8,
    mark.contact[2] + mark.normal[2] * 0.8,
  ])
  const facing = new THREE.Quaternion().setFromUnitVectors(
    new THREE.Vector3(0, 0, 1),
    toScene(mark.normal),
  )
  return (
    <group position={place} quaternion={facing}>
      {[0, Math.PI / 2].map((turn) => (
        <mesh key={turn} rotation={[0, 0, turn + Math.PI / 4]} renderOrder={8}>
          <planeGeometry args={[22, 3]} />
          <meshBasicMaterial
            color="#5b21b6"
            side={THREE.DoubleSide}
            depthTest={false}
            transparent
          />
        </mesh>
      ))}
    </group>
  )
}

function Needle({ scanner }: { scanner: Scanner }) {
  const { needle } = useStore(scanner.state)
  const shaft = useRef<THREE.Group>(null)
  useFrame(() => {
    const patient = scanner.patient
    if (!shaft.current || !needle || !patient) return
    const probe = TRANSDUCERS[scanner.state.get().probe]
    const run = runNeedle(patient, scanner.frame, probe, needle, scanner.motion.breathMm)
    const angle = (needle.angle * Math.PI) / 180
    const back = {
      x: run.tip.x + needle.side * Math.sin(angle) * 95,
      y: run.tip.y - Math.cos(angle) * 95,
    }
    const tip = toScene(planePoint(scanner.frame, run.tip))
    const hub = toScene(planePoint(scanner.frame, back))
    shaft.current.position.copy(tip)
    shaft.current.quaternion.setFromUnitVectors(
      new THREE.Vector3(0, 1, 0),
      hub.sub(tip).normalize(),
    )
  })
  if (!needle) return null
  return (
    <group ref={shaft}>
      <mesh position={[0, 47, 0]}>
        <cylinderGeometry args={[0.9, 0.9, 94, 10]} />
        <meshStandardMaterial color="#e2e8f0" metalness={0.8} roughness={0.25} />
      </mesh>
      <mesh position={[0, 101, 0]}>
        <cylinderGeometry args={[4, 2.6, 14, 16]} />
        <meshStandardMaterial color="#f59e0b" roughness={0.4} />
      </mesh>
      <mesh position={[0, 134, 0]}>
        <cylinderGeometry args={[6.5, 6.5, 52, 20]} />
        <meshStandardMaterial color="#f1f5f9" transparent opacity={0.65} roughness={0.2} />
      </mesh>
    </group>
  )
}
