import { useFrame, useThree } from '@react-three/fiber'
import { type RefObject, useEffect, useMemo, useRef } from 'react'
import { BufferGeometry, type Group, type Mesh, Vector3 } from 'three'

import { BloodPool } from '../airway/BloodPool'
import { AirwayFlame } from '../airway/FireParts'
import type { AirwayUniforms } from '../airway/material'
import { toolRoute } from '../airway/route'
import { narrow, narrowingAt } from '../airway/site'
import { add, clamp, pathTo, unit, type Vec3 } from '../airway/space'
import type { PoseStore } from '../airway/store'
import { useTumorMaterial, writeShape } from '../airway/TumorMesh'
import type { SimTool } from './patients'
import type { Piece, Session } from './session'

/** What the learner is doing right now; read once per frame. */
export interface Hand {
  tool: SimTool
  /** Place pointed to in the round picture, -1 to 1 each way. */
  x: number
  y: number
  down: boolean
  dial: number
}

/** Moves the patient on, once per frame, from where the learner points. */
export function Driver({
  session,
  store,
  hand,
  onNews,
}: {
  session: Session
  store: PoseStore
  hand: RefObject<Hand>
  onNews: () => void
}) {
  const { camera, invalidate } = useThree()
  const since = useRef(0)
  const over = useRef(false)
  const ray = useMemo(() => new Vector3(), [])
  useEffect(() => invalidate(), [invalidate, session])
  useFrame((_, dt) => {
    if (over.current) return
    const { x, y, tool, down, dial } = hand.current
    ray.set(x, y, 0.5).unproject(camera).sub(camera.position).normalize()
    const hit = session.look(camera.position.toArray(), ray.toArray())
    session.tick(Math.min(dt, 0.05), { tool, hit, down, dial })
    store.set(session.pose)
    since.current += dt
    if (since.current > 0.12 || session.ending) {
      since.current = 0
      onNews()
    }
    if (session.ending) over.current = true
    invalidate()
  }, -2)
  return null
}

const SOURCES = 8

/** What is left of the tumor, the piece on the way out, and the bleeding, in either view. */
export function Field({
  session,
  store,
  uniforms,
  cut,
  still,
}: {
  session: Session
  store: PoseStore
  uniforms: AirwayUniforms
  cut: boolean
  still: boolean
}) {
  const { site, patient, carved } = session
  const material = useTumorMaterial(uniforms, !cut)
  useEffect(() => {
    material.color.set(patient.tint ?? '#ffffff')
  }, [material, patient])
  const [body, loose] = useMemo(() => [new BufferGeometry(), new BufferGeometry()], [])
  const drops = useRef<(Mesh | null)[]>([])
  const piece = useRef<Group>(null)
  const drawn = useRef({ version: -1, ice: 0, piece: null as Piece | null })
  const time = useRef(0)
  useEffect(
    () => () => {
      body.dispose()
      loose.dispose()
    },
    [body, loose],
  )
  useFrame((_, dt) => {
    const last = drawn.current
    const ice = Math.round((session.frozen?.radius ?? 0) * 6) / 6
    if (last.version !== carved.version || last.ice !== ice) {
      last.version = carved.version
      last.ice = ice
      writeShape(body, carved.mesh(cut, session.frozen ?? undefined))
    }
    if (last.piece !== session.piece) {
      last.piece = session.piece
      if (session.piece) writeShape(loose, cut ? session.piece.cut : session.piece.inside)
    }
    const { pose } = session
    if (piece.current) {
      const held = session.piece !== null && pose.tool > pose.cam + 2
      piece.current.visible = held
      if (held)
        piece.current.position.set(...add(toolRoute(site, pose)(0).at, session.piece!.from, -1))
    }
    // Blood wells up where tissue was torn.
    if (!still) time.current += Math.min(dt, 0.05)
    const wall = narrowingAt(site, patient.half, pose.squeeze)
    const strongest = session.sources.toSorted((a, b) => b.rate - a.rate)
    drops.current.forEach((drop, i) => {
      if (!drop) return
      const source = strongest[i]
      drop.visible = source !== undefined && (!cut || source.at[2] < 2)
      if (!drop.visible) return
      const middle = pathTo(site.path)
      const f = middle.at(middle.nearest(source.at))
      const inward = unit(add(f.at, source.at, -1))
      const size = 0.7 + 20 * clamp(source.rate, 0, 0.09)
      const beat = 1 + 0.12 * Math.sin(time.current * 7 + i * 2)
      const at: Vec3 = add(narrow(source.at, wall), inward, 0.25 * size)
      drop.position.set(at[0], at[1], cut ? Math.min(at[2], 0.4) : at[2])
      drop.scale.setScalar(size * beat)
    })
  })
  return (
    <>
      <mesh geometry={body} material={material} frustumCulled={false} />
      <group ref={piece} visible={false}>
        <mesh geometry={loose} material={material} frustumCulled={false} />
      </group>
      {Array.from({ length: SOURCES }, (_, i) => (
        <mesh
          key={i}
          visible={false}
          ref={(mesh) => {
            drops.current[i] = mesh
          }}
        >
          <sphereGeometry args={[1, 20, 14]} />
          <meshPhysicalMaterial
            color="#8d060b"
            roughness={0.22}
            clearcoat={0.8}
            emissive="#2c0102"
          />
        </mesh>
      ))}
      <BloodPool
        store={store}
        site={site}
        from={-patient.half - 40}
        to={patient.half + 26}
        still={still}
      />
      <AirwayFlame store={store} site={site} still={still} />
    </>
  )
}
