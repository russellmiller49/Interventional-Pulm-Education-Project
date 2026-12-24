'use client'

import type { RootState } from '@react-three/fiber'
import * as THREE from 'three'
import { RoomEnvironment } from 'three-stdlib'

/** Soft room reflections for moist tissue and metal. Call from the canvas's `onCreated`. */
export function applyCardiacStudio(
  { gl, scene }: Pick<RootState, 'gl' | 'scene'>,
  background: string,
) {
  scene.background = new THREE.Color(background)
  const generator = new THREE.PMREMGenerator(gl)
  const room = new (RoomEnvironment as unknown as new () => THREE.Scene)()
  scene.environment = generator.fromScene(room, 0.04).texture
  scene.environmentIntensity = 0.42
  generator.dispose()
}

/** One warm key from the upper front, a cool fill, and a light from behind to edge the silhouette. */
export function CardiacLights() {
  return (
    <>
      <hemisphereLight args={['#dfeaf2', '#3a2a2a', 0.55]} />
      <directionalLight position={[3.5, 6, 6.5]} intensity={2.5} color="#fff1e4" />
      <directionalLight position={[-5, 1.5, 3.5]} intensity={0.8} color="#a9cfe6" />
      <directionalLight position={[-1.5, 3, -6]} intensity={1.5} color="#cfe4f5" />
    </>
  )
}
