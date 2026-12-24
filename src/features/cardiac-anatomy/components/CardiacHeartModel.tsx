'use client'

import { useEffect, useMemo } from 'react'
import { Html, useGLTF } from '@react-three/drei'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { SkeletonUtils } from 'three-stdlib'

import { REALISTIC_HEART_MODEL_URL, REALISTIC_HEART_TRANSFORM } from '../content/paths'
import {
  createDepthClear,
  createDepthMaterial,
  createInsideMaterial,
  createSurfaceMaterial,
  HEART_RENDER_ORDER,
  setHeartEmphasis,
  type HeartTransparency,
} from './heartTissue'

interface CardiacHeartModelProps {
  heartRateBpm: number
  aorticValveOpening?: boolean
  deviceEmphasis?: boolean | 'lvad'
  paused?: boolean
  reducedMotion?: boolean
  /**
   * Mesh names to light (`CT_RA_Cavity`, `CT_Aorta`, …): the named structures brighten and turn
   * more solid and the rest dim, until the list is empty again. Display only; the heart beats on.
   */
  highlightMeshNames?: readonly string[]
  /** The light a highlighted structure takes. Yellow unless the caller's own marks are yellow. */
  highlightColor?: string
  /**
   * Name labels pinned to structures: each sits at the centre of the named mesh and turns with
   * the model. They are DOM text over the canvas, so they stay sharp and can be styled by the
   * caller through `labelClassName`. Absent or empty, nothing is drawn.
   */
  labels?: readonly { readonly meshName: string; readonly text: string }[]
  labelClassName?: string
  /**
   * How far each label is pushed out from the middle of the labelled structures, as a multiple of
   * its own distance from that middle. The chambers of a heart overlap from any one side, so at 1
   * the labels sit on top of each other; above 1 they fan out toward the edge of their structure.
   */
  labelSpread?: number
}

const INNER_SURFACES = new Set(['CT_LV_Cavity', 'CT_LVOT'])

/** An inner surface is lit through the wall that covers it. */
const LIT_THROUGH: Readonly<Record<string, string>> = {
  CT_LV_Cavity: 'CT_LV_Myocardium',
  CT_LVOT: 'CT_LV_Myocardium',
}

const HIGHLIGHT_COLOR = new THREE.Color('#ffd166')

export function CardiacHeartModel({
  heartRateBpm,
  aorticValveOpening = true,
  deviceEmphasis = false,
  paused = false,
  reducedMotion = false,
  highlightMeshNames,
  highlightColor,
  labels,
  labelClassName,
  labelSpread = 1,
}: CardiacHeartModelProps) {
  const transparency: HeartTransparency =
    deviceEmphasis === 'lvad' ? 'lvad' : deviceEmphasis ? 'device' : 'catheter'
  const source = useGLTF(REALISTIC_HEART_MODEL_URL, '/draco/')
  const { root, surfaces } = useMemo(() => {
    const clone = SkeletonUtils.clone(source.scene) as THREE.Group
    const meshes: THREE.Mesh[] = []
    clone.traverse((object) => {
      if (object instanceof THREE.Mesh) meshes.push(object)
    })
    const lit = new Map<string, THREE.MeshStandardMaterial>()
    for (const mesh of meshes) {
      const authored = mesh.material as THREE.Material
      mesh.frustumCulled = false
      if (mesh.name.includes('Valve_Aortic')) {
        // The cusps are small and lie inside the root: solid, and seen through its wall.
        const leaflet = authored.clone() as THREE.MeshStandardMaterial
        leaflet.side = THREE.DoubleSide
        mesh.material = leaflet
        mesh.renderOrder = HEART_RENDER_ORDER.leaflet
        lit.set(mesh.name, leaflet)
        continue
      }
      mesh.material = createInsideMaterial(authored)
      mesh.renderOrder = HEART_RENDER_ORDER.inside
      // The left ventricular cavity and outflow tract lie inside the myocardium.
      if (INNER_SURFACES.has(mesh.name)) continue
      const surface = createSurfaceMaterial(authored, transparency)
      for (const [material, renderOrder] of [
        [createDepthMaterial(surface), HEART_RENDER_ORDER.depth],
        [surface, HEART_RENDER_ORDER.surface],
      ] as const) {
        const layer = new THREE.Mesh(mesh.geometry, material)
        // Shared, not copied: one clip moves every pass.
        layer.morphTargetInfluences = mesh.morphTargetInfluences
        layer.morphTargetDictionary = mesh.morphTargetDictionary
        layer.frustumCulled = false
        layer.renderOrder = renderOrder
        mesh.add(layer)
      }
      lit.set(mesh.name, surface)
    }
    // The catheter is drawn over the anatomy, and the LVAD's graft runs outside the heart.
    if (transparency === 'device') clone.add(createDepthClear())
    return { root: clone, surfaces: lit }
  }, [source.scene, transparency])
  /* A structure is lit, and the rest quieted, without rebuilding any material. */
  const highlightKey = (highlightMeshNames ?? []).join('|')
  useEffect(() => {
    const light = highlightColor ? new THREE.Color(highlightColor) : HIGHLIGHT_COLOR
    const wanted = new Set(
      (highlightKey ? highlightKey.split('|') : []).map((name) => LIT_THROUGH[name] ?? name),
    )
    for (const [name, material] of surfaces) {
      const emphasis = wanted.size === 0 ? 'none' : wanted.has(name) ? 'lit' : 'dimmed'
      setHeartEmphasis(material, emphasis, light)
    }
  }, [highlightColor, highlightKey, surfaces])
  const labelKey = (labels ?? []).map((label) => `${label.meshName}=${label.text}`).join('|')
  const pins = useMemo(() => {
    if (!labelKey) return []
    root.updateMatrixWorld(true)
    const box = new THREE.Box3()
    const centres = labelKey.split('|').flatMap((entry) => {
      const [meshName, text] = entry.split('=')
      const mesh = root.getObjectByName(meshName)
      return mesh
        ? [{ meshName, text, centre: box.setFromObject(mesh).getCenter(new THREE.Vector3()) }]
        : []
    })
    const middle = centres
      .reduce((sum, entry) => sum.add(entry.centre), new THREE.Vector3())
      .divideScalar(Math.max(1, centres.length))
    return centres.map(({ meshName, text, centre }) => {
      const spread = centre.clone().sub(middle).multiplyScalar(labelSpread).add(middle)
      return { meshName, text, position: [spread.x, spread.y, spread.z] as const }
    })
  }, [labelKey, labelSpread, root])
  const mixer = useMemo(() => new THREE.AnimationMixer(root), [root])
  const clip = source.animations.find((animation) => animation.name === 'CardiacCycle')
  const playableClip = useMemo(() => {
    if (!clip || aorticValveOpening) return clip
    return new THREE.AnimationClip(
      `${clip.name}_ClosedAorticValve`,
      clip.duration,
      clip.tracks.filter((track) => !track.name.includes('CT_Valve_Aortic_')),
    )
  }, [aorticValveOpening, clip])

  useEffect(() => {
    if (!playableClip) return
    if (!aorticValveOpening) {
      root.traverse((object) => {
        if (
          !(object instanceof THREE.Mesh) ||
          !object.name.includes('CT_Valve_Aortic_') ||
          !object.morphTargetInfluences
        ) {
          return
        }
        object.morphTargetInfluences.fill(0)
      })
    }
    const action = mixer.clipAction(playableClip, root)
    action.reset().play()
    if (reducedMotion) {
      action.paused = true
      mixer.setTime(playableClip.duration * 0.12)
    }
    return () => {
      action.stop()
      mixer.uncacheAction(playableClip, root)
    }
  }, [aorticValveOpening, mixer, playableClip, reducedMotion, root])

  useEffect(
    () => () => {
      mixer.stopAllAction()
      mixer.uncacheRoot(root)
      root.traverse((object) => {
        if (!(object instanceof THREE.Mesh)) return
        const materials = Array.isArray(object.material) ? object.material : [object.material]
        materials.forEach((material) => material.dispose())
      })
    },
    [mixer, root],
  )

  useFrame((_, delta) => {
    if (!playableClip || paused || reducedMotion) return
    const cyclesPerSecond = THREE.MathUtils.clamp(heartRateBpm, 25, 220) / 60
    mixer.update(delta * playableClip.duration * cyclesPerSecond)
  })

  return (
    <group
      position={REALISTIC_HEART_TRANSFORM.position}
      rotation={REALISTIC_HEART_TRANSFORM.rotation}
      scale={REALISTIC_HEART_TRANSFORM.scale}
    >
      <primitive object={root} dispose={null} />
      {pins.map((pin) => (
        <Html
          key={pin.meshName}
          position={pin.position}
          center
          zIndexRange={[20, 0]}
          style={{ pointerEvents: 'none' }}
        >
          <span className={labelClassName} data-heart-label={pin.meshName}>
            {pin.text}
          </span>
        </Html>
      ))}
    </group>
  )
}

useGLTF.preload(REALISTIC_HEART_MODEL_URL, '/draco/')
