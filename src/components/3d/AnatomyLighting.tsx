'use client'

import { useFrame, useThree } from '@react-three/fiber'
import { useEffect, useMemo, useRef } from 'react'
import {
  PMREMGenerator,
  type DirectionalLight,
  type Scene,
  type Texture,
  type WebGLRenderer,
} from 'three'
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js'

function createStudioEnvironment(gl: WebGLRenderer) {
  const generator = new PMREMGenerator(gl)
  const room = new RoomEnvironment()
  const target = generator.fromScene(room, 0.04)
  room.dispose()
  generator.dispose()
  return target
}

function attachEnvironment(scene: Scene, texture: Texture) {
  scene.environment = texture
  scene.environmentIntensity = 0.45
  return () => {
    scene.environment = null
    scene.environmentIntensity = 1
  }
}

/**
 * Studio light for the anatomy models: soft reflections from a generated room (no network asset),
 * a warm key light from the patient's upper right, a matching light for the posterior view, and a
 * weak fill that stays with the camera.
 *
 * The key light's shadow map is drawn only when `shadowKey` changes, so orbiting costs one pass.
 */
export function AnatomyLighting({
  castShadow,
  radius,
  shadowKey,
}: {
  castShadow: boolean
  radius: number
  shadowKey: unknown
}) {
  const gl = useThree((state) => state.gl)
  const keyRef = useRef<DirectionalLight>(null)
  const fillRef = useRef<DirectionalLight>(null)
  const environment = useMemo(() => createStudioEnvironment(gl), [gl])
  useEffect(() => () => environment.dispose(), [environment])

  useEffect(() => {
    const shadow = keyRef.current?.shadow
    if (!shadow) {
      return
    }
    Object.assign(shadow.camera, {
      left: -radius,
      right: radius,
      top: radius,
      bottom: -radius,
      near: radius * 0.5,
      far: radius * 6,
    })
    shadow.camera.updateProjectionMatrix()
    shadow.normalBias = radius * 0.004
    shadow.needsUpdate = true
  }, [castShadow, radius])

  // A frame later, so visibility and clipping changes have reached the meshes.
  useEffect(() => {
    const frame = requestAnimationFrame(() => {
      if (keyRef.current) {
        keyRef.current.shadow.needsUpdate = true
      }
    })
    return () => cancelAnimationFrame(frame)
  }, [castShadow, radius, shadowKey])

  useFrame(({ camera }) => {
    fillRef.current?.position.copy(camera.position)
  })

  const distance = radius * 3
  return (
    <>
      <primitive attach={attachEnvironment} object={environment.texture} />
      <directionalLight
        ref={keyRef}
        castShadow={castShadow}
        color="#fff4e8"
        intensity={2.3}
        position={[-0.5 * distance, 0.7 * distance, 0.75 * distance]}
        shadow-autoUpdate={false}
        shadow-bias={-0.0002}
        shadow-mapSize={[2048, 2048]}
        shadow-radius={4}
      />
      <directionalLight
        color="#fff8f0"
        intensity={1.7}
        position={[0.55 * distance, 0.6 * distance, -0.8 * distance]}
      />
      <directionalLight ref={fillRef} color="#dbe8ff" intensity={0.7} />
    </>
  )
}
