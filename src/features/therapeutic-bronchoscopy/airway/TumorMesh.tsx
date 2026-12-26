import { useEffect, useMemo, useRef } from 'react'
import {
  BufferAttribute,
  BufferGeometry,
  DoubleSide,
  type Group,
  MeshPhysicalMaterial,
} from 'three'

import { type PoseStore, usePoseFrame } from './store'
import type { TissueEdit, Tumor, TumorMesh as Shape } from '../tissue/tumor'
import { type AirwayUniforms, dressTissue } from './material'
import type { Pose } from './pose'
import type { Vec3 } from './space'

export function writeShape(geometry: BufferGeometry, shape: Shape) {
  geometry.setIndex(new BufferAttribute(shape.index, 1))
  geometry.setAttribute('position', new BufferAttribute(shape.positions, 3))
  geometry.setAttribute('normal', new BufferAttribute(shape.normals, 3))
  geometry.setAttribute('look', new BufferAttribute(shape.look, 4))
}

export function useTumorMaterial(uniforms: AirwayUniforms, inside: boolean) {
  const material = useMemo(
    () =>
      dressTissue(
        new MeshPhysicalMaterial({
          roughness: 0.42,
          clearcoat: inside ? 0.75 : 0.45,
          clearcoatRoughness: 0.3,
          side: DoubleSide,
        }),
        uniforms,
        { scale: 1, kind: 'tumor', inside },
      ),
    [inside, uniforms],
  )
  useEffect(() => () => material.dispose(), [material])
  return material
}

const keyOf = (edit: TissueEdit) => {
  const ball = ({ radius }: { radius: number }) => radius.toFixed(1)
  return [
    edit.grow.toFixed(2),
    edit.shave?.toFixed(2),
    edit.core?.depth.toFixed(1),
    edit.removed?.map(ball),
    edit.coagulated?.map(ball),
    edit.blanched?.map(ball),
    edit.frozen?.map(ball),
  ].join('|')
}

/** What remains of the tumor, worked out again whenever the pose changes it. */
export function TumorMesh({
  tumor,
  store,
  edit,
  uniforms,
  cut,
  inside = false,
}: {
  tumor: Tumor
  store: PoseStore
  edit: (pose: Pose) => TissueEdit
  uniforms: AirwayUniforms
  cut: boolean
  inside?: boolean
}) {
  const material = useTumorMaterial(uniforms, inside)
  const geometry = useMemo(() => new BufferGeometry(), [])
  const last = useRef('')
  const known = useRef<Tumor | null>(null)
  useEffect(() => () => geometry.dispose(), [geometry])
  const group = useRef<Group>(null)
  usePoseFrame(store, (pose) => {
    const state = edit(pose)
    if (group.current) group.current.visible = state.grow > 0.02
    const key = keyOf(state)
    if (key === last.current && known.current === tumor) return
    last.current = key
    known.current = tumor
    writeShape(geometry, tumor.remaining(state, cut))
  })
  return (
    <group ref={group}>
      <mesh geometry={geometry} material={material} frustumCulled={false} />
    </group>
  )
}

/** A piece that has come free, carried by the barrel, the forceps or the probe. */
export function TumorPiece({
  shape,
  store,
  place,
  uniforms,
  inside = false,
}: {
  shape: Shape
  store: PoseStore
  /** Where it has moved to, or null while it is still part of the tumor. */
  place: (pose: Pose) => Vec3 | null
  uniforms: AirwayUniforms
  inside?: boolean
}) {
  const material = useTumorMaterial(uniforms, inside)
  const group = useRef<Group>(null)
  const geometry = useMemo(() => {
    const made = new BufferGeometry()
    writeShape(made, shape)
    return made
  }, [shape])
  useEffect(() => () => geometry.dispose(), [geometry])
  usePoseFrame(store, (pose) => {
    if (!group.current) return
    const at = place(pose)
    group.current.visible = at !== null
    if (at) group.current.position.set(...at)
  })
  return (
    <group ref={group} visible={false}>
      <mesh geometry={geometry} material={material} frustumCulled={false} />
    </group>
  )
}
