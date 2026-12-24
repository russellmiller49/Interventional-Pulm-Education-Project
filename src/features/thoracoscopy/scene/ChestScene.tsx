import { Html, OrbitControls, useGLTF, useTexture } from '@react-three/drei'
import { useFrame, useThree } from '@react-three/fiber'
import { useEffect, useMemo, useRef } from 'react'
import {
  AdditiveBlending,
  BoxGeometry,
  BufferAttribute,
  BufferGeometry,
  CatmullRomCurve3,
  CircleGeometry,
  Color,
  ConeGeometry,
  CylinderGeometry,
  DataTexture,
  DoubleSide,
  Group,
  InstancedMesh,
  LinearFilter,
  Matrix4,
  Mesh,
  MeshBasicMaterial,
  type PerspectiveCamera,
  PlaneGeometry,
  Quaternion,
  RedFormat,
  ShaderMaterial,
  SphereGeometry,
  TubeGeometry,
  UnsignedByteType,
  Vector3,
} from 'three'
import type { OrbitControls as Orbit } from 'three-stdlib'

import { ASSETS, type Port } from '../engine/anatomy'
import { optics, SCOPES } from '../engine/scope'
import { type Session, TALC } from '../engine/session'
import type { Vec3 } from '../engine/vec'
import { CHEST_MODEL, DRACO, TEXTURES } from './ScopeScene'
import { septumGeometry } from './septa'
import { setLook, sharedUniforms, studioMaterial } from './tissue'

export const BODY_MODEL = `${ASSETS}/body.glb`

export interface ChestLabel {
  text: string
  at: Vec3
  dx?: number
  dy?: number
}

export interface ChestViewpoint {
  /** Direction of the camera from the middle of the chest. */
  from: Vec3
  target: Vec3
  /** Width of chest that must fit, mm. */
  width: number
}

export const VIEWS: Record<'operator' | 'above' | 'cut', ChestViewpoint> = {
  operator: { from: [-0.62, -0.12, 0.9], target: [-100, -32, 0], width: 350 },
  above: { from: [-1, 0.02, 0.12], target: [-60, -20, -4], width: 380 },
  cut: { from: [-0.8, -0.3, 0.66], target: [-92, -28, 0], width: 350 },
}

interface ChestProps {
  session: Session
  view?: ChestViewpoint
  /** Skin and ribs: how much of them to draw. */
  shell?: 'whole' | 'ribs' | 'open'
  /** Colors the pleura by what has been seen, or by the talc on it. */
  coverage?: boolean | 'talc'
  labels?: ChestLabel[]
  ports?: { list: Port[]; chosen: Port | null; onPick: (port: Port) => void }
  showScope?: boolean
  still?: boolean
}

const v3 = (v: Vec3) => new Vector3(v[0], v[1], v[2])
const Y = new Vector3(0, 1, 0)

function white<T extends { attributes: Record<string, unknown> }>(geometry: T) {
  const g = geometry as unknown as CylinderGeometry
  g.setAttribute(
    'color',
    new BufferAttribute(new Float32Array(g.attributes.position.count * 4).fill(1), 4),
  )
  return geometry
}

/** A rod between two points. */
function stretch(mesh: Mesh, a: Vector3, b: Vector3) {
  const d = b.clone().sub(a)
  mesh.position.copy(a).addScaledVector(d, 0.5)
  mesh.scale.set(1, Math.max(d.length(), 0.01), 1)
  mesh.quaternion.setFromUnitVectors(Y, d.normalize())
}

type Paint = ShaderMaterial
const part = (geometry: BufferGeometry, material: Paint, y = 0, x = 0, z = 0) => {
  const mesh = new Mesh(white(geometry), material)
  mesh.position.set(x, y, z)
  return mesh
}
const cable = (points: Vec3[], radius: number, material: Paint) =>
  part(
    new TubeGeometry(new CatmullRomCurve3(points.map(v3)), 48, radius, 12) as BufferGeometry,
    material,
  )

/** Rigid telescope: light post on the side, eyepiece, camera head. Built up y from the shaft. */
function rigidHandle(steel: Paint, black: Paint, sheath: Paint) {
  const g = new Group()
  g.add(
    part(new CylinderGeometry(6.5, 5, 26, 28), steel, 12),
    part(new CylinderGeometry(3.4, 3.4, 26, 18).rotateX(Math.PI / 2), steel, 14, 0, -15),
    part(new CylinderGeometry(14, 8, 12, 32), steel, 31),
    part(new CylinderGeometry(15, 15, 5, 32), black, 40),
    part(new BoxGeometry(25, 38, 25), sheath, 62),
    cable([[0, 14, -27], [0, 20, -52], [0, 60, -84], [0, 130, -96]], 3, black),
    cable([[0, 80, 0], [0, 100, 0], [0, 128, 12], [0, 170, 26]], 2.6, black),
  ) // prettier-ignore
  return g
}

/** Flex-rigid scope: a handle held like a bronchoscope's, with a thumb lever that bends the tip. */
function flexHandle(steel: Paint, black: Paint, sheath: Paint) {
  const g = new Group()
  const lever = new Group()
  lever.name = 'lever'
  lever.position.set(0, 62, -11)
  lever.add(
    part(new BoxGeometry(7, 5, 20), steel, 0, 0, -8),
    part(new BoxGeometry(12, 4, 9), steel, 1, 0, -21),
  )
  g.add(
    part(new CylinderGeometry(8, 4.5, 20, 28), sheath, 8),
    part(new CylinderGeometry(4, 4, 24, 18).rotateX(Math.PI / 2.9), black, 26, 0, 14),
    part(new CylinderGeometry(12, 8, 34, 32), black, 34),
    part(new CylinderGeometry(14.5, 12, 34, 32), sheath, 66),
    part(new SphereGeometry(14.5, 28, 14, 0, Math.PI * 2, 0, Math.PI / 2), sheath, 83),
    lever,
    cable([[12, 66, 0], [34, 70, 0], [58, 96, 4], [66, 170, 10]], 5, black),
  ) // prettier-ignore
  return g
}

/** The chest from outside, lying on its left side: lung, diaphragm, fluid and the scope in its port. */
export function ChestScene({
  session,
  view = VIEWS.operator,
  shell = 'ribs',
  coverage = false,
  labels = [],
  ports,
  showScope = true,
  still = false,
}: ChestProps) {
  const { nodes: chest } = useGLTF(CHEST_MODEL, DRACO)
  const { nodes: body } = useGLTF(BODY_MODEL, DRACO)
  const textures = useTexture(TEXTURES)
  const invalidate = useThree((s) => s.invalidate)
  const { anatomy } = session

  const world = useMemo(() => {
    const shared = sharedUniforms(anatomy)
    const root = new Group()
    const scaled = new Group()
    scaled.scale.setScalar(1000)
    root.add(scaled)
    const put = (node: Mesh, material: ShaderMaterial, order = 0) => {
      const mesh = new Mesh(node.geometry, material)
      mesh.renderOrder = order
      mesh.frustumCulled = false
      scaled.add(mesh)
      return mesh
    }
    const parts: Record<string, Mesh> = {}
    for (const node of Object.values(chest as unknown as Record<string, Mesh>)) {
      if (!node.isMesh || node.name === 'wall') continue
      const lung = node.name.startsWith('lung')
      parts[node.name] = put(
        node,
        lung
          ? studioMaterial(shared, { tint: '#a8564c', kind: 'LUNG' })
          : studioMaterial(shared, {
              tint: '#ffffff',
              map: textures[node.name as 'wall'],
              kind: 'WALL',
            }),
      )
    }
    const bone = studioMaterial(shared, { tint: '#ffffff' })
    const ghost = studioMaterial(shared, { tint: '#f4ead2', alpha: 0.13, rim: 0.42 })
    const skin = studioMaterial(shared, { tint: '#ffd9c2', alpha: 0.05, rim: 0.5 })
    const ribs: Mesh[] = []
    let skinMesh: Mesh | null = null
    for (const node of Object.values(body as unknown as Record<string, Mesh>)) {
      if (!node.isMesh) continue
      if (node.name === 'skin') skinMesh = put(node, skin, 8)
      else if (node.name.startsWith('rib-right')) ribs.push(put(node, ghost, 6))
      else put(node, bone)
    }
    // Fluid: a sheet cut to the shape of the chest at its level.
    const [, ny, nz] = anatomy.info.size
    const pools = [0, 1, 2].map(() => {
      const mask = new DataTexture(new Uint8Array(ny * nz), nz, ny, RedFormat, UnsignedByteType)
      mask.magFilter = LinearFilter
      mask.minFilter = LinearFilter
      const pool = new Mesh(
        new PlaneGeometry((nz - 1) * anatomy.info.spacing, (ny - 1) * anatomy.info.spacing),
        new ShaderMaterial({
          transparent: true,
          side: DoubleSide,
          depthWrite: false,
          uniforms: { uMask: { value: mask }, uTint: { value: new Color('#c58a3a') } },
          vertexShader:
            'varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
          fragmentShader: `varying vec2 vUv; uniform sampler2D uMask; uniform vec3 uTint;
          void main(){ float m=texture2D(uMask,vUv).r; if(m<.45) discard; float rim=smoothstep(.62,.46,m);
          gl_FragColor=vec4(mix(uTint,vec3(1.,.93,.78),rim*.6),mix(.80,.95,rim));
          #include <colorspace_fragment>
          }`,
        }),
      )
      pool.renderOrder = 4
      root.add(pool)
      return { pool, mask, level: Infinity }
    })
    const septa = [0, 1].map(() => {
      const mesh = new Mesh(
        new BufferGeometry(),
        studioMaterial(shared, { tint: '#ecd28c', alpha: 0.42, rim: 0.4 }),
      )
      mesh.renderOrder = 5
      mesh.visible = false
      root.add(mesh)
      return mesh
    })
    // Scope
    const scope = new Group()
    const steel = studioMaterial(shared, { tint: '#c4ccd4' })
    const black = studioMaterial(shared, { tint: '#6b7884' })
    const green = studioMaterial(shared, { tint: '#3aa6b9' })
    const rods = Array.from({ length: 11 }, () => {
      const rod = new Mesh(white(new CylinderGeometry(3.5, 3.5, 1, 20, 1)), steel)
      scope.add(rod)
      return rod
    })
    const joints = Array.from({ length: 11 }, () => {
      const ball = new Mesh(white(new SphereGeometry(3.5, 16, 12)), steel)
      scope.add(ball)
      return ball
    })
    const trocar = new Mesh(white(new CylinderGeometry(5.4, 5.4, 1, 28, 1, true)), green)
    const flange = new Mesh(white(new CylinderGeometry(13, 13, 1, 32)), green)
    const sheath = studioMaterial(shared, { tint: '#39444f' })
    const handles = {
      rigid: rigidHandle(steel, black, sheath),
      flexible: flexHandle(steel, black, sheath),
    }
    scope.add(trocar, flange, handles.rigid, handles.flexible)
    const beam = new Mesh(
      new ConeGeometry(1, 1, 40, 1, true).translate(0, -0.5, 0),
      new MeshBasicMaterial({
        color: '#bfe9ff',
        transparent: true,
        opacity: 0.16,
        blending: AdditiveBlending,
        depthWrite: false,
        side: DoubleSide,
      }),
    )
    beam.renderOrder = 7
    scope.add(beam)
    scope.traverse((o) => {
      o.frustumCulled = false
    })
    root.add(scope)
    // Coverage: one disc for each point of the pleura that has to be seen or dusted.
    const points = anatomy.samples
      .map((s, i) => ({ s, i }))
      .sort((a, b) => Number(a.s.part === 'lung') - Number(b.s.part === 'lung'))
    const walls = points.filter(({ s }) => s.part !== 'lung').length
    const discs = new InstancedMesh(
      new CircleGeometry(3.4, 12),
      new MeshBasicMaterial({ transparent: true, opacity: 0.85 }),
      points.length,
    )
    const q = new Quaternion()
    const z = new Vector3(0, 0, 1)
    points.forEach(({ s }, k) => {
      q.setFromUnitVectors(z, v3(s.n))
      discs.setMatrixAt(
        k,
        new Matrix4().compose(
          v3(s.part === 'lung' ? anatomy.opened(s.p, 0) : s.p).addScaledVector(v3(s.n), 1.2),
          q,
          new Vector3(1, 1, 1),
        ),
      )
      discs.setColorAt(k, new Color('#46586a'))
    })
    discs.frustumCulled = false
    root.add(discs)
    return { shared, root, parts, ribs, skinMesh, pools, septa, tears: null as unknown, scope, rods, joints, steel, sheath, trocar, flange, handles, beam, discs, points, walls } // prettier-ignore
  }, [anatomy, body, chest, textures])

  useEffect(() => {
    /* eslint-disable react-hooks/immutability -- three.js objects */
    if (world.skinMesh) world.skinMesh.visible = shell === 'whole'
    world.ribs.forEach((rib) => {
      rib.visible = shell !== 'open'
    })
    world.discs.visible = Boolean(coverage)
    world.scope.visible = showScope
    /* eslint-enable react-hooks/immutability */
    invalidate()
  }, [coverage, invalidate, shell, showScope, world])
  useEffect(() => session.subscribe(invalidate), [invalidate, session])
  useEffect(
    () => () => {
      world.root.traverse((o) => {
        const mesh = o as Mesh
        if (mesh.isMesh) (mesh.material as ShaderMaterial).dispose()
      })
      world.pools.forEach(({ mask }) => mask.dispose())
      world.septa.forEach(({ geometry }) => geometry.dispose())
      world.shared.uReach.value.dispose()
    },
    [world],
  )

  useFrame(() => {
    const { shared } = world
    /* eslint-disable react-hooks/immutability -- three.js objects */
    setLook(shared, session.look)
    shared.uOpen.value = session.open
    shared.uBreath.value = 0
    const { pockets } = session
    world.pools.forEach((sheet, k) => {
      const { pool, mask } = sheet
      const level = pockets ? (pockets.levels[k] ?? 999) : session.level
      pool.visible = pockets ? (pockets.ml[k] ?? 0) > 0 : k === 0 && session.fluid > 0
      if (!pool.visible || Math.abs(sheet.level - level) <= 0.4) return
      sheet.level = level
      const { origin, spacing, size } = anatomy.info
      const data = mask.image.data as Uint8Array
      for (let j = 0; j < size[1]; j += 1)
        for (let i = 0; i < size[2]; i += 1) {
          const p: Vec3 = [level, origin[1] + j * spacing, origin[2] + i * spacing]
          const d = pockets && pockets.at(p) !== k ? 9 : anatomy.wall(p)
          data[j * size[2] + i] = Math.max(0, Math.min(255, 128 - d * 26))
        }
      mask.needsUpdate = true
      pool.matrixAutoUpdate = false
      // Columns: image across = z, image up = y, normal = -x.
      pool.matrix.makeBasis(new Vector3(0, 0, 1), new Vector3(0, 1, 0), new Vector3(-1, 0, 0))
      pool.matrix.setPosition(
        level,
        origin[1] + ((size[1] - 1) * spacing) / 2,
        origin[2] + ((size[2] - 1) * spacing) / 2,
      )
      ;(pool.material as ShaderMaterial).uniforms.uTint.value.set(session.fluidLook.colour)
    })
    if (pockets && world.tears !== pockets.tears) {
      world.tears = pockets.tears
      world.septa.forEach((mesh, k) => {
        mesh.visible = k < pockets.septa.length
        mesh.geometry.dispose()
        if (mesh.visible) mesh.geometry = septumGeometry(session, k, (p) => !pockets.gone(k, p))
      })
    }
    if (showScope) {
      const o = optics(session.port, session.kind, session.pose, 96)
      const line = o.shaft.map(v3)
      world.rods.forEach((rod, i) => {
        rod.visible = i + 1 < line.length
        if (rod.visible) stretch(rod, line[i], line[i + 1])
      })
      world.joints.forEach((ball, i) => {
        ball.visible = i < line.length
        if (ball.visible) ball.position.copy(line[i])
      })
      const d = v3(o.shaftDirection)
      const port = v3(session.port.p)
      const at = (s: number) => port.clone().addScaledVector(d, s)
      const inward = v3(session.port.inward)
      stretch(
        world.trocar,
        port.clone().addScaledVector(inward, -44),
        port.clone().addScaledVector(inward, 12),
      )
      stretch(
        world.flange,
        port.clone().addScaledVector(inward, -47),
        port.clone().addScaledVector(inward, -42),
      )
      const flexible = SCOPES[session.kind].bends > 0
      world.rods.forEach((rod, i) => {
        rod.material = flexible ? world.sheath : world.steel
        world.joints[i].material = flexible && i !== line.length - 1 ? world.sheath : world.steel
      })
      world.handles.rigid.visible = !flexible
      world.handles.flexible.visible = flexible
      const handle = flexible ? world.handles.flexible : world.handles.rigid
      const side = v3(o.right)
      handle.position.copy(at(-94))
      handle.quaternion.setFromRotationMatrix(
        new Matrix4().makeBasis(side, d.clone().negate(), side.clone().cross(d.clone().negate())),
      )
      handle.getObjectByName('lever')?.rotation.set((session.pose.flex / 160) * 0.7, 0, 0)
      const tip = v3(o.p)
      const far = Math.min(session.hit?.distance ?? 60, 110)
      const wide = Math.tan((SCOPES[session.kind].field * Math.PI) / 360) * far
      world.beam.position.copy(tip)
      world.beam.scale.set(wide, far, wide)
      world.beam.quaternion.setFromUnitVectors(new Vector3(0, -1, 0), v3(o.forward))
    }
    if (coverage) {
      const seen = new Color('#35d0e6')
      const not = new Color('#4b5b6b')
      const dusted = new Color('#ffffff')
      const heaped = new Color('#f2b84b')
      const talc = coverage === 'talc'
      world.discs.count = talc && session.open < 0.05 ? world.points.length : world.walls
      world.points.forEach(({ i }, k) =>
        world.discs.setColorAt(
          k,
          talc
            ? session.talc[i] > TALC.heap
              ? heaped
              : session.talc[i] > TALC.coat
                ? dusted
                : not
            : session.seen[i] > 1
              ? seen
              : not,
        ),
      )
      if (world.discs.instanceColor) world.discs.instanceColor.needsUpdate = true
    }
    /* eslint-enable react-hooks/immutability */
  })

  return (
    <>
      <primitive object={world.root} />
      {ports?.list.map((port) => {
        const chosen = ports.chosen === port
        const at = v3(port.p).addScaledVector(v3(port.inward), -9)
        return (
          <mesh
            key={`${port.space}-${port.line}`}
            position={at}
            renderOrder={12}
            onClick={(event) => {
              event.stopPropagation()
              ports.onPick(port)
            }}
          >
            <sphereGeometry args={[chosen ? 8 : 6, 20, 14]} />
            <meshBasicMaterial
              color={chosen ? '#35d0e6' : '#f2b84b'}
              depthTest={false}
              transparent
              opacity={chosen ? 1 : 0.8}
            />
          </mesh>
        )
      })}
      {labels.map((label) => (
        <Html
          key={label.text}
          position={label.at}
          zIndexRange={[20, 10]}
          style={{ pointerEvents: 'none' }}
        >
          <svg className="absolute overflow-visible" width={1} height={1} aria-hidden>
            <line
              x1={0}
              y1={0}
              x2={label.dx ?? 0}
              y2={label.dy ?? -30}
              stroke="rgba(226,240,250,.75)"
              strokeWidth={1.2}
            />
            <circle r={2.6} fill="#f1f7fb" />
          </svg>
          <span
            className="absolute whitespace-nowrap rounded-md bg-slate-950/85 px-2 py-0.5 text-xs font-medium text-slate-100 ring-1 ring-white/15"
            style={{
              left: label.dx ?? 0,
              top: label.dy ?? -30,
              transform: `translate(${(label.dx ?? 0) > 4 ? '0' : (label.dx ?? 0) < -4 ? '-100%' : '-50%'}, ${(label.dy ?? -30) > 0 ? '0' : '-100%'})`,
            }}
          >
            {label.text}
          </span>
        </Html>
      ))}
      <Framing view={view} still={still} />
    </>
  )
}
useGLTF.preload(BODY_MODEL, DRACO)

/** Keeps the chosen view framed for any canvas shape, and glides between views. */
function Framing({ view, still }: { view: ChestViewpoint; still: boolean }) {
  const controls = useRef<Orbit>(null)
  const { camera, size, invalidate } = useThree()
  const move = useRef<{ p0: Vector3; t0: Vector3; p1: Vector3; t1: Vector3; t: number } | null>(
    null,
  )
  const first = useRef(true)
  useEffect(() => {
    const orbit = controls.current
    if (!orbit) return
    const lens = camera as PerspectiveCamera
    lens.up.set(-1, 0, 0)
    const half = Math.tan((lens.fov * Math.PI) / 360)
    const aspect = size.width / Math.max(size.height, 1)
    const far = Math.max(view.width / 2 / half / aspect, (view.width * 0.6) / 2 / half)
    const t1 = v3(view.target)
    const p1 = v3(view.from).normalize().multiplyScalar(far).add(t1)
    if (first.current || still) {
      first.current = false
      camera.position.copy(p1)
      orbit.target.copy(t1)
      orbit.update()
    } else move.current = { p0: camera.position.clone(), t0: orbit.target.clone(), p1, t1, t: 0 }
    invalidate()
  }, [camera, invalidate, size.height, size.width, still, view])
  useFrame((_, dt) => {
    const m = move.current
    const orbit = controls.current
    if (!m || !orbit) return
    m.t = Math.min(1, m.t + Math.min(dt, 0.05) / 0.8)
    const e = m.t * m.t * (3 - 2 * m.t)
    camera.position.lerpVectors(m.p0, m.p1, e)
    orbit.target.lerpVectors(m.t0, m.t1, e)
    orbit.update()
    if (m.t >= 1) move.current = null
    else invalidate()
  })
  return (
    <OrbitControls
      ref={controls}
      makeDefault
      enablePan={false}
      enableDamping={false}
      minDistance={180}
      maxDistance={1600}
      onStart={() => {
        move.current = null
      }}
    />
  )
}
