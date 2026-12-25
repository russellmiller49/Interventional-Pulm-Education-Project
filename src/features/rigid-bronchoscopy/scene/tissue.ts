import {
  type IUniform,
  type Material,
  Vector2,
  Vector4,
  type WebGLProgramParametersWithUniforms,
} from 'three'

import {
  BARREL_RADIUS,
  barrelAxis,
  EPIGLOTTIS_ROOT,
  GAPE,
  JAW_JOINT,
  JAW_SLIDE,
  NECK_JOINT,
  NECK_TURN,
  RAD,
  SKULL_JOINT,
  SKULL_TURN,
  type YZ,
} from './space'
import type { RigidPose } from './pose'

/**
 * One vertex shader moves the whole model. It closes the jaw and brings the head back to the pillow
 * by the joint weights, lifts the epiglottis, and presses soft tissue aside around the barrel.
 */
export interface TissueUniforms {
  /** jaw closed 0-1, skull and neck angles, side kept by the cut (0 = whole) */
  uBend: IUniform<Vector4>
  /** tip y, tip z, angle, radius */
  uBarrel: IUniform<Vector4>
  /** epiglottis: lift angle, side of the barrel it lies on; closure of the larynx */
  uFlap: IUniform<Vector4>
  uGlow: IUniform<Vector2>
}

export function createTissue(cut: boolean): TissueUniforms {
  return {
    uBend: { value: new Vector4(0, 0, 0, cut ? 1 : 0) },
    uBarrel: { value: new Vector4(300, 0, 0, 0) },
    uFlap: { value: new Vector4(0, 1, 0, 0) },
    uGlow: { value: new Vector2(0, 0) },
  }
}

export function setTissue(uniforms: TissueUniforms, pose: RigidPose) {
  const { tip } = barrelAxis(pose.depth, pose.angle, pose.rise)
  uniforms.uBend.value.set(
    1 - pose.jaw,
    SKULL_TURN * (1 - pose.head),
    NECK_TURN * (1 - pose.head),
    uniforms.uBend.value.w,
  )
  uniforms.uBarrel.value.set(
    tip[0],
    tip[1],
    pose.angle * RAD,
    pose.barrel > 0.5 ? BARREL_RADIUS + 0.25 : 0,
  )
  // Down it falls on the back wall, up it lies against the root of the tongue.
  const lift = pose.epiglottis * (pose.epiglottis > 0 ? 52 : 32)
  uniforms.uFlap.value.set(lift * RAD, pose.over > 0.5 ? -1 : 1, pose.spasm, 0)
}

/** Where stretching has turned a surface away from its stored normal, light it by its real slope. */
export const RELIT = /* glsl */ `#include <normal_fragment_maps>
vec3 slope = normalize(cross(dFdx(vViewPosition), dFdy(vViewPosition)));
normal = normalize(mix(slope, normal, smoothstep(-0.1, 0.3, dot(normal, normalize(vViewPosition)))));
`

const yz = (p: YZ) => `vec2(${p[0].toFixed(4)}, ${p[1].toFixed(4)})`

const MOVE = /* glsl */ `
attribute vec4 aJoint;
attribute float aSide;
uniform vec4 uBend;
uniform vec4 uBarrel;
uniform vec4 uFlap;
varying vec3 vRest;
varying float vPress;
vec2 turnBy(vec2 p, vec2 c, float a) {
  float s = sin(a), k = cos(a);
  p -= c;
  return c + vec2(p.x * k - p.y * s, p.x * s + p.y * k);
}
// Vocal and vestibular folds swing to the midline.
float closing(vec3 p) {
  float cords = exp(-pow((p.y - 20.0) / 4.0, 2.0));
  float folds = 0.8 * exp(-pow((p.y - 29.0) / 5.0, 2.0));
  float shut = uFlap.z * min(cords + folds, 1.0) * smoothstep(-16.0, -11.0, p.z);
  return p.x * (1.0 - shut * (1.0 - smoothstep(2.0, 11.0, abs(p.x))));
}
vec3 bend(vec3 p, vec3 w) {
  float shut = uBend.x * w.x;
  vec2 q = turnBy(p.yz, ${yz(JAW_JOINT)}, ${(-GAPE).toFixed(5)} * shut) - ${yz(JAW_SLIDE)} * shut;
  q = turnBy(q, ${yz(SKULL_JOINT)}, uBend.y * w.y);
  q = turnBy(q, ${yz(NECK_JOINT)}, uBend.z * w.z);
  return vec3(p.x, q);
}
vec3 press(vec3 p, float depth, float side) {
  vec2 d = vec2(-cos(uBarrel.z), -sin(uBarrel.z));
  vec2 n = vec2(-sin(uBarrel.z), cos(uBarrel.z));
  vec2 o = p.yz - uBarrel.xy;
  float s = -dot(o, d);
  float r = uBarrel.w * smoothstep(-6.0, 2.0, s);
  vPress = 0.0;
  if (r < 0.05) return p;
  depth = max(depth, 0.0);
  float h = dot(o, n);
  float sgn = side < 0.0 ? -1.0 : 1.0;
  // The tongue is lifted as a whole; the palate and back wall dent where they are touched.
  float lim = r * (side < 0.0 ? sqrt(max(1.0 - p.x * p.x / (r * r * 2.4), 0.0)) : 1.0 - smoothstep(15.0, 27.0, abs(p.x)));
  float near = h * sgn - depth;
  // With the barrel steep, only what it touches gives way.
  float reach = mix(38.0, 13.0, smoothstep(0.55, 1.05, uBarrel.z));
  // Layers are packed between the barrel and a slightly wider line, so they keep their order.
  float over = near < lim * 1.2 ? lim + max(near + reach, 0.0) / (lim * 1.2 + reach) * lim * 0.2 - near : 0.0;
  over *= (1.0 - smoothstep(reach, reach * 1.5, over)) * smoothstep(0.0, 0.8, lim);
  float soft = 1.0 - clamp(depth / 56.0, 0.0, 1.0);
  float flatMove = sgn * over * soft * soft;
  float rad = max(length(vec2(p.x, h)), 0.02);
  float tight = max(0.0, r * (1.0 - max(rad - depth, 0.0) / (r * 1.25)));
  float soft2 = 1.0 - clamp(depth / 13.0, 0.0, 1.0);
  float grow = tight * soft2 * soft2;
  float oneWay = min(abs(side) * 1.6, 1.0);
  vPress = mix(tight, over * 0.4, oneWay) * exp(-depth / 3.0);
  float dx = p.x * grow / rad * (1.0 - oneWay);
  float dh = mix(h * grow / rad, flatMove, oneWay);
  return vec3(p.x + dx, p.yz + n * dh);
}
`

export type TissueKind = 'section' | 'lining' | 'flap' | 'hard' | 'skin'

export function yielding<T extends Material>(
  material: T,
  uniforms: TissueUniforms,
  { scale, kind }: { scale: number; kind: TissueKind },
): T {
  const s = scale.toFixed(1)
  material.onBeforeCompile = (shader: WebGLProgramParametersWithUniforms) => {
    Object.assign(shader.uniforms, uniforms)
    const flap =
      kind === 'flap'
        ? `float hang = smoothstep(38.0, 48.0, vRest.y);
           p.yz = turnBy(p.yz, ${yz(EPIGLOTTIS_ROOT)}, uFlap.x * hang);`
        : ''
    const side = kind === 'flap' ? 'uFlap.y * smoothstep(44.0, 52.0, vRest.y)' : 'aSide'
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>\n${MOVE}`)
      .replace(
        '#include <beginnormal_vertex>',
        `#include <beginnormal_vertex>
         float lean = ${(-GAPE).toFixed(5)} * uBend.x * aJoint.x + uBend.y * aJoint.y + uBend.z * aJoint.z;
         ${kind === 'flap' ? `lean += uFlap.x * smoothstep(38.0, 48.0, position.y * ${s});` : ''}
         objectNormal.yz = turnBy(objectNormal.yz, vec2(0.0), lean);`,
      )
      .replace(
        '#include <begin_vertex>',
        `vRest = position * ${s};
         vec3 p = vRest;
         ${flap}
         ${kind === 'lining' ? 'p.x = closing(p);' : ''}
         p = bend(p, aJoint.xyz);
         ${kind === 'hard' || kind === 'skin' ? 'vPress = 0.0;' : `p = press(p, aJoint.w, ${side});`}
         vec3 transformed = p / ${s};`,
      )
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>\nuniform vec4 uBend;\nvarying vec3 vRest;\nvarying float vPress;`,
      )
      .replace(
        '#include <normal_fragment_maps>',
        kind === 'lining' || kind === 'flap' ? RELIT : '#include <normal_fragment_maps>',
      )
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
         ${kind === 'section' || kind === 'flap' ? '' : `if (uBend.w > 0.5 && (vRest.x < 0.0 || vRest.y < ${kind === 'skin' ? '64.0' : '-119.0'})) discard;`}
         ${kind === 'lining' ? 'if (uBend.w > 0.5) diffuseColor.rgb *= 0.12 + 0.88 * smoothstep(-117.0, -101.0, vRest.y);' : ''}
         ${kind === 'lining' ? 'diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.86, 0.60, 0.56), clamp(vPress * 0.09, 0.0, 0.3));' : ''}`,
      )
  }
  material.customProgramCacheKey = () => `rigid-tissue-${kind}-${scale}`
  return material
}
