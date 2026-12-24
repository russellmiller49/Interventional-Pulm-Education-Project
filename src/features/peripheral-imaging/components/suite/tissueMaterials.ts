import type { MeshStandardMaterial } from 'three'
import { MeshBasicMaterial, type Material, type Matrix4 } from 'three'

/**
 * Materials for the suite's glass surfaces: clear where a surface faces the viewer and fuller
 * toward its outline, so a rib or a lung keeps its shape without hiding what lies behind it.
 */
export interface Glass {
  /** Opacity where the surface faces the viewer, and at its outline. */
  readonly facing: number
  readonly edge: number
  /** How tightly the opacity gathers at the outline. */
  readonly power?: number
}

const VIEW_ALPHA = (facing: string, edge: string, power: string) =>
  `mix(${facing}, ${edge}, pow(1.0 - abs(dot(normalize(normal), normalize(vViewPosition))), ${power}))`

export function glassMaterial(source: MeshStandardMaterial, glass: Glass): MeshStandardMaterial {
  const material = source.clone()
  material.transparent = true
  material.depthWrite = false
  const uniforms = {
    glassFacing: { value: glass.facing },
    glassEdge: { value: glass.edge },
    glassPower: { value: glass.power ?? 1.6 },
  }
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms)
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        '#include <common>\nuniform float glassFacing;\nuniform float glassEdge;\nuniform float glassPower;',
      )
      .replace(
        '#include <opaque_fragment>',
        `diffuseColor.a = opacity * ${VIEW_ALPHA('glassFacing', 'glassEdge', 'glassPower')};\n#include <opaque_fragment>`,
      )
  }
  material.customProgramCacheKey = () => 'suite-glass'
  return material
}

/**
 * Skin that is solid over the head, neck and arms and clears over the chest, where the CT anatomy
 * is. `part` carries the mesh's own vertices into the patient frame (metres).
 */
export function chestWindowMaterial(
  source: MeshStandardMaterial,
  part: Matrix4,
  glass: Glass,
): MeshStandardMaterial {
  const material = source.clone()
  material.transparent = true
  // Whatever is drawn first at a pixel is nearest: the depth pass below has already settled it.
  material.depthWrite = false
  const uniforms = {
    patientPart: { value: part.clone() },
    glassFacing: { value: glass.facing },
    glassEdge: { value: glass.edge },
    glassPower: { value: glass.power ?? 2 },
  }
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms)
    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        '#include <common>\nuniform mat4 patientPart;\nvarying vec3 vPatient;',
      )
      .replace(
        '#include <project_vertex>',
        '#include <project_vertex>\nvPatient = (patientPart * vec4(transformed, 1.0)).xyz;',
      )
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        '#include <common>\nuniform float glassFacing;\nuniform float glassEdge;\nuniform float glassPower;\nvarying vec3 vPatient;',
      )
      .replace(
        '#include <opaque_fragment>',
        `float window = (1.0 - smoothstep(0.15, 0.225, vPatient.z)) * (1.0 - smoothstep(0.178, 0.206, abs(vPatient.x)));
        diffuseColor.a = opacity * mix(1.0, ${VIEW_ALPHA('glassFacing', 'glassEdge', 'glassPower')}, window);
        #include <opaque_fragment>`,
      )
  }
  material.customProgramCacheKey = () => 'suite-chest-window'
  return material
}

/** Writes depth only, so a glass surface shows its nearest face and not the folds behind it. */
export function depthOnlyMaterial(source: Material): MeshBasicMaterial {
  return new MeshBasicMaterial({ colorWrite: false, transparent: true, side: source.side })
}
