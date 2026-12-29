'use client'
import { useEffect, useMemo } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import { drawsInSoftware } from './softwareRenderer'
import { Mesh, MeshStandardMaterial, Object3D, PMREMGenerator } from 'three'
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js'

/**
 * The light of the procedure room: a soft surround for the painted and metal surfaces, one ceiling
 * light that casts shadows, and a cooler fill from the far side. Without a graphics card the surround
 * becomes a plain sky light and nothing casts a shadow. The still of the room is always drawn in full.
 */
export function Studio({ reach = 1500, dim = false }: { reach?: number; dim?: boolean }) {
  const get = useThree((state) => state.get)
  const gl = useThree((state) => state.gl)
  const plain = useMemo(() => !dim && drawsInSoftware(gl.getContext()), [dim, gl])
  useEffect(() => {
    if (plain) return
    const { gl, scene, invalidate } = get()
    const generator = new PMREMGenerator(gl)
    const room = new RoomEnvironment()
    const surround = generator.fromScene(room, 0.04)
    scene.environment = surround.texture
    scene.environmentIntensity = dim ? 0.42 : 0.5
    invalidate()
    return () => {
      scene.environment = null
      surround.dispose()
      room.dispose()
      generator.dispose()
    }
  }, [get, dim, plain])
  const target = useMemo(() => {
    const object = new Object3D()
    object.position.set(0, -200, -300)
    return object
  }, [])
  // Every solid surface casts and takes shadow; glass, beams and lines do neither.
  useFrame(({ scene }) => {
    if (plain) return
    scene.traverse((object) => {
      if (!(object instanceof Mesh) || !(object.material instanceof MeshStandardMaterial)) return
      if (object.name === 'floor') return
      const solid = !object.material.transparent
      object.castShadow = solid
      object.receiveShadow = solid
    })
  })
  return (
    <>
      <primitive object={target} />
      {plain && <hemisphereLight args={['#f2f7f8', '#dcd6d0', 1.5]} />}
      <directionalLight
        position={[1100, 2300, 1300]}
        target={target}
        intensity={dim ? 1.8 : 1.9}
        color="#fff6ea"
        castShadow={!plain}
        shadow-mapSize={[2048, 2048]}
        shadow-camera-left={-reach}
        shadow-camera-right={reach}
        shadow-camera-top={reach}
        shadow-camera-bottom={-reach}
        shadow-camera-near={400}
        shadow-camera-far={5200}
        shadow-bias={-0.0004}
        shadow-normalBias={6}
        shadow-radius={5}
      />
      <directionalLight position={[-1300, 700, -900]} intensity={0.7} color="#a9cfe6" />
    </>
  )
}
