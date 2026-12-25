import {
  type Group,
  type IUniform,
  type Material,
  Matrix4,
  Vector4,
  type WebGLProgramParametersWithUniforms,
} from 'three'

import { PoseStore } from '@/features/procedure-course/stage/pose'

import { BARREL_RADIUS, RAD } from './space'
import { RELIT } from './tissue'

/**
 * The airway below the larynx with the barrel working in it, seen from the front. The barrel is
 * straight, so it is the patient that lines up: the trachea leans with it about the carina and the
 * bronchus it enters straightens.
 */
export interface WorkPose {
  barrel: number
  /** tip of the barrel past the carina along its own axis, mm; negative is above */
  depth: number
  /** lean of the barrel, degrees: positive points to the patient's left bronchus */
  yaw: number
  /** clock position of the lip in degrees: 0 = 12 o'clock, 90 = 3 o'clock */
  roll: number
  /** telescope tip behind the lip, mm */
  optic: number
  /** forceps tip beyond the lip, mm */
  forceps: number
  /** opening of the jaws, 0-1 */
  bite: number
  /** tumor freed from the wall 0-1, and how far it has been carried up the barrel, mm */
  freed: number
  carried: number
  /** blood at the base 0-1 */
  blood: number
  /** dilating balloon beyond the lip, 0 folded to 1 full */
  balloon: number
  /** narrowing opened by dilation, 0-1 */
  opened: number
  /** foreign body, mm past the carina along the right side */
  object: number
  /** how full each lung is, 0-1 */
  left: number
  right: number
}

export const WORK_REST: WorkPose = {
  barrel: 1,
  depth: -34,
  yaw: 0,
  roll: 180,
  optic: 11,
  forceps: -30,
  bite: 0,
  freed: 0,
  carried: 0,
  blood: 0,
  balloon: 0,
  opened: 0,
  object: 34,
  left: 0.5,
  right: 0.5,
}
export type WorkStore = PoseStore<WorkPose>
export const workStore = (pose: Partial<WorkPose> = {}): WorkStore =>
  new PoseStore<WorkPose>({ ...WORK_REST, ...pose })

export const HILUM = -99
/** Resting angle of each main bronchus off the trachea, degrees. */
export const BRANCH = { left: 43, right: -23 }

/** Unit vector toward the tip, in the coronal plane (x, y). */
export const axisOf = (yaw: number): [number, number] => [Math.sin(yaw * RAD), -Math.cos(yaw * RAD)]
/** How far the barrel has followed a bronchus, 0-1. */
const entered = (depth: number) => Math.min(1, Math.max(0, (depth + 4) / 22))
/** The mouth of the bronchus lies beside the midline, so the axis moves over as the barrel enters. */
export const offsetOf = (depth: number, yaw: number) =>
  entered(depth) * (yaw > 0 ? 7 * Math.min(1, yaw / 14) : 5 * Math.max(-1, yaw / 10))
export const tipOf = (depth: number, yaw: number, at = depth): [number, number] => {
  const [dx, dy] = axisOf(yaw)
  return [offsetOf(depth, yaw) + dx * at, HILUM + dy * at]
}

export interface TreeUniforms {
  /** tip x, tip y, yaw, radius */
  uTube: IUniform<Vector4>
  /** straightening of the left and right bronchus, radians; narrowing opened */
  uLine: IUniform<Vector4>
  /** sideways offset of the axis at the carina */
  uOff: IUniform<number>
}
/** Level of the narrowing that the balloon opens. */
export const STENOSIS = -66
export const createTree = (stenosis = false): TreeUniforms => ({
  uTube: { value: new Vector4(0, 60, 0, 0) },
  uLine: { value: new Vector4(0, 0, 0, stenosis ? 1 : 0) },
  uOff: { value: 0 },
})

export function setTree(uniforms: TreeUniforms, { barrel, depth, yaw, opened }: WorkPose) {
  const [x, y] = tipOf(depth, yaw)
  uniforms.uTube.value.set(x, y, yaw * RAD, barrel > 0.5 ? BARREL_RADIUS + 0.3 : 0)
  // A bronchus follows the barrel only as far as the barrel has gone into it.
  const into = entered(depth)
  uniforms.uOff.value = offsetOf(depth, yaw)
  uniforms.uLine.value.set(
    yaw > 4 ? (yaw + 4 - BRANCH.left) * RAD * into : 0,
    yaw < -2 ? (yaw - 3 - BRANCH.right) * RAD * into : 0,
    opened,
    uniforms.uLine.value.w,
  )
}

const LEAN = /* glsl */ `
uniform vec4 uTube;
uniform vec4 uLine;
uniform float uOff;
varying vec3 vRest;
vec2 swing(vec2 p, float a) {
  float s = sin(a), k = cos(a);
  p -= vec2(0.0, ${HILUM.toFixed(1)});
  return vec2(0.0, ${HILUM.toFixed(1)}) + vec2(p.x * k - p.y * s, p.x * s + p.y * k);
}
vec3 leaned(vec3 p) {
  vec3 q = p;
  float ring = exp(-pow((p.y - (${STENOSIS.toFixed(1)})) / 6.5, 2.0)) * uLine.w;
  q.xz *= 1.0 - ring * mix(0.62, 0.14, uLine.z);
  float up = smoothstep(${(HILUM - 6).toFixed(1)}, ${(HILUM + 14).toFixed(1)}, p.y);
  float below = 1.0 - smoothstep(-112.0, -100.0, p.y);
  float toLeft = smoothstep(-1.0, 7.0, p.x) * below;
  float toRight = (1.0 - smoothstep(-7.0, 1.0, p.x)) * below;
  q.xy = swing(q.xy, uLine.x * toLeft + uLine.y * toRight);
  // The left bronchus runs backward; it comes forward onto the barrel as the head is turned.
  float past = clamp(-101.0 - p.y, 0.0, 46.0);
  q.z += past * (0.40 * toLeft * clamp(uOff / 7.0, 0.0, 1.0) + 0.19 * toRight * clamp(-uOff / 5.0, 0.0, 1.0));
  q.x += (uOff - tan(uTube.z) * (p.y - ${HILUM.toFixed(1)})) * up;
  if (uTube.w < 0.1) return q;
  vec2 d = vec2(sin(uTube.z), -cos(uTube.z));
  vec2 n = vec2(cos(uTube.z), sin(uTube.z));
  vec2 o = q.xy - uTube.xy;
  float s = -dot(o, d);
  float r = uTube.w * smoothstep(-7.0, 3.0, s);
  float h = dot(o, n);
  float rad = max(length(vec2(h, q.z)), 0.05);
  // Layers are packed just outside the barrel, so they keep their order.
  float grow = max(0.0, r * (1.0 - rad / (r * 1.25)));
  return q + vec3(n * h, q.z) * (grow / rad);
}
`

/** Lets a material of the tracheobronchial tree follow the barrel. */
export function leaning<T extends Material>(material: T, uniforms: TreeUniforms, scale: number): T {
  const s = scale.toFixed(1)
  material.onBeforeCompile = (shader: WebGLProgramParametersWithUniforms) => {
    Object.assign(shader.uniforms, uniforms)
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>\n${LEAN}`)
      .replace(
        '#include <begin_vertex>',
        `vRest = position * ${s};\nvec3 transformed = leaned(vRest) / ${s};`,
      )
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vRest;')
      .replace('#include <normal_fragment_maps>', RELIT)
  }
  material.customProgramCacheKey = () => `rigid-tree-${scale}`
  return material
}

const basis = new Matrix4()
const spin = new Matrix4()
/** Local +y runs back along the barrel and local +z to the front of the patient. */
export function placeWork(group: Group, { depth, yaw, roll }: WorkPose) {
  const [x, y] = tipOf(depth, yaw)
  const [dx, dy] = axisOf(yaw)
  // Columns: patient's left, back along the barrel, front.
  // prettier-ignore
  basis.set(
    -dy, -dx, 0, x,
    dx, -dy, 0, y,
    0, 0, 1, 0,
    0, 0, 0, 1,
  )
  group.matrix.multiplyMatrices(basis, spin.makeRotationY(-roll * RAD))
  group.matrixWorldNeedsUpdate = true
}
