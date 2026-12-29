import * as THREE from 'three';

import type { SimulatorLayerState } from './types';

const TISSUE_NOISE_GLSL = `
float tissueHash(vec3 p) {
  p = fract(p * 0.1031);
  p += dot(p, p.yzx + 33.33);
  return fract((p.x + p.y) * p.z);
}
float tissueGrain(vec3 p) {
  vec3 i = floor(p), f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(mix(tissueHash(i), tissueHash(i + vec3(1, 0, 0)), f.x),
                 mix(tissueHash(i + vec3(0, 1, 0)), tissueHash(i + vec3(1, 1, 0)), f.x), f.y),
             mix(mix(tissueHash(i + vec3(0, 0, 1)), tissueHash(i + vec3(1, 0, 1)), f.x),
                 mix(tissueHash(i + vec3(0, 1, 1)), tissueHash(i + vec3(1, 1, 1)), f.x), f.y), f.z);
}
// Surface grain as a height in mm. Each scale fades before it gets finer than a pixel.
float tissueHeight(vec3 mm, float mmPerPixel) {
  return 0.13 * tissueGrain(mm * 0.5) * (1.0 - smoothstep(0.5, 1.4, mmPerPixel))
       + 0.06 * tissueGrain(mm * 1.5) * (1.0 - smoothstep(0.16, 0.5, mmPerPixel));
}
vec3 tissueBump(vec3 surface, vec3 n, float height) {
  vec3 dx = dFdx(surface), dy = dFdy(surface);
  vec3 r1 = cross(dy, n), r2 = cross(n, dx);
  float det = dot(dx, r1);
  vec3 grad = sign(det) * (dFdx(height) * r1 + dFdy(height) * r2);
  return normalize(abs(det) * n - grad);
}`;

/** Shared by every structure in one scene; the render loop moves `uFocus` with the scope tip. */
export interface TissueWindowUniforms {
  /** World point kept in view: anything between it and the camera opens up. */
  uFocus: { value: THREE.Vector3 };
  uWindowRadius: { value: number };
  /** 0 closes the window (the cut plane already opens the anatomy). */
  uWindowStrength: { value: number };
}

export function createTissueWindow(): TissueWindowUniforms {
  return { uFocus: { value: new THREE.Vector3() }, uWindowRadius: { value: 27 }, uWindowStrength: { value: 1 } };
}

/**
 * `solid` stops where the window opens; `windowEdge` carries the surface on while it is still
 * nearly opaque and `window` finishes it as an outline. The edge writes depth, so a farther organ
 * is never painted over a nearer one whatever order the two are drawn in.
 */
type TissuePass = 'solid' | 'windowEdge' | 'window' | 'shell' | 'shellInside';

interface TissueStyle {
  uMuted: { value: number };
  uGlow: { value: THREE.Color };
}

function tissueMaterial(
  pass: TissuePass,
  color: string | null,
  window: TissueWindowUniforms,
  style: TissueStyle,
  clippingPlanes: THREE.Plane[] | null,
  cutColor: THREE.Color,
): THREE.MeshPhysicalMaterial {
  const solid = pass === 'solid';
  const material = new THREE.MeshPhysicalMaterial({
    clearcoat: pass === 'shellInside' ? 0 : 0.32,
    clearcoatRoughness: 0.42,
    color: color ?? '#ffffff',
    depthWrite: solid || pass === 'windowEdge',
    metalness: 0,
    roughness: 0.5,
    // A clipped solid shows its back faces, painted flat, so the section reads as cut tissue.
    side: pass === 'shellInside' ? THREE.BackSide : solid && clippingPlanes ? THREE.DoubleSide : THREE.FrontSide,
    transparent: !solid,
    vertexColors: color === null,
  });
  material.clippingPlanes = clippingPlanes;
  material.customProgramCacheKey = () => `ebus-tissue-${pass}`;
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, window, style, { uCutColor: { value: cutColor } });
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vTissueWorld;')
      .replace(
        '#include <project_vertex>',
        '#include <project_vertex>\nvTissueWorld = (modelMatrix * vec4(transformed, 1.0)).xyz;',
      );
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
        #define TISSUE_${pass.toUpperCase()}
        varying vec3 vTissueWorld;
        uniform vec3 uFocus;
        uniform float uWindowRadius;
        uniform float uWindowStrength;
        uniform float uMuted;
        uniform vec3 uGlow;
        uniform vec3 uCutColor;
        ${TISSUE_NOISE_GLSL}
        // How far open this point is: 1 in front of the focus point, 0 beside or behind it.
        float tissueWindow() {
          vec3 toFocus = uFocus - cameraPosition;
          float reach = max(length(toFocus), 1.0);
          vec3 axis = toFocus / reach;
          vec3 q = vTissueWorld - cameraPosition;
          float along = dot(q, axis);
          float off = length(q - axis * along) * reach / max(along, 1.0);
          return uWindowStrength * smoothstep(0.0, 9.0, reach - along)
            * (1.0 - smoothstep(uWindowRadius * 0.48, uWindowRadius * 1.08, off));
        }`,
      )
      .replace(
        '#include <clipping_planes_fragment>',
        `#include <clipping_planes_fragment>
        float opened = tissueWindow();
        #ifdef TISSUE_SOLID
          if (opened > 0.004) discard;
        #endif
        #ifdef TISSUE_WINDOWEDGE
          if (opened <= 0.004 || opened > 0.4) discard;
        #endif
        #ifdef TISSUE_WINDOW
          if (opened <= 0.4) discard;
        #endif`,
      )
      .replace(
        '#include <normal_fragment_maps>',
        `#include <normal_fragment_maps>
        float tissuePixel = max(length(dFdx(vTissueWorld)), length(dFdy(vTissueWorld)));
        normal = tissueBump(-vViewPosition, normal, tissueHeight(vTissueWorld, tissuePixel));`,
      )
      .replace(
        '#include <opaque_fragment>',
        `float tissueFacing = abs(dot(nonPerturbedNormal, normalize(vViewPosition)));
        #if defined(TISSUE_WINDOW) || defined(TISSUE_WINDOWEDGE)
          // Opaque at the window's edge, so it meets the solid surface without a seam.
          diffuseColor.a = mix(1.0, mix(0.5, 0.05, pow(tissueFacing, 0.6)), opened);
        #endif
        #ifdef TISSUE_SHELL
          diffuseColor.a = mix(0.96, mix(0.42, 0.22, opened), pow(tissueFacing, 1.4));
        #endif
        #ifdef TISSUE_SHELLINSIDE
          diffuseColor.a = 0.5;
          outgoingLight *= 0.55;
        #endif
        float tissueLuma = dot(outgoingLight, vec3(0.2126, 0.7152, 0.0722));
        outgoingLight = mix(outgoingLight, vec3(tissueLuma), 0.3 * uMuted) * (1.0 - 0.42 * uMuted);
        outgoingLight += uGlow * (0.12 + 0.88 * pow(1.0 - tissueFacing, 2.0));
        #ifdef TISSUE_SOLID
          if (!gl_FrontFacing) outgoingLight = uCutColor * (1.0 - 0.4 * uMuted);
        #endif
        #include <opaque_fragment>`,
      );
  };
  return material;
}

const NODE_GLOW = new THREE.Color('#b8e06a');
const NO_GLOW = new THREE.Color(0, 0, 0);

export interface TissueStructure {
  layer: keyof SimulatorLayerState;
  structureId: string;
  /** `focused`: aimed at, or under the scan plane. `teaching`: tone down everything else. */
  setEmphasis(focused: boolean, teaching: boolean): void;
}

/**
 * Dress one mesh of the anatomy model. Organs, vessels and nodes are solid; whatever lies between
 * the camera and the scope tip thins to its outline inside a soft window. The airway is always a
 * shell, firm at its silhouette and rings, so the scope is visible inside it.
 */
export function dressTissueMesh(
  mesh: THREE.Mesh,
  {
    clippingPlanes,
    color,
    layer,
    structureId,
    window,
  }: {
    clippingPlanes: THREE.Plane[] | null;
    /** Flat color for a model without vertex color. */
    color: string | null;
    layer: keyof SimulatorLayerState;
    structureId: string;
    window: TissueWindowUniforms;
  },
): TissueStructure {
  const style: TissueStyle = { uMuted: { value: 0 }, uGlow: { value: new THREE.Color(0, 0, 0) } };
  const swatch = mesh.userData.swatch as string | undefined;
  const cutColor = new THREE.Color(color ?? swatch ?? '#a05a50').multiplyScalar(0.72);
  // A target node never thins out: it is what the window is there to show.
  const solidWindow = layer === 'stations' ? { ...window, uWindowStrength: { value: 0 } } : window;
  const material = (pass: TissuePass, uniforms = window) =>
    tissueMaterial(pass, color, uniforms, style, clippingPlanes, cutColor);
  const secondPass = (pass: TissuePass, renderOrder: number) => {
    const twin = new THREE.Mesh(mesh.geometry, material(pass));
    twin.userData = { generatedMaterial: true, sharedAssetGeometry: true };
    twin.renderOrder = renderOrder;
    mesh.add(twin);
  };

  mesh.userData.sharedAssetGeometry = true;
  mesh.userData.generatedMaterial = true;
  if (layer === 'airway') {
    mesh.material = material('shell');
    mesh.renderOrder = 3;
    secondPass('shellInside', 2);
  } else {
    mesh.material = material('solid', solidWindow);
    mesh.renderOrder = 1;
    if (layer !== 'stations') {
      secondPass('windowEdge', 4);
      secondPass('window', 5);
    }
  }

  return {
    layer,
    structureId,
    setEmphasis(focused, teaching) {
      style.uMuted.value = teaching && !focused ? 1 : 0;
      style.uGlow.value.copy(focused && layer === 'stations' ? NODE_GLOW : NO_GLOW).multiplyScalar(0.5);
    },
  };
}

export interface SeeThroughMaterial extends THREE.ShaderMaterial {
  uniforms: {
    uBase: { value: THREE.Color };
    uFocused: { value: number };
  };
}

/**
 * A structure behind the airway wall in the see-through bronchoscopy view: a solid, wet surface
 * lit by the scope's own light, which darkens with distance so near and far structures separate.
 * Same display transfer as the mucosa shader, since both are drawn into the one lens image.
 */
export function createSeeThroughMaterial(color: string | null): SeeThroughMaterial {
  return new THREE.ShaderMaterial({
    side: THREE.DoubleSide,
    toneMapped: false,
    uniforms: { uBase: { value: new THREE.Color(color ?? '#ffffff') }, uFocused: { value: 0 } },
    vertexColors: color === null,
    vertexShader: `
      varying vec3 vWorld;
      varying vec3 vWorldNormal;
      varying vec3 vTint;
      void main() {
        vec4 world = modelMatrix * vec4(position, 1.0);
        vWorld = world.xyz;
        vWorldNormal = normalize(mat3(modelMatrix) * normal);
        #if defined(USE_COLOR) || defined(USE_COLOR_ALPHA)
          vTint = color.rgb;
        #else
          vTint = vec3(1.0);
        #endif
        gl_Position = projectionMatrix * viewMatrix * world;
      }`,
    fragmentShader: `
      varying vec3 vWorld;
      varying vec3 vWorldNormal;
      varying vec3 vTint;
      uniform vec3 uBase;
      uniform float uFocused;
      ${TISSUE_NOISE_GLSL}
      void main() {
        vec3 toLens = cameraPosition - vWorld;
        float mm = length(toLens);
        toLens /= mm;
        vec3 smoothNormal = normalize(vWorldNormal);
        if (dot(smoothNormal, toLens) < 0.0) smoothNormal = -smoothNormal;
        float mmPerPixel = max(length(dFdx(vWorld)), length(dFdy(vWorld)));
        vec3 n = tissueBump(vWorld, smoothNormal, tissueHeight(vWorld, mmPerPixel));
        float facing = max(dot(n, toLens), 0.0);
        float outline = 1.0 - max(dot(smoothNormal, toLens), 0.0);
        float falloff = 1.0 / (1.0 + pow(mm / 42.0, 1.7));
        vec3 tint = vTint * uBase;
        // Lift the saturation a little: the wall in front takes some of it back.
        tint = max(mix(vec3(dot(tint, vec3(0.2126, 0.7152, 0.0722))), tint, 1.06), 0.0);
        vec3 light = tint * (0.2 + 0.8 * pow(facing, 0.8)) * 1.75;
        light *= 1.0 - 0.62 * smoothstep(0.55, 1.0, outline);
        light += vec3(1.0, 0.93, 0.86) * pow(facing, 60.0) * 0.12;
        // The target node carries a pale edge, the one outline in the view.
        light += uFocused * vec3(0.5, 0.62, 0.24) * (0.05 + 0.95 * smoothstep(0.55, 0.97, outline));
        light *= mix(falloff, max(falloff, 0.6), uFocused);
        vec3 color = mix(vec3(0.02, 0.009, 0.008), light, exp(-pow(mm / 130.0, 2.0)));
        gl_FragColor = vec4(pow(max(color, vec3(0.0)), vec3(0.5)), 1.0);
      }`,
  }) as SeeThroughMaterial;
}
