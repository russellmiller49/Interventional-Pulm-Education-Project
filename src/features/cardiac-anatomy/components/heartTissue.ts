import * as THREE from 'three'

/**
 * How the heart is drawn see-through without turning into overlapping glass.
 *
 * Each outer structure is drawn in three passes: its far inside wall, solid; then its near surface
 * into the depth buffer only; then the near surface in color, blended. Only the nearest surface is
 * ever blended. Between the far walls and the near surface comes everything a device draws (render
 * orders 2 to 19), with the depth buffer cleared first: a pump that passes behind another chamber is
 * still seen, through that chamber's near wall.
 */
export const HEART_RENDER_ORDER = {
  inside: 0,
  clear: 1,
  leaflet: 2,
  depth: 20,
  surface: 21,
} as const

/** Forgets the depth of the far walls. */
export function createDepthClear() {
  const mesh = new THREE.Mesh(
    new THREE.PlaneGeometry(1e-4, 1e-4),
    new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false, depthTest: false }),
  )
  mesh.name = 'HeartDepthClear'
  mesh.frustumCulled = false
  mesh.renderOrder = HEART_RENDER_ORDER.clear
  mesh.onBeforeRender = (renderer) => renderer.clearDepth()
  return mesh
}

export type HeartTransparency = 'catheter' | 'device' | 'lvad'

/** [opacity facing the viewer, opacity at grazing angles, falloff]. */
const RIM: Record<HeartTransparency, readonly [number, number, number]> = {
  catheter: [0.62, 0.96, 1.5],
  device: [0.3, 0.94, 1.4],
  lvad: [0.55, 0.96, 1.5],
}

interface SurfaceUniforms {
  uRim: { value: THREE.Vector3 }
  uLight: { value: THREE.Color }
  uLit: { value: number }
  uDim: { value: number }
}

export function createSurfaceMaterial(source: THREE.Material, transparency: HeartTransparency) {
  const material = source.clone() as THREE.MeshStandardMaterial
  const uniforms: SurfaceUniforms = {
    uRim: { value: new THREE.Vector3(...RIM[transparency]) },
    uLight: { value: new THREE.Color('#ffd166') },
    uLit: { value: 0 },
    uDim: { value: 0 },
  }
  material.userData = { ...material.userData, heart: uniforms }
  material.transparent = true
  material.depthWrite = false
  material.side = THREE.FrontSide
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms)
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        '#include <common>\nuniform vec3 uRim;\nuniform vec3 uLight;\nuniform float uLit;\nuniform float uDim;',
      )
      .replace(
        '#include <opaque_fragment>',
        `float heartFacing = clamp( abs( dot( normalize( vViewPosition ), normal ) ), 0.0, 1.0 );
        float heartRim = pow( 1.0 - heartFacing, uRim.z );
        diffuseColor.a = mix( uRim.x, uRim.y, heartRim ) * mix( 1.0, 0.62, uDim );
        outgoingLight = mix( outgoingLight, vec3( dot( outgoingLight, vec3( 0.3, 0.5, 0.2 ) ) ), 0.45 * uDim );
        outgoingLight = mix( outgoingLight, uLight * ( 0.35 + 0.65 * heartFacing + 0.5 * heartRim ), 0.55 * uLit );
        #include <opaque_fragment>`,
      )
  }
  material.customProgramCacheKey = () => 'heart-surface-v1'
  return material
}

/** The far wall of a chamber or vessel, seen from inside it. */
export function createInsideMaterial(source: THREE.Material) {
  const material = source.clone() as THREE.MeshStandardMaterial
  material.side = THREE.BackSide
  material.transparent = false
  material.depthWrite = true
  material.color.multiplyScalar(0.5)
  material.envMapIntensity = 0.35
  return material
}

export function createDepthMaterial(surface: THREE.MeshStandardMaterial) {
  // The surface's own program, so both passes compute the same depth.
  const material = surface.clone()
  material.onBeforeCompile = surface.onBeforeCompile
  material.customProgramCacheKey = surface.customProgramCacheKey
  material.colorWrite = false
  material.depthWrite = true
  return material
}

/** `lit`: the structure pointed at. `dimmed`: another structure is. */
export function setHeartEmphasis(
  material: THREE.MeshStandardMaterial,
  emphasis: 'lit' | 'dimmed' | 'none',
  light: THREE.Color,
) {
  const uniforms = material.userData.heart as SurfaceUniforms | undefined
  if (!uniforms) {
    // The aortic leaflets are solid and keep their own material.
    material.emissive.copy(light)
    material.emissiveIntensity = emphasis === 'lit' ? 0.6 : 0
    return
  }
  uniforms.uLight.value.copy(light)
  uniforms.uLit.value = emphasis === 'lit' ? 1 : 0
  uniforms.uDim.value = emphasis === 'dimmed' ? 1 : 0
}
