'use client'

import { Canvas } from '@react-three/fiber'
import { type ComponentProps, Suspense, useState } from 'react'

import { CanvasErrorBoundary } from '@/components/airway-anatomy-lesson/CanvasErrorBoundary'
import { useReducedMotion } from '@/features/tracheostomy/scene/useReducedMotion'
import { cn } from '@/lib/cn'

import { ChestScene } from '../scene/ChestScene'

/** The chest from outside. Drag to turn it. */
export function ChestView({
  className,
  label = 'The chest from outside, patient on the left side with the right side up, head to the right',
  ...scene
}: ComponentProps<typeof ChestScene> & { className?: string; label?: string }) {
  const [lost, setLost] = useState(false)
  const still = useReducedMotion()
  if (lost || typeof WebGL2RenderingContext === 'undefined') return <div className={className} />
  return (
    <div className={cn('relative min-h-0', className)}>
      <CanvasErrorBoundary fallback={null}>
        <Canvas
          role="img"
          aria-label={label}
          dpr={[1, 1.75]}
          frameloop="demand"
          camera={{ fov: 26, near: 20, far: 4000, position: [-500, -60, 700] }}
          onCreated={({ gl }) =>
            gl.domElement.addEventListener('webglcontextlost', () => setLost(true), { once: true })
          }
        >
          <Suspense fallback={null}>
            <ChestScene {...scene} still={still} />
          </Suspense>
        </Canvas>
      </CanvasErrorBoundary>
    </div>
  )
}
