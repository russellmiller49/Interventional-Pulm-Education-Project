import {
  Color,
  type IUniform,
  type Material,
  type WebGLProgramParametersWithUniforms,
  Vector4,
} from 'three'

import { opening, type Pose } from './pose'
import { ARC_RADIUS, arcStart } from './space'

/**
 * Tissue that opens around an instrument. In the vertex shader every point is pushed straight away
 * from the tube path, by less the further out it lies, so skin, isthmus, rings and wall all bow
 * apart around the same channel and nothing is cut through. The fragment shader clears the channel.
 */
export interface TissueUniforms {
  /** tip, taper, radius, radius held after the instrument is out */
  uOpen: IUniform<Vector4>
  /** start of the arc (y), arc radius, sideways shift, indentation */
  uArc: IUniform<Vector4>
  /** puncture level, incision 0-1, side kept by the cut (0 = whole), extra fat in front (mm) */
  uSite: IUniform<Vector4>
  /** how far the path lies in front of its proper course */
  uFront: IUniform<number>
}

export function createTissueUniforms(): TissueUniforms {
  return {
    uOpen: { value: new Vector4(-50, 10, 0, 0) },
    uArc: { value: new Vector4(-4, ARC_RADIUS, 0, 0) },
    uSite: { value: new Vector4(-13.3, 0, 0, 0) },
    uFront: { value: 0 },
  }
}

export function setTissue(uniforms: TissueUniforms, pose: Pose) {
  const open = opening(pose)
  uniforms.uOpen.value.set(open.tip, open.taper, open.radius, pose.hold)
  uniforms.uArc.value.set(arcStart(pose.level, pose.front), ARC_RADIUS, pose.shift, pose.tent)
  uniforms.uFront.value = pose.front
  uniforms.uSite.value.x = pose.level
  uniforms.uSite.value.y = pose.incision
}

const SHARED = /* glsl */ `
uniform vec4 uOpen;
uniform vec4 uArc;
uniform vec4 uSite;
uniform float uFront;
// Nearest point of the tube path: distance along it, then the offset from it (x, outward).
vec3 tractAt(vec3 p) {
  vec2 q = vec2(p.y - (uArc.x - uArc.y), p.z - uArc.y - uFront);
  float x = p.x - uArc.z;
  if (q.y > 0.0) return vec3(-q.y, x, q.x - uArc.y);
  if (q.x < 0.0) return vec3(uArc.y * 1.5707963 - q.x, x, -q.y - uArc.y);
  return vec3(uArc.y * atan(-q.y, q.x), x, length(q) - uArc.y);
}
float openAt(float l) {
  float r = uOpen.z * clamp((uOpen.x - l) / uOpen.y, 0.0, 1.0);
  float held = uOpen.w * (1.0 - smoothstep(uArc.y * 0.80, uArc.y * 1.0, l));
  return max(r, held);
}
`

const MOVE = /* glsl */ `
vec3 openTissue(vec3 p) {
  float skin = uSite.w * smoothstep(6.0, 20.0, p.z);
  p.z += skin;
  float near = exp(-(pow(p.y - uSite.x, 2.0) + pow(p.x - uArc.z, 2.0)) / 90.0);
  p.z -= uArc.w * near * smoothstep(-2.0, 7.0, p.z) * exp(-max(p.z - 11.0, 0.0) / 9.0);
  vec3 t = tractAt(p);
  float rho = length(t.yz);
  float r = openAt(t.x) * smoothstep(-4.0, 3.0, p.z);
  if (r < 0.01) return p;
  float grown = sqrt(rho * rho + r * r * exp(-rho * rho / 210.0));
  vec2 e = t.yz * (grown / max(rho, 0.001));
  vec2 q = vec2(p.y - (uArc.x - uArc.y), p.z - uArc.y - uFront);
  if (q.y > 0.0) { p.x = e.x + uArc.z; p.y = uArc.x + e.y; }
  else if (q.x < 0.0) { p.x = e.x + uArc.z; p.z = uFront - e.y; }
  else { vec2 dir = normalize(q); vec2 at = dir * (uArc.y + e.y); p.x = e.x + uArc.z; p.y = at.x + uArc.x - uArc.y; p.z = at.y + uArc.y + uFront; }
  return p;
}
`

export interface TissueOptions {
  /** Millimetres per unit of the geometry (the model is in metres, the section in millimetres). */
  scale: number
  kind?: 'skin' | 'section' | 'mucosa' | 'plain'
}

export function openable<T extends Material>(
  material: T,
  uniforms: TissueUniforms,
  { scale, kind = 'plain' }: TissueOptions,
): T {
  material.onBeforeCompile = (shader: WebGLProgramParametersWithUniforms) => {
    Object.assign(shader.uniforms, uniforms, { uRaw: { value: new Color('#7d1713') } })
    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>\n${SHARED}${MOVE}varying vec3 vRest;\nvarying vec3 vMoved;`,
      )
      .replace(
        '#include <begin_vertex>',
        `vRest = position * ${scale.toFixed(1)};
         vMoved = openTissue(vRest);
         vec3 transformed = vMoved / ${scale.toFixed(1)};`,
      )
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>\n${SHARED}uniform vec3 uRaw;\nvarying vec3 vRest;\nvarying vec3 vMoved;`,
      )
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
         ${kind === 'section' ? '' : 'if (uSite.z > 0.5 && vRest.x < 0.0) discard;'}
         vec3 channel = tractAt(vMoved);
         float rim = length(channel.yz) - openAt(channel.x);
         if (vMoved.z > 1.0 && openAt(channel.x) > 0.05 && rim < -0.06) discard;
         // Freshly opened tissue is raw at the edge of the channel.
         float raw = step(1.0, vMoved.z) * smoothstep(0.05, 0.5, openAt(channel.x)) * smoothstep(1.1, 0.0, rim) * 0.7;
         ${
           kind === 'skin'
             ? `float cut = smoothstep(0.0, 0.25, uSite.y) * smoothstep(0.75, 0.35, abs(vRest.x - uArc.z) / (0.25 + 0.75 * uSite.y))
                  * smoothstep(8.2, 7.4, abs(vRest.y - uSite.x - 7.4) / max(uSite.y, 0.05));
                raw = max(raw, cut);`
             : ''
         }
         ${
           kind === 'section'
             ? `float depth = (21.2 - 0.285 * vRest.y) - vRest.z;
                float wound = step(0.02, uSite.y) * smoothstep(8.4, 7.6, abs(vRest.y - uSite.x - 7.4) / max(uSite.y, 0.05)) * smoothstep(8.5, 6.5, depth);
                raw = max(raw, wound * 0.62);`
             : ''
         }
         ${
           kind === 'mucosa'
             ? `float ringPhase = (vRest.y + 4.0) * 6.2831853 / 6.2;
                float ringHere = smoothstep(-6.0, -2.0, vRest.z) * smoothstep(1.5, -1.5, vRest.y);
                float ringTop = smoothstep(-0.35, 0.75, cos(ringPhase));
                diffuseColor.rgb = mix(diffuseColor.rgb * vec3(0.94, 0.66, 0.62), mix(diffuseColor.rgb, vec3(0.88, 0.58, 0.5), 0.55), ringTop * ringHere + 0.5 * (1.0 - ringHere));`
             : ''
         }
         diffuseColor.rgb = mix(diffuseColor.rgb, uRaw, raw);`,
      )
      .replace(
        '#include <normal_fragment_maps>',
        kind === 'mucosa'
          ? `#include <normal_fragment_maps>
             normal = normalize(normal + (viewMatrix * vec4(0.0, 0.27 * sin(ringPhase) * ringHere, 0.0, 0.0)).xyz);`
          : '#include <normal_fragment_maps>',
      )
  }
  material.customProgramCacheKey = () => `trach-tissue-${kind}-${scale}`
  return material
}
