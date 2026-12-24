import { useGLTF, useTexture } from '@react-three/drei'
import { useFrame, useThree } from '@react-three/fiber'
import { useEffect, useMemo } from 'react'
import {
  BufferAttribute,
  BufferGeometry,
  Color,
  CylinderGeometry,
  DynamicDrawUsage,
  Group,
  HalfFloatType,
  InstancedBufferAttribute,
  InstancedMesh,
  LinearFilter,
  LinearMipmapLinearFilter,
  LinearSRGBColorSpace,
  Matrix4,
  Mesh,
  NoToneMapping,
  OrthographicCamera,
  PerspectiveCamera,
  PlaneGeometry,
  Quaternion,
  RepeatWrapping,
  Scene,
  ShaderMaterial,
  SphereGeometry,
  SRGBColorSpace,
  type Texture,
  Vector3,
  WebGLRenderTarget,
} from 'three'

import { type Anatomy, ASSETS, type Sample } from '../engine/anatomy'
import { SCOPES, TROCAR } from '../engine/scope'
import type { Session } from '../engine/session'
import { clamp, type Vec3 } from '../engine/vec'
import { adhesionGeometry } from './adhesions'
import { septumGeometry } from './septa'
import {
  fluidMaterial,
  PaintLayer,
  type PaintedPart,
  POST_FRAGMENT,
  POST_VERTEX,
  setLook,
  setPockets,
  sharedUniforms,
  type SharedUniforms,
  tissueMaterial,
  TEARS,
  toolMaterial,
} from './tissue'

export const DRACO = '/fluoroview/draco/'
export const CHEST_MODEL = `${ASSETS}/chest.glb`
export const TEXTURES = {
  wall: `${ASSETS}/wall.webp`,
  wallBump: `${ASSETS}/wall-normal.webp`,
  mediastinum: `${ASSETS}/mediastinum.webp`,
  mediastinumBump: `${ASSETS}/mediastinum-normal.webp`,
  diaphragm: `${ASSETS}/diaphragm.webp`,
  diaphragmBump: `${ASSETS}/diaphragm-normal.webp`,
  lung: `${ASSETS}/lung.webp`,
  lungBump: `${ASSETS}/lung-normal.webp`,
}

function prepare(textures: Record<keyof typeof TEXTURES, Texture>, anisotropy: number) {
  for (const [name, texture] of Object.entries(textures)) {
    texture.anisotropy = anisotropy
    if (!name.endsWith('Bump') && name !== 'lung') texture.colorSpace = SRGBColorSpace
    if (name.startsWith('lung')) texture.wrapS = texture.wrapT = RepeatWrapping
    texture.needsUpdate = true
  }
}

const v3 = (v: Vec3) => new Vector3(v[0], v[1], v[2])

const UP = new Vector3(0, 1, 0)
/** A rod between two points. */
export function stretch(mesh: Mesh, a: Vector3, b: Vector3) {
  const d = b.clone().sub(a)
  mesh.position.copy(a).addScaledVector(d, 0.5)
  mesh.scale.set(1, Math.max(d.length(), 0.01), 1)
  mesh.quaternion.setFromUnitVectors(UP, d.normalize())
}

function white(geometry: BufferGeometry) {
  const count = geometry.attributes.position.count
  geometry.setAttribute('color', new BufferAttribute(new Float32Array(count * 4).fill(1), 4))
  return geometry
}

/** A low mound of unit radius and height whose edge runs out flat. */
function moundGeometry(rings: number, sides: number) {
  const position: number[] = [0, 0, 1]
  const index: number[] = []
  for (let i = 1; i <= rings; i += 1) {
    const r = i / rings
    const z = (0.5 + 0.5 * Math.cos(Math.PI * r)) ** 0.62 - 0.03 * r
    for (let j = 0; j < sides; j += 1) {
      const a = (j / sides) * Math.PI * 2
      position.push(Math.cos(a) * r * 1.18, Math.sin(a) * r * 1.18, z)
      const next = (j + 1) % sides
      if (i === 1) index.push(0, 1 + j, 1 + next)
      else {
        const inner = 1 + (i - 2) * sides
        const outer = inner + sides
        index.push(inner + j, outer + j, outer + next, inner + j, outer + next, inner + next)
      }
    }
  }
  const geometry = new BufferGeometry()
  geometry.setAttribute('position', new BufferAttribute(new Float32Array(position), 3))
  geometry.setIndex(index)
  geometry.computeVertexNormals()
  return geometry
}

/** Deposits: lumpy mounds whose base blends into the pleura. */
function lesionMesh(session: Session, shared: SharedUniforms) {
  if (!session.lesions.length) return null
  const small = session.lesions.every((l) => l.r < 2)
  const geometry = white(small ? moundGeometry(6, 14) : moundGeometry(16, 36))
  const material = tissueMaterial('nodule', shared)
  const mesh = new InstancedMesh(geometry, material, session.lesions.length)
  const look = new Float32Array(session.lesions.length * 3)
  const q = new Quaternion()
  const spin = new Quaternion()
  const z = new Vector3(0, 0, 1)
  session.lesions.forEach((lesion, i) => {
    q.setFromUnitVectors(z, v3(lesion.n))
    spin.setFromAxisAngle(z, lesion.turn)
    const wide = 0.85 + lesion.tint * 0.35
    mesh.setMatrixAt(
      i,
      new Matrix4().compose(
        v3(lesion.p),
        q.clone().multiply(spin),
        new Vector3(lesion.r * wide, lesion.r / wide, lesion.height),
      ),
    )
    look.set([lesion.kind === 'granuloma' ? 1 : 0, lesion.tint, 0], i * 3)
  })
  const near = nearestSamples(
    session.lesions.map(({ p }) => p),
    session.anatomy,
    (s) => s.part !== 'lung',
  )
  const looks = new InstancedBufferAttribute(look, 3)
  geometry.setAttribute('aLook', looks)
  mesh.frustumCulled = false
  return {
    mesh,
    dust() {
      for (let i = 0; i < session.lesions.length; i += 1) look[i * 3 + 2] = near(i, session.talc)
      looks.needsUpdate = true
    },
  }
}

/** Reads the talc at each point from the four samples of pleura nearest to it. */
function nearestSamples(points: Vec3[], anatomy: Anatomy, want: (s: Sample) => boolean) {
  const pool = anatomy.samples.map((s, i) => ({ s, i })).filter(({ s }) => want(s))
  const index = new Uint16Array(points.length * 4)
  const weight = new Float32Array(points.length * 4)
  const best = [0, 0, 0, 0]
  const far = [0, 0, 0, 0]
  points.forEach((p, k) => {
    far.fill(Infinity)
    for (const { s, i } of pool) {
      const d = (s.p[0] - p[0]) ** 2 + (s.p[1] - p[1]) ** 2 + (s.p[2] - p[2]) ** 2
      if (d >= far[3]) continue
      let at = 3
      while (at > 0 && far[at - 1] > d) {
        far[at] = far[at - 1]
        best[at] = best[at - 1]
        at -= 1
      }
      far[at] = d
      best[at] = i
    }
    const w = far.map((d) => 1 / (d + 12))
    const whole = w.reduce((a, b) => a + b, 0)
    for (let j = 0; j < 4; j += 1) {
      index[k * 4 + j] = best[j]
      weight[k * 4 + j] = w[j] / whole
    }
  })
  /** On the scale of the painted layer: 1 is caked. */
  return (k: number, talc: Float32Array) => {
    let sum = 0
    for (let j = 0; j < 4; j += 1) sum += talc[index[k * 4 + j]] * weight[k * 4 + j]
    return Math.min(1, sum * 0.42)
  }
}

/** Powder on the lung, kept at each vertex. */
function lungDust(geometry: BufferGeometry, anatomy: Anatomy) {
  const position = geometry.attributes.position
  const value = new BufferAttribute(new Float32Array(position.count), 1)
  geometry.setAttribute('aTalc', value)
  let near: ReturnType<typeof nearestSamples> | null = null
  return (talc: Float32Array) => {
    near ??= nearestSamples(
      Array.from(
        { length: position.count },
        (_, i): Vec3 => [position.getX(i) * 1000, position.getY(i) * 1000, position.getZ(i) * 1000],
      ),
      anatomy,
      (s) => s.part === 'lung',
    )
    for (let i = 0; i < position.count; i += 1) value.setX(i, near(i, talc))
    value.needsUpdate = true
  }
}

/** Forceps, suction and talc catheters, built along -z from the lens. */
function buildTools(shared: SharedUniforms) {
  const steel = toolMaterial(shared, '#aeb4ba', 1)
  const dark = toolMaterial(shared, '#3b434c', 0.4)
  const clear = toolMaterial(shared, '#66747c', 0.15)
  const along = (g: BufferGeometry, z: number) => white(g.rotateX(Math.PI / 2).translate(0, 0, z))
  const forceps = new Group()
  forceps.add(new Mesh(along(new CylinderGeometry(0.85, 0.85, 60, 20), 32), steel))
  forceps.add(new Mesh(along(new CylinderGeometry(0.98, 0.98, 3, 20), 0.5), dark))
  const jaws = [1, -1].map((side) => {
    const hinge = new Group()
    const cup = new SphereGeometry(1.45, 20, 12, 0, Math.PI * 2, 0, Math.PI / 2)
    cup.scale(0.92, 0.72, 2.3)
    cup.rotateZ(side > 0 ? 0 : Math.PI)
    white(cup)
    const bowl = new Mesh(cup, steel)
    bowl.position.z = -4.2
    hinge.add(bowl)
    hinge.add(new Mesh(along(new CylinderGeometry(0.45, 0.6, 3, 10), -1.6), steel))
    forceps.add(hinge)
    return { hinge, side }
  })
  const suction = new Group()
  suction.add(new Mesh(along(new CylinderGeometry(1.1, 1.1, 60, 22, 1, true), 30), clear))
  suction.add(new Mesh(along(new CylinderGeometry(0.82, 0.82, 59.6, 18, 1, true), 30), dark))
  const talc = new Group()
  talc.add(new Mesh(along(new CylinderGeometry(1.0, 1.0, 60, 22, 1, true), 30), clear))
  talc.add(new Mesh(along(new CylinderGeometry(0.75, 0.75, 59.6, 18, 1, true), 30), dark))
  return { forceps, suction, talc, jaws, materials: [steel, dark, clear] }
}

const MOTES = 1400
function talcCloud() {
  const geometry = new BufferGeometry()
  const position = new BufferAttribute(new Float32Array(MOTES * 18), 3)
  position.setUsage(DynamicDrawUsage)
  geometry.setAttribute('position', position)
  const corner = new Float32Array(MOTES * 12)
  const fade = new BufferAttribute(new Float32Array(MOTES * 6), 1)
  fade.setUsage(DynamicDrawUsage)
  for (let i = 0; i < MOTES; i += 1) corner.set([-1, -1, 1, -1, 1, 1, -1, -1, 1, 1, -1, 1], i * 12)
  geometry.setAttribute('corner', new BufferAttribute(corner, 2))
  geometry.setAttribute('fade', fade)
  const material = new ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: { uGlow: { value: 1 } },
    vertexShader: `attribute vec2 corner; attribute float fade; varying vec2 vC; varying float vF; varying float vD;
      void main(){ vC=corner; vF=fade; vec4 m=viewMatrix*vec4(position,1.); vD=-m.z; m.xy+=corner*(1.+9.*(1.-fade)); gl_Position=projectionMatrix*m; }`,
    fragmentShader: `varying vec2 vC; varying float vF; varying float vD; uniform float uGlow;
      void main(){ float a=exp(-dot(vC,vC)*3.)*vF*vF*.15*smoothstep(3.,14.,vD); gl_FragColor=vec4(vec3(.92,.92,.9)*uGlow/(vD*vD+120.),a); }`,
  })
  const mesh = new Mesh(geometry, material)
  mesh.frustumCulled = false
  const motes = Array.from({ length: MOTES }, () => ({
    p: new Vector3(),
    v: new Vector3(),
    life: 0,
  }))
  let next = 0
  return {
    mesh,
    step(dt: number, spraying: boolean, from: Vector3, direction: Vector3) {
      if (spraying)
        for (let i = 0; i < 16; i += 1) {
          const m = motes[(next = (next + 1) % MOTES)]
          m.p.copy(from)
          m.v
            .set(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5)

            .multiplyScalar(1.5)
            .add(direction)
            .multiplyScalar(90 + Math.random() * 60)
          m.life = 1
        }
      let any = false
      motes.forEach((m, i) => {
        if (m.life > 0) {
          any = true
          m.life = Math.max(0, m.life - dt * 0.75)
          m.v.multiplyScalar(Math.exp(-dt * 2.6))
          m.v.x += dt * 5
          m.p.addScaledVector(m.v, dt)
        }
        for (let k = 0; k < 6; k += 1) {
          position.setXYZ(i * 6 + k, m.p.x, m.p.y, m.p.z)
          fade.setX(i * 6 + k, m.life)
        }
      })
      mesh.visible = any
      position.needsUpdate = true
      fade.needsUpdate = true
    },
    material,
  }
}

/** How far up the pericardium a breath is felt, in m. */
const RIDES = 0.034

/**
 * The mediastinum rests on the diaphragm, so its lower edge goes up and down with it. Without this
 * the two come apart where they meet.
 */
function rideDiaphragm(mediastinum: BufferGeometry, diaphragm: BufferGeometry) {
  const geometry = mediastinum.clone()
  const p = geometry.attributes.position
  const color = geometry.attributes.color
  const floor = diaphragm.attributes.position
  const moves = diaphragm.attributes.color
  for (let i = 0; i < p.count; i += 1) {
    let near = RIDES
    let at = -1
    for (let j = 0; j < floor.count; j += 1) {
      const dy = p.getY(i) - floor.getY(j)
      if (dy > near || dy < -near) continue
      const d = Math.hypot(dy, p.getX(i) - floor.getX(j), p.getZ(i) - floor.getZ(j))
      if (d < near) {
        near = d
        at = j
      }
    }
    if (at < 0) continue
    const t = 1 - Math.max(0, near - 0.001) / RIDES
    color.setY(i, moves.getY(at) * t * t * (3 - 2 * t))
  }
  return geometry
}

/** Everything inside the chest, lit by the scope and drawn through its camera. */
export function ScopeScene({ session, sharp = 1 }: { session: Session; sharp?: number }) {
  const { gl, size, viewport } = useThree()
  const { nodes } = useGLTF(CHEST_MODEL, DRACO)
  const textures = useTexture(TEXTURES)

  const world = useMemo(() => {
    prepare(textures, Math.min(8, gl.capabilities.getMaxAnisotropy()))
    const shared = sharedUniforms(session.anatomy)
    const scene = new Scene()
    scene.background = new Color('#000000')
    const paint: Record<PaintedPart, PaintLayer> = {
      wall: new PaintLayer('wall'),
      mediastinum: new PaintLayer('mediastinum'),
      diaphragm: new PaintLayer('diaphragm'),
    }
    const chest = new Group()
    chest.scale.setScalar(1000)
    const dusts: ((talc: Float32Array) => void)[] = []
    for (const node of Object.values(nodes as unknown as Record<string, Mesh>)) {
      if (!node.isMesh) continue
      const lung = node.name.startsWith('lung')
      const part = node.name as PaintedPart
      const material = lung
        ? tissueMaterial('lung', shared, { map: textures.lung, bump: textures.lungBump })
        : tissueMaterial('wall', shared, {
            map: textures[part],
            bump: textures[`${part}Bump` as 'wallBump'],
            mask: paint[part].texture,
          })
      const geometry = lung
        ? node.geometry.clone()
        : part === 'mediastinum'
          ? rideDiaphragm(
              node.geometry,
              (nodes as unknown as Record<string, Mesh>).diaphragm.geometry,
            )
          : node.geometry
      if (lung) dusts.push(lungDust(geometry, session.anatomy))
      const mesh = new Mesh(geometry, material)
      mesh.frustumCulled = false
      chest.add(mesh)
    }
    scene.add(chest)
    // One surface for each pocket; a chest without septa uses the first.
    const pools = [0, 1, 2].map((k) => {
      const pool = new Mesh(white(new PlaneGeometry(330, 330)), fluidMaterial(shared, k))
      pool.rotation.y = -Math.PI / 2
      pool.position.set(0, -20, 0)
      pool.renderOrder = 5
      pool.frustumCulled = false
      scene.add(pool)
      return pool
    })
    const septa = [0, 1].map(() => {
      const mesh = new Mesh(new BufferGeometry(), tissueMaterial('septum', shared))
      mesh.frustumCulled = false
      mesh.renderOrder = 3
      mesh.visible = false
      scene.add(mesh)
      return mesh
    })
    const tools = buildTools(shared)
    const hand = new Group()
    hand.add(tools.forceps, tools.suction, tools.talc)
    hand.traverse((o) => {
      o.frustumCulled = false
    })
    scene.add(hand)
    // The trocar round the lens, and the shaft behind it for a tip that looks back.
    const tube = toolMaterial(shared, '#17444d', 0.5)
    const sleeve = new Mesh(
      white(new CylinderGeometry(TROCAR.bore, TROCAR.bore, 1, 48, 24, true)),
      tube,
    )
    const cover = toolMaterial(shared, '#39444f', 0.1)
    const shaft = Array.from({ length: 9 }, () => new Mesh(white(new CylinderGeometry(3.5, 3.5, 1, 24, 4)), cover)) // prettier-ignore
    for (const mesh of [sleeve, ...shaft]) {
      mesh.frustumCulled = false
      scene.add(mesh)
    }
    const cloud = talcCloud()
    scene.add(cloud.mesh)
    const strands = new Group()
    const cordMaterial = tissueMaterial('cord', shared)
    const veilMaterial = tissueMaterial('veil', shared)
    scene.add(strands)
    const camera = new PerspectiveCamera(78, 1, 0.8, 420)
    const film = new Scene()
    const post = new ShaderMaterial({
      vertexShader: POST_VERTEX,
      fragmentShader: POST_FRAGMENT,
      depthTest: false,
      uniforms: {
        uImage: { value: null as Texture | null },
        uTime: { value: 0 },
        uFog: { value: 0 },
        uHaze: { value: 0 },
        uAspect: { value: 1 },
        uGain: { value: 1 },
      },
    })
    const sheet = new Mesh(new PlaneGeometry(2, 2), post)
    sheet.frustumCulled = false
    film.add(sheet)
    return {
      shared, scene, paint, dusts, pools, septa, sleeve, shaft, tools, hand, cloud, strands, cordMaterial, veilMaterial, camera, film, post,
      flat: new OrthographicCamera(-1, 1, 1, -1, 0, 1),
      lesions: null as ReturnType<typeof lesionMesh>,
      drawnTalc: 0,
      drawnLesions: null as unknown,
      drawnOpen: -1,
      drawnStrands: null as unknown,
      drawnSepta: null as unknown,
      drawnTears: null as unknown,
      septaOpen: -1,
      exposure: 1,
    } // prettier-ignore
  }, [gl, nodes, session, textures])

  const target = useMemo(() => {
    const px = Math.round(
      clamp(Math.min(size.width, size.height) * viewport.dpr * sharp, 256, 1500),
    )
    const t = new WebGLRenderTarget(px, px, {
      type: HalfFloatType,
      samples: 4,
      generateMipmaps: true,
      minFilter: LinearMipmapLinearFilter,
      magFilter: LinearFilter,
    })
    t.texture.colorSpace = LinearSRGBColorSpace
    return t
  }, [sharp, size.height, size.width, viewport.dpr])
  useEffect(() => () => target.dispose(), [target])
  useEffect(
    () =>
      session.onPaint((part, uv, channel, radius, amount) =>
        world.paint[part].dab(uv, channel, radius, amount),
      ),
    [session, world],
  )
  useEffect(
    () => () => {
      world.scene.traverse((o) => {
        const mesh = o as Mesh
        if (mesh.isMesh) (mesh.material as ShaderMaterial).dispose()
      })
      world.post.dispose()
      Object.values(world.paint).forEach((layer) => layer.texture.dispose())
      world.shared.uReach.value.dispose()
    },
    [world],
  )

  useFrame((_, dt) => {
    session.advance(dt)
    /* eslint-disable react-hooks/immutability -- three.js objects */
    const { shared, camera, tools } = world
    const o = session.optics()
    if (world.drawnLesions !== session.lesions) {
      if (world.lesions) world.scene.remove(world.lesions.mesh)
      world.lesions = lesionMesh(session, shared)
      if (world.lesions) world.scene.add(world.lesions.mesh)
      world.drawnLesions = session.lesions
    }
    if (world.drawnTalc !== session.talcVersion) {
      world.drawnTalc = session.talcVersion
      world.dusts.forEach((dust) => dust(session.talc))
      world.lesions?.dust()
    }
    if (
      world.drawnStrands !== session.adhesions ||
      Math.abs(world.drawnOpen - session.open) > 0.004
    ) {
      world.strands.children.forEach((o) => (o as Mesh).geometry.dispose())
      world.strands.clear()
      adhesionGeometry(session).forEach(({ geometry, veil }) => {
        const mesh = new Mesh(geometry, veil ? world.veilMaterial : world.cordMaterial)
        mesh.frustumCulled = false
        mesh.renderOrder = veil ? 3 : 2
        world.strands.add(mesh)
      })
      world.drawnStrands = session.adhesions
      world.drawnOpen = session.open
    }
    const { pockets } = session
    if (world.drawnSepta !== pockets || Math.abs(world.septaOpen - session.open) > 0.03) {
      world.septa.forEach((mesh, k) => {
        mesh.visible = k < (pockets?.septa.length ?? 0)
        mesh.geometry.dispose()
        if (mesh.visible) mesh.geometry = septumGeometry(session, k)
      })
      world.drawnSepta = pockets
      world.septaOpen = session.open
      world.drawnTears = null
    }
    if (pockets && world.drawnTears !== pockets.tears) {
      world.septa.forEach((mesh, k) => {
        const { uTears, uTorn } = (mesh.material as ShaderMaterial).uniforms
        const tears = pockets.tears.filter(({ septum }) => septum === k).slice(-TEARS)
        tears.forEach(({ p, r }, i) => uTears.value[i].set(...p, r))
        uTorn.value = tears.length
      })
      world.drawnTears = pockets.tears
    }
    world.septa.forEach((mesh, k) => {
      ;(mesh.material as ShaderMaterial).uniforms.uDown.value = pockets?.down[k] ?? 0
    })
    setPockets(shared, pockets)
    setLook(shared, session.look)
    shared.uOpen.value = session.open
    shared.uBreath.value = session.breath
    shared.uBeat.value = session.beat
    shared.uTime.value = session.time
    shared.uFluid.value = session.level
    shared.uFluidColour.value.set(session.fluidLook.colour)
    shared.uFluidClear.value = session.fluidLook.clear
    world.pools.forEach((pool, k) => {
      pool.visible = pockets ? (pockets.ml[k] ?? 0) > 0 : k === 0 && session.fluid > 0
      pool.position.x = pockets ? (pockets.levels[k] ?? 999) : session.level
      ;(pool.material as ShaderMaterial).uniforms.uStir.value = session.stir
    })
    const down = v3(o.shaftDirection)
    const along = (s: number) => v3(session.port.p).addScaledVector(down, s)
    const { sleeve } = session.pose
    stretch(world.sleeve, along(sleeve - TROCAR.long), along(sleeve))
    // Drawn only for the bending scope: a straight one never sees itself.
    world.shaft.forEach((rod, i) => {
      rod.visible = i + 3 < o.shaft.length
      if (rod.visible) stretch(rod, v3(o.shaft[i]), v3(o.shaft[i + 1]))
    })
    camera.fov = SCOPES[session.kind].field
    camera.up.set(...o.up)
    camera.position.set(...o.p)
    camera.lookAt(o.p[0] + o.forward[0], o.p[1] + o.forward[1], o.p[2] + o.forward[2])
    camera.updateProjectionMatrix()
    camera.updateMatrixWorld()
    shared.uLight.value
      .set(...o.p)
      .addScaledVector(v3(o.up), 1.7)
      .addScaledVector(v3(o.right), 0.7)
    shared.uAxis.value.set(...o.forward)
    // The camera sets its own exposure from how far away the picture is.
    const goal = 0.68 / session.brightness
    world.exposure += (goal - world.exposure) * clamp(dt * 4)
    if (world.exposure < 2) world.exposure = goal
    shared.uPower.value = world.exposure
    shared.uAmbient.value = 0.075
    world.hand.position.copy(camera.position)
    world.hand.quaternion.copy(camera.quaternion)
    const reach = session.reach
    const gap = session.tool === 'forceps' ? clamp((session.hit?.distance ?? 20) - 10, 9, 34) : 13
    for (const name of ['forceps', 'suction', 'talc'] as const) {
      tools[name].visible = session.tool === name && reach > 0.02
      tools[name].position.set(2.1, -2.9, 6 - (gap + 6) * reach)
    }
    // The rigid forceps are several times the size of the ones that fit a bending scope.
    const large = SCOPES[session.kind].forceps === 'rigid'
    tools.forceps.scale.setScalar(large ? 1.9 : 1)
    if (large) tools.forceps.position.y -= 1.6
    const bite = session.jaws < 1 ? Math.abs(session.jaws - 0.35) / 0.65 : 1
    tools.jaws.forEach(({ hinge, side }) => {
      hinge.rotation.x = side * 0.42 * clamp(bite)
    })
    if (session.tool === 'forceps' && session.jaws < 1)
      tools.forceps.position.z -= 7 * Math.exp(-(((session.jaws - 0.2) / 0.2) ** 2))
    const spout = new Vector3(2.1, -2.9, -gap - 1)
      .applyQuaternion(camera.quaternion)
      .add(camera.position)
    world.cloud.material.uniforms.uGlow.value = world.exposure
    world.cloud.step(
      Math.min(dt, 0.05),
      session.tool === 'talc' && session.active,
      spout,
      v3(o.forward),
    )
    gl.toneMapping = NoToneMapping
    gl.setRenderTarget(target)
    gl.clear()
    gl.render(world.scene, camera)
    gl.setRenderTarget(null)
    world.post.uniforms.uImage.value = target.texture
    world.post.uniforms.uTime.value = session.time
    world.post.uniforms.uFog.value = session.fog
    world.post.uniforms.uHaze.value = session.haze
    gl.render(world.film, world.flat)
    /* eslint-enable react-hooks/immutability */
  }, 1)
  return null
}
useGLTF.preload(CHEST_MODEL, DRACO)
