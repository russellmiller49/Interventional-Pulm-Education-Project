import {
  Data3DTexture,
  LinearFilter,
  RedFormat,
  RGBAFormat,
  UnsignedByteType,
  Vector3,
  Vector4,
} from 'three'

import type { Vec3 } from '@/features/procedure-course/stage/label'

import { GRID } from '../engine/block'
import type { Lesion } from '../engine/lesion'
import type { Route } from '../engine/route'
import { ROUTE_STEP } from '../engine/route'
import { COUNT, type Energy, SIZE } from '../engine/solver'
import type { Solved } from '../engine/zone.worker'
import { noiseTexture } from './noise'
import type { AblationPose } from './pose'
import { TOOL_POINTS } from './shaders'

function gridTexture(data: Uint8Array, size: Vec3, channels: 1 | 4) {
  const texture = new Data3DTexture(data, ...size)
  texture.format = channels === 4 ? RGBAFormat : RedFormat
  texture.type = UnsignedByteType
  texture.minFilter = LinearFilter
  texture.magFilter = LinearFilter
  texture.unpackAlignment = 1
  texture.needsUpdate = true
  return texture
}

export const ZONE_KIND: Record<Energy, number> = { mwa: 1, rfa: 1, cryo: 2, pef: 3 }

/** Uniforms and textures that the cut face and the scans share. */
export class LungUniforms {
  readonly shared = {
    uVolume: { value: null as Data3DTexture | null },
    uEdge: { value: gridTexture(new Uint8Array(COUNT), SIZE, 1) },
    uHeat: { value: gridTexture(new Uint8Array(COUNT).fill(181), SIZE, 1) },
    uNoise: { value: noiseTexture() },
    uLesion: { value: new Vector3() },
    uRadius: { value: 7 },
    uDumbbell: { value: 0 },
    uSubsolid: { value: 0 },
    uLesionOn: { value: 1 },
    uZone: { value: 0 },
    uMove: { value: new Vector3() },
    uCollapse: { value: 0 },
    uAir: { value: 0 },
    uBlood: { value: 0 },
    uTool: { value: Array.from({ length: TOOL_POINTS }, () => new Vector4()) },
    uToolOn: { value: 0 },
  }
  private frame = -1
  private listeners = new Set<() => void>()
  private solved: Solved | null = null

  /** Tells every canvas that the picture changed. */
  changed() {
    this.listeners.forEach((listener) => listener())
  }
  onChange(listener: () => void) {
    this.listeners.add(listener)
    return () => {
      this.listeners.delete(listener)
    }
  }

  setVolume(data: Uint8Array) {
    this.shared.uVolume.value = gridTexture(data, GRID.size, 4)
  }

  setLesion({ centre, radius, shape, subsolid }: Lesion, shown = true) {
    this.shared.uLesion.value.set(...centre)
    this.shared.uRadius.value = radius
    this.shared.uDumbbell.value = shape === 'dumbbell' ? 1 : 0
    this.shared.uSubsolid.value = subsolid ? 1 : 0
    this.shared.uLesionOn.value = shown ? 1 : 0
  }

  setPose(pose: AblationPose) {
    const { shared } = this
    shared.uMove.value.set(pose.moveX, pose.moveY, pose.moveZ)
    shared.uCollapse.value = pose.collapse
    shared.uAir.value = pose.air
    shared.uBlood.value = pose.blood
  }

  /** Distance field of the zone at a moment, for meshing. */
  get edge() {
    return this.shared.uEdge.value.image.data as Uint8Array
  }

  /** Shows the zone at `time` (0-1 of all frames). */
  setZone(solved: Solved | null, energy: Energy | undefined, time: number) {
    const { shared } = this
    if (!solved || !energy || time <= 0) {
      if (shared.uZone.value === 0) return
      shared.uZone.value = 0
      this.frame = -1
      this.changed()
      return
    }
    shared.uZone.value = ZONE_KIND[energy]
    const at = Math.min(solved.edge.length - 1, time * (solved.edge.length - 1))
    if (Math.abs(at - this.frame) < 0.02 && solved === this.solved) return
    this.frame = at
    this.solved = solved
    const i = Math.min(solved.edge.length - 2, Math.floor(at))
    const k = at - i
    for (const [map, frames] of [
      [shared.uEdge.value, solved.edge],
      [shared.uHeat.value, solved.heat],
    ] as const) {
      const out = map.image.data as Uint8Array
      const a = frames[i]
      const b = frames[i + 1]
      for (let n = 0; n < COUNT; n += 1) out[n] = a[n] + (b[n] - a[n]) * k + 0.5
      map.needsUpdate = true
    }
    this.changed()
  }

  /** The metal in the lung, from the hilum to the tip. */
  setTool(route: Route, tip: number, radius: number, catheter: number, catheterRadius: number) {
    const { uTool, uToolOn } = this.shared
    const end = Math.max(tip, catheter)
    uToolOn.value = end > 1 ? 1 : 0
    // Points crowd toward the tip, where the tool bends out of the airway.
    uTool.value.forEach((v, i) => {
      const s = end * (i / (TOOL_POINTS - 1)) ** 0.8
      const p = route.points[Math.min(route.points.length - 1, Math.round(s / ROUTE_STEP))]
      v.set(p[0], p[1], p[2], s < catheter ? catheterRadius : radius)
    })
  }

  dispose() {
    this.shared.uVolume.value?.dispose()
    this.shared.uEdge.value.dispose()
    this.shared.uHeat.value.dispose()
  }
}
