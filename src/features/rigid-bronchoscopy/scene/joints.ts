import { useLoader } from '@react-three/fiber'
import { BufferAttribute, type BufferGeometry, FileLoader } from 'three'

import {
  clamp,
  GAPE,
  JAW_JOINT,
  JAW_SLIDE,
  NECK_JOINT,
  NECK_TURN,
  SKULL_JOINT,
  SKULL_TURN,
  tissueSide,
  turn,
  type Vec3,
  type YZ,
} from './space'

export const AIRWAY = '/rigid-bronchoscopy/airway/v1'

/** Grid written by `build_head.py joints`: jaw, skull and neck weights, then distance to the airway. */
const GRID = { ny: 228, nz: 195, y0: -126, z0: -214, step: 1.5, reach: 60 }

export interface Joints {
  /** jaw, skull, neck (0-1) and depth of tissue behind the airway surface, mm */
  at: (y: number, z: number) => [number, number, number, number]
}

function decode(buffer: ArrayBuffer): Joints {
  const data = new Uint16Array(buffer)
  const { ny, nz, y0, z0, step, reach } = GRID
  return {
    at(y, z) {
      const u = clamp((y - y0) / step, 0, ny - 1.001)
      const v = clamp((z - z0) / step, 0, nz - 1.001)
      const i = Math.floor(u)
      const j = Math.floor(v)
      const [fu, fv] = [u - i, v - j]
      const read = (k: number) => {
        const get = (a: number, b: number) => data[((i + a) * nz + j + b) * 4 + k] / 65535
        return (
          (get(0, 0) * (1 - fv) + get(0, 1) * fv) * (1 - fu) +
          (get(1, 0) * (1 - fv) + get(1, 1) * fv) * fu
        )
      }
      return [read(0), read(1), read(2), (read(3) * 2 - 1) * reach]
    },
  }
}

const decoded = new WeakMap<ArrayBuffer, Joints>()

export function useJoints(): Joints {
  const buffer = useLoader(FileLoader, `${AIRWAY}/joints.bin`, (loader) =>
    loader.setResponseType('arraybuffer'),
  ) as ArrayBuffer
  let joints = decoded.get(buffer)
  if (!joints) {
    joints = decode(buffer)
    decoded.set(buffer, joints)
  }
  return joints
}

/** Writes what the tissue shader needs to know about each vertex. */
export function rig(geometry: BufferGeometry, joints: Joints, scale: number, surface: boolean) {
  if (geometry.getAttribute('aJoint')) return geometry
  const p = geometry.getAttribute('position')
  const weights = new Float32Array(p.count * 4)
  const side = new Float32Array(p.count)
  for (let i = 0; i < p.count; i += 1) {
    const y = p.getY(i) * scale
    const z = p.getZ(i) * scale
    const at = joints.at(y, z)
    if (surface) at[3] = 0
    weights.set(at, i * 4)
    side[i] = tissueSide(y, z)
  }
  geometry.setAttribute('aJoint', new BufferAttribute(weights, 4))
  geometry.setAttribute('aSide', new BufferAttribute(side, 1))
  return geometry
}

/** Where a point of the model lies for a given head and jaw position. Mirrors the shader. */
export function bendPoint(
  [x, y, z]: Vec3,
  joints: Joints,
  { head, jaw }: { head: number; jaw: number },
): Vec3 {
  const [wj, ws, wn] = joints.at(y, z)
  const shut = (1 - jaw) * wj
  let q: YZ = turn([y, z], JAW_JOINT, -GAPE * shut)
  q = [q[0] - JAW_SLIDE[0] * shut, q[1] - JAW_SLIDE[1] * shut]
  q = turn(q, SKULL_JOINT, SKULL_TURN * (1 - head) * ws)
  q = turn(q, NECK_JOINT, NECK_TURN * (1 - head) * wn)
  return [x, q[0], q[1]]
}
