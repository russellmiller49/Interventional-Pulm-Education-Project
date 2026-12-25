import {
  Color,
  type IUniform,
  type Material,
  Vector3,
  Vector4,
  type WebGLProgramParametersWithUniforms,
} from 'three'

import { type Narrowing, NARROW_GLSL } from './site'

export interface AirwayUniforms {
  uCenter: IUniform<Vector3>
  uAxis: IUniform<Vector3>
  uSide: IUniform<Vector3>
  uNarrow: IUniform<Vector4>
  /** Section: 1 hides the front half. Then scar, red mucosa and radial cuts at the lesion. */
  uState: IUniform<Vector4>
  /** Blood on the wall, its reach toward the lung in mm, then frost and coagulation. */
  uBlood: IUniform<Vector4>
}

export const createUniforms = (cut: boolean): AirwayUniforms => ({
  uCenter: { value: new Vector3() },
  uAxis: { value: new Vector3(0, -1, 0) },
  uSide: { value: new Vector3(1, 0, 0) },
  uNarrow: { value: new Vector4(9, 14, 0, 0) },
  uState: { value: new Vector4(cut ? 1 : 0, 0, 0, 0) },
  uBlood: { value: new Vector4(0, 30, 0, 0) },
})

export function setNarrowing(uniforms: AirwayUniforms, n: Narrowing) {
  uniforms.uCenter.value.set(...n.center)
  uniforms.uAxis.value.set(...n.axis)
  uniforms.uSide.value.set(...n.side)
  uniforms.uNarrow.value.set(n.radius, n.half, n.squeeze, n.ring)
}

export const NOISE = /* glsl */ `
float hash31(vec3 p) { p = fract(p * vec3(0.1031, 0.1030, 0.0973)); p += dot(p, p.yxz + 33.33); return fract((p.x + p.y) * p.z); }
const mat3 TURN = mat3(0.36, 0.48, -0.80, -0.80, 0.60, 0.0, 0.48, 0.64, 0.60);
float vnoise(vec3 q) {
  vec3 p = TURN * q;
  vec3 i = floor(p), f = fract(p);
  f = f * f * f * (f * (f * 6.0 - 15.0) + 10.0);
  return mix(mix(mix(hash31(i), hash31(i + vec3(1,0,0)), f.x), mix(hash31(i + vec3(0,1,0)), hash31(i + vec3(1,1,0)), f.x), f.y),
             mix(mix(hash31(i + vec3(0,0,1)), hash31(i + vec3(1,0,1)), f.x), mix(hash31(i + vec3(0,1,1)), hash31(i + vec3(1,1,1)), f.x), f.y), f.z);
}
float fbm(vec3 p) { return 0.55 * vnoise(p) + 0.28 * vnoise(p * 2.1 + 7.0) + 0.17 * vnoise(p * 4.3 + 3.0); }
float ridge(vec3 p) { return 1.0 - abs(2.0 * vnoise(p) - 1.0); }
`

export type TissueKind = 'mucosa' | 'section' | 'tumor' | 'plain'

/** Lets a material follow the narrowed airway and carry blood, scar, burn and frost. */
export function dressTissue<T extends Material>(
  material: T,
  uniforms: AirwayUniforms,
  { scale, kind, inside = false }: { scale: number; kind: TissueKind; inside?: boolean },
): T {
  const mm = scale.toFixed(1)
  material.onBeforeCompile = (shader: WebGLProgramParametersWithUniforms) => {
    Object.assign(shader.uniforms, uniforms, { uRaw: { value: new Color('#8d1c15') } })
    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>\n${NARROW_GLSL}varying vec3 vRest;\n${kind === 'tumor' ? 'attribute vec4 look;\nvarying vec4 vLook;' : ''}`,
      )
      .replace(
        '#include <begin_vertex>',
        `vRest = position * ${mm};
         ${kind === 'tumor' ? 'vLook = look;' : ''}
         vec3 transformed = narrowAirway(vRest) / ${mm};`,
      )
    const colour: Record<TissueKind, string> = {
      plain: '',
      section: `
        float away = length(vRest.xy - uCenter.xy);
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.86, 0.76, 0.68), uState.y * 0.6 * (1.0 - smoothstep(uNarrow.x + 1.5, uNarrow.x + 5.0, length((vRest - uCenter) - uAxis * dot(vRest - uCenter, uAxis)))) * (1.0 - smoothstep(0.4, 1.0, abs(dot(vRest - uCenter, uAxis)) / uNarrow.y)));`,
      mucosa: `
        vec3 rel = vRest - uCenter;
        float along = dot(rel, uAxis);
        float near = 1.0 - smoothstep(0.35, 1.25, abs(along) / uNarrow.y);
        ${inside ? 'diffuseColor.rgb *= vec3(1.0, 0.80, 0.76);' : ''}
        // Scar is pale and smooth, with a few new vessels.
        float scar = uState.y * near;
        diffuseColor.rgb = mix(diffuseColor.rgb, ${inside ? 'vec3(0.90, 0.78, 0.70)' : 'vec3(0.78, 0.62, 0.55)'} * (0.9 + 0.2 * fbm(vRest * 0.7)), scar * 0.85);
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.66, 0.16, 0.14), uState.z * near * (0.35 + 0.5 * smoothstep(0.55, 0.85, fbm(vRest * 0.6))));
        // Cuts open as dark red wedges with a pale rim; none is made in the back wall.
        vec3 across = rel - uAxis * along;
        vec3 lateral = normalize(cross(uAxis, vec3(0.0, 0.0, 1.0)));
        float clockAngle = atan(dot(across, lateral), across.z);
        float slit = min(abs(clockAngle) + 3.0 * (1.0 - step(0.01, uState.w)),
          min(abs(clockAngle + 1.5707963) + 3.0 * (1.0 - step(1.01, uState.w)), abs(clockAngle - 1.5707963) + 3.0 * (1.0 - step(2.01, uState.w))));
        float nearCut = 1.0 - smoothstep(0.35, 0.62, abs(along) / uNarrow.y);
        float width = 0.13 * (1.0 - smoothstep(0.0, 0.6, abs(along) / uNarrow.y));
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.93, 0.86, 0.72), nearCut * (1.0 - smoothstep(width * 1.6, width * 2.4 + 0.03, slit)));
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.36, 0.03, 0.03), nearCut * (1.0 - smoothstep(width * 0.8, width * 1.3 + 0.01, slit)));
        float patchy = near * smoothstep(0.32, 0.5, fbm(vRest * 0.5 + 4.0));
        diffuseColor.rgb = mix(diffuseColor.rgb, mix(vec3(0.93, 0.89, 0.80), vec3(0.72, 0.60, 0.44), fbm(vRest * 1.4)), uBlood.w * patchy);
        diffuseColor.rgb = mix(diffuseColor.rgb, mix(vec3(0.80, 0.90, 0.97), vec3(1.0), fbm(vRest * 2.2)), uBlood.z * smoothstep(0.1, 0.45, near + 0.4 * fbm(vRest * 0.6)) * 0.95);
        // Blood runs from the lesion toward the lung and pools at the back.
        float down = smoothstep(-6.0, 3.0, along) * (1.0 - smoothstep(uBlood.y * 0.6, uBlood.y, along));
        float low = smoothstep(3.0, -7.0, vRest.z);
        float streak = smoothstep(0.62 - 0.45 * uBlood.x * (0.4 + low), 0.72, fbm(vec3(vRest.x * 0.55, vRest.y * 0.16, vRest.z * 0.55)) + 0.25 * low);
        float wet = clamp(uBlood.x * 1.6, 0.0, 1.0) * down * streak;
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.34, 0.012, 0.010), wet * 0.92);`,
      tumor: `
        float bump = fbm(vRest * 0.42);
        float grain = fbm(vRest * 1.6);
        vec3 fleshy = mix(vec3(0.74, 0.36, 0.30), vec3(0.88, 0.62, 0.52), smoothstep(0.3, 0.72, bump));
        fleshy = mix(fleshy, vec3(0.90, 0.80, 0.62), smoothstep(0.62, 0.78, fbm(vRest * 0.3 + 11.0)) * 0.75);
        float vessels = smoothstep(0.86, 0.97, ridge(vRest * 0.55 + 0.6 * vnoise(vRest * 0.9))) + 0.6 * smoothstep(0.88, 0.98, ridge(vRest * 1.25 + 5.0));
        fleshy = mix(fleshy, vec3(0.50, 0.05, 0.06), clamp(vessels, 0.0, 1.0) * 0.8);
        ${inside ? 'fleshy *= vec3(0.98, 0.84, 0.8);' : ''}
        fleshy *= diffuse;
        // Cut face: fleshy tumor in pale bands, soft necrosis, a red vascular margin.
        float swirl = fbm(vRest * 0.24 + 1.3 * vec3(fbm(vRest * 0.12), fbm(vRest * 0.12 + 9.0), 0.0));
        float strands = 0.5 + 0.5 * sin(34.0 * swirl + 5.0 * bump);
        vec3 cutface = mix(vec3(0.60, 0.27, 0.23), vec3(0.80, 0.50, 0.41), smoothstep(0.32, 0.68, swirl));
        cutface = mix(cutface, vec3(0.90, 0.71, 0.60), 0.45 * strands * smoothstep(0.35, 0.6, bump));
        cutface = mix(cutface, vec3(0.80, 0.66, 0.38), smoothstep(0.60, 0.72, fbm(vRest * 0.17 + 3.0)) * smoothstep(0.15, 0.45, vLook.x) * 0.85);
        cutface = mix(cutface, vec3(0.45, 0.06, 0.06), smoothstep(0.70, 0.80, fbm(vRest * 1.15 + 21.0)) * 0.7);
        cutface *= (0.90 + 0.16 * grain) * mix(vec3(1.0), diffuse, 0.6);
        cutface = mix(vec3(0.50, 0.11, 0.10), cutface, smoothstep(0.0, 0.12, vLook.x));
        vec3 raw = mix(vec3(0.46, 0.035, 0.03), vec3(0.68, 0.17, 0.13), grain);
        vec3 c = mix(fleshy, cutface, vLook.w);
        c = mix(c, raw, vLook.x * (1.0 - vLook.w));
        vec3 cooked = mix(vec3(0.90, 0.84, 0.72), vec3(0.62, 0.50, 0.36), grain);
        cooked = mix(cooked, vec3(0.06, 0.045, 0.04), smoothstep(0.62, 1.0, vLook.y + 0.35 * (bump - 0.5)));
        c = mix(c, cooked, smoothstep(0.12, 0.55, vLook.y));
        vec3 slough = mix(vec3(0.84, 0.81, 0.70), vec3(0.58, 0.55, 0.45), smoothstep(0.3, 0.75, fbm(vRest * 0.9)));
        c = mix(c, slough, uBlood.w * (0.94 - 0.6 * vLook.w));
        vec3 frost = mix(vec3(0.78, 0.89, 0.97), vec3(1.0), smoothstep(0.35, 0.7, fbm(vRest * 2.4)));
        c = mix(c, frost, vLook.z * 0.93);
        diffuseColor.rgb = c;`,
    }
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>\n${NOISE}uniform vec3 uCenter;\nuniform vec3 uAxis;\nuniform vec4 uNarrow;\nuniform vec4 uState;\nuniform vec4 uBlood;\nvarying vec3 vRest;\n${kind === 'tumor' ? 'varying vec4 vLook;' : ''}`,
      )
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
         ${kind === 'section' || kind === 'tumor' ? '' : 'if (uState.x > 0.5 && vRest.z > 0.0) discard;'}
         ${colour[kind]}`,
      )
    if (!inside && kind !== 'section')
      shader.fragmentShader = shader.fragmentShader.replace(
        '#include <emissivemap_fragment>',
        '#include <emissivemap_fragment>\n totalEmissiveRadiance += diffuseColor.rgb * 0.14;',
      )
    if (kind === 'tumor')
      shader.fragmentShader = shader.fragmentShader
        .replace(
          '#include <roughnessmap_fragment>',
          `#include <roughnessmap_fragment>
           roughnessFactor = mix(roughnessFactor, 0.85, max(vLook.z, smoothstep(0.3, 0.7, vLook.y)));`,
        )
        .replace(
          '#include <normal_fragment_maps>',
          `#include <normal_fragment_maps>
           if (vLook.w < 0.5) {
             float e = 0.35;
             float h0 = fbm(vRest * 1.1);
             vec3 g = vec3(fbm(vRest * 1.1 + vec3(e, 0, 0)), fbm(vRest * 1.1 + vec3(0, e, 0)), fbm(vRest * 1.1 + vec3(0, 0, e))) - h0;
             normal = normalize(normal - (viewMatrix * vec4(g * mix(1.9, 0.9, vLook.x), 0.0)).xyz);
           }`,
        )
  }
  material.customProgramCacheKey = () => `central-airway-${kind}-${mm}-${inside}`
  return material
}
