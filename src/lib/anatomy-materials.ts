import { Color, FrontSide, DoubleSide, type Mesh, type MeshStandardMaterial } from 'three'

/** [opacity facing the viewer, opacity at grazing angles, falloff power], authored in the GLB. */
type RimOpacity = readonly [number, number, number]

interface TissueUniforms {
  uRim: { value: [number, number, number] }
  uSolid: { value: number }
  uCutColor: { value: Color }
}

function readRimOpacity(material: MeshStandardMaterial): RimOpacity | null {
  const rim = material.userData.rimOpacity as unknown
  return Array.isArray(rim) && rim.length === 3 && rim.every((value) => Number.isFinite(value))
    ? (rim as unknown as RimOpacity)
    : null
}

/** Structure colour for menus and highlights. Shaded GLBs keep their colour in the vertices. */
export function getAuthoredSwatch(mesh: Mesh): string | null {
  const swatch = mesh.userData.swatch as unknown
  return typeof swatch === 'string' && /^#[0-9a-f]{6}$/i.test(swatch) ? swatch : null
}

/**
 * Adds the two things glTF cannot express to an authored tissue material: a translucent surface
 * that thickens toward its silhouette (pleura, airway around a stent), and a flat cut face, drawn
 * on the back faces that a clipping plane exposes, so a sectioned organ reads as solid.
 */
export function prepareTissueMaterial(material: MeshStandardMaterial, swatch: string) {
  const rim = readRimOpacity(material)
  const uniforms: TissueUniforms = {
    uRim: { value: rim ? [rim[0], rim[1], rim[2]] : [1, 1, 1] },
    uSolid: { value: rim ? 0 : 1 },
    uCutColor: { value: new Color(swatch).multiplyScalar(0.62) },
  }
  material.userData = { ...material.userData, tissueUniforms: uniforms, translucent: Boolean(rim) }
  material.transparent = Boolean(rim)
  material.opacity = 1
  material.depthWrite = !rim
  material.clipShadows = true
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms)
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        '#include <common>\nuniform vec3 uRim;\nuniform float uSolid;\nuniform vec3 uCutColor;',
      )
      .replace(
        '#include <opaque_fragment>',
        `float rimFacing = abs( dot( normalize( vViewPosition ), normal ) );
        float rimAlpha = mix( uRim.x, uRim.y, pow( 1.0 - clamp( rimFacing, 0.0, 1.0 ), uRim.z ) );
        diffuseColor.a = mix( rimAlpha, 1.0, uSolid );
        if ( ! gl_FrontFacing ) outgoingLight = uCutColor + totalEmissiveRadiance;
        #include <opaque_fragment>`,
      )
  }
  material.customProgramCacheKey = () => 'anatomy-tissue-v1'
}

/** 0 keeps the authored translucency, 1 draws the solid tissue surface. */
export function setTissueSolidity(material: MeshStandardMaterial, solidity: number) {
  const uniforms = material.userData.tissueUniforms as TissueUniforms | undefined
  if (!uniforms || !material.userData.translucent) {
    return
  }
  const solid = Math.min(Math.max(solidity, 0), 1)
  const opaque = solid > 0.995
  uniforms.uSolid.value = solid
  material.depthWrite = opaque
  if (material.transparent === opaque) {
    material.transparent = !opaque
    material.needsUpdate = true
  }
}

/** Back faces matter only while a clipping plane opens the surface. */
export function setTissueSectioned(material: MeshStandardMaterial, sectioned: boolean) {
  if (material.userData.tissueUniforms && !material.userData.translucent) {
    material.side = sectioned ? DoubleSide : FrontSide
  }
}
