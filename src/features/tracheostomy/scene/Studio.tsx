import { Environment, Lightformer, OrbitControls } from '@react-three/drei'
import { Canvas, useFrame, useThree, type RootState } from '@react-three/fiber'
import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import type { OrbitControls as Orbit } from 'three-stdlib'

import { CanvasErrorBoundary } from '@/components/airway-anatomy-lesson/CanvasErrorBoundary'

function Lighting() {
  return (
    <>
      <Environment frames={1} resolution={128}>
        <Lightformer
          intensity={4.2}
          color="#e0f6ff"
          position={[4, 3, 5]}
          rotation-y={0.8}
          scale={[2, 9, 1]}
        />
        <Lightformer
          intensity={3.7}
          color="#fff1df"
          position={[-4, 4, 2]}
          rotation-y={-1.2}
          scale={[5, 4, 1]}
        />
        <Lightformer intensity={5.5} color="#8adfff" position={[2, 2, -4]} scale={[9, 1.7, 1]} />
        <Lightformer
          intensity={2}
          color="#96b9ee"
          position={[0, -5, 0]}
          rotation-x={Math.PI / 2}
          scale={[7, 4, 1]}
        />
      </Environment>
      <hemisphereLight args={['#fff8ed', '#557497', 0.86]} />
      <directionalLight
        castShadow
        position={[5, 7, 4]}
        color="#fff3ea"
        intensity={2.35}
        shadow-mapSize={[1024, 1024]}
        shadow-normalBias={0.016}
        shadow-bias={-0.0003}
        shadow-camera-left={-4}
        shadow-camera-right={4}
        shadow-camera-top={4}
        shadow-camera-bottom={-4}
      />
      <directionalLight position={[-3, 2, -5]} intensity={2.2} color="#a0e7ff" />
      <directionalLight position={[1, -3, 4]} intensity={0.51} color="#b9d2ff" />
    </>
  )
}

export interface CameraAction {
  type: 'left' | 'right' | 'closer' | 'farther' | 'reset'
}

interface StudioProps {
  children: ReactNode
  fallback: ReactNode
  running: boolean
  cut?: boolean
  exploded?: boolean
  anatomy?: boolean
  action?: CameraAction
  onOrbit?: () => void
}

function setZoom(camera: RootState['camera'], zoom: number) {
  camera.zoom = zoom
  camera.updateProjectionMatrix()
}

function Camera({
  cut,
  exploded,
  anatomy,
  running,
  action,
  onOrbit,
}: Omit<StudioProps, 'children' | 'fallback'>) {
  const controls = useRef<Orbit>(null)
  const { camera, size, invalidate } = useThree()
  const fit = Math.min(
    size.height / (cut ? 6.5 : anatomy ? 6.78 : 4.77),
    size.width / (cut ? 5.24 : exploded ? 7.95 : 4.98),
  )
  useLayoutEffect(() => {
    const target = controls.current?.target
    if (cut) {
      camera.position.set(10, 1.1, 3.28)
      camera.lookAt(0, 0.31, 1.25)
    } else if (target) {
      target.set(0, anatomy ? 0.42 : -0.64, exploded ? 0.98 : 0.68)
      camera.position.set(7.4, 2.9, 7.8).add(target)
      controls.current?.update()
    }
    setZoom(camera, fit)
    invalidate()
  }, [anatomy, camera, cut, exploded, fit, invalidate])

  const lastAction = useRef<CameraAction>(undefined)
  useLayoutEffect(() => {
    const orbit = controls.current
    if (!orbit || !action || lastAction.current === action) return
    lastAction.current = action
    if (action.type === 'reset') {
      camera.position.set(7.4, 2.9, 7.8).add(orbit.target)
      setZoom(camera, fit)
    } else if (action.type === 'left' || action.type === 'right') {
      orbit.setAzimuthalAngle(
        orbit.getAzimuthalAngle() + ((action.type === 'left' ? -1 : 1) * Math.PI) / 8,
      )
    } else {
      setZoom(
        camera,
        Math.max(
          fit * 0.65,
          Math.min(fit * 3, camera.zoom * (action.type === 'closer' ? 1.22 : 1 / 1.22)),
        ),
      )
    }
    orbit.update()
    invalidate()
  }, [action, camera, fit, invalidate])

  // Keep the illustrated window in view while anatomy is on. Manual orbit
  // is unrestricted. Use frame time so high-refresh screens move at the same rate.
  const direction = useRef(1)
  useFrame((_, dt) => {
    const orbit = controls.current
    if (!running || !orbit) return
    const angle = orbit.getAzimuthalAngle()
    if (anatomy && angle > 1.14) direction.current = -1
    if (anatomy && angle < 0.37) direction.current = 1
    const speed = anatomy ? Math.max(0.04, 0.12 * Math.cos((angle - 0.76) * 3.8)) : 0.18
    orbit.setAzimuthalAngle(angle + Math.min(0.05, dt) * speed * direction.current)
  }, -2)
  if (cut) return null
  return (
    <OrbitControls
      ref={controls}
      makeDefault
      enablePan={false}
      enableDamping={false}
      minZoom={fit * 0.65}
      maxZoom={fit * 3}
      minPolarAngle={0.43}
      maxPolarAngle={2.7}
      onStart={onOrbit}
    />
  )
}

export function Studio({ children, fallback, ...props }: StudioProps) {
  const container = useRef<HTMLDivElement>(null)
  const [visible, setVisible] = useState(typeof IntersectionObserver === 'undefined')
  const [lost, setLost] = useState(false)
  useEffect(() => {
    const element = container.current
    if (!element || typeof IntersectionObserver === 'undefined') return
    const observer = new IntersectionObserver(([entry]) => setVisible(entry.isIntersecting))
    observer.observe(element)
    return () => observer.disconnect()
  }, [])
  return (
    <div
      ref={container}
      className="relative h-full w-full bg-[radial-gradient(ellipse_at_48%_43%,#21425b_0%,#0e2238_52%,#050f1f_100%)]"
    >
      {lost || typeof WebGL2RenderingContext === 'undefined' ? (
        fallback
      ) : (
        <CanvasErrorBoundary fallback={fallback}>
          <Canvas
            orthographic
            camera={{ near: 0.1, far: 45, position: [7, 3, 8] }}
            gl={{ antialias: true, alpha: true }}
            shadows
            dpr={[1, 2]}
            frameloop={visible && props.running ? 'always' : 'demand'}
            onCreated={({ gl }) =>
              gl.domElement.addEventListener('webglcontextlost', () => setLost(true), {
                once: true,
              })
            }
          >
            <Lighting />
            <Camera {...props} running={visible && props.running} />
            {children}
          </Canvas>
        </CanvasErrorBoundary>
      )}
    </div>
  )
}
