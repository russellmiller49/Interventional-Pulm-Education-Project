'use client'

import { Suspense, useMemo, useState } from 'react'
import { OrbitControls, useGLTF } from '@react-three/drei'
import { Canvas } from '@react-three/fiber'
import * as THREE from 'three'

import { CanvasErrorBoundary } from '@/components/airway-anatomy-lesson/CanvasErrorBoundary'
import {
  applyCardiacStudio,
  CardiacLights,
} from '@/features/cardiac-anatomy/components/CardiacStudio'
import { useWebGLSupport } from '@/features/cardiac-anatomy/components/useCardiac3DSupport'
import { CARDIAC_RIG, cardiacAssetUrl } from '@/features/cardiac-anatomy/content/rig'

import { impellaAnatomyVariants, type ImpellaAnatomyVariant } from '../content'
import styles from './mechanical-circulatory-support.module.css'

const PREVIEW_HEIGHT = 2.2

function VariantModel({ variant }: { variant: ImpellaAnatomyVariant }) {
  const { scene } = useGLTF(cardiacAssetUrl(variant.asset))
  // Tip down, as the pump lies in the heart, and sized so the whole pump is in view.
  const { model, center, scale } = useMemo(() => {
    const clone = scene.clone()
    const box = new THREE.Box3().setFromObject(clone)
    return {
      model: clone,
      center: box.getCenter(new THREE.Vector3()).negate(),
      scale: PREVIEW_HEIGHT / box.getSize(new THREE.Vector3()).y,
    }
  }, [scene])

  return (
    <group rotation={[Math.PI, 0, 0]} scale={scale}>
      <primitive object={model} position={center} dispose={null} />
    </group>
  )
}

export function ImpellaVariantPreview() {
  const webglReady = useWebGLSupport()
  const [selectedId, setSelectedId] = useState<ImpellaAnatomyVariant['id']>('cp')
  const selected =
    impellaAnatomyVariants.find((variant) => variant.id === selectedId) ?? impellaAnatomyVariants[0]
  const camera = CARDIAC_RIG.cameras.preview

  return (
    <section className={styles.impellaPreview} aria-labelledby="impella-anatomy-preview-heading">
      <div className={styles.sectionHeading}>
        <span className={styles.kicker}>DEVICE PATHWAY COMPARISON</span>
        <h2 id="impella-anatomy-preview-heading">
          Recognize the pump pathway before comparing support
        </h2>
        <p>
          CP and 5.5 provide left-sided support; RP provides right-sided support. The Mechanism
          Studio can run either side alone or both pumps together while keeping their flows
          separate.
        </p>
      </div>
      <div className={styles.impellaPreviewGrid}>
        <div>
          <div
            className={styles.impellaVariantTabs}
            role="group"
            aria-label="Choose Impella anatomy model"
          >
            {impellaAnatomyVariants.map((variant) => (
              <button
                key={variant.id}
                type="button"
                aria-pressed={selected.id === variant.id}
                onClick={() => setSelectedId(variant.id)}
              >
                {variant.label}
              </button>
            ))}
          </div>
          <dl>
            <div>
              <dt>Pathway</dt>
              <dd>{selected.pathway}</dd>
            </div>
            <div>
              <dt>Access model</dt>
              <dd>{selected.access}</dd>
            </div>
            <div>
              <dt>Flow</dt>
              <dd>{selected.productFlowFraming}</dd>
            </div>

            <div>
              <dt>Scope</dt>
              <dd>{selected.teachingBoundary}</dd>
            </div>
          </dl>
        </div>
        <div className={styles.impellaPreviewViewport} aria-hidden="true">
          {!webglReady ? (
            <div>
              <strong>{selected.label}</strong>
              <span>{selected.pathway}</span>
            </div>
          ) : (
            <CanvasErrorBoundary fallback={<div>3D preview unavailable.</div>}>
              <Canvas
                key={selected.id}
                dpr={[1, 1.5]}
                camera={{ position: camera.position, fov: camera.fov, near: 0.1, far: 20 }}
                gl={{ antialias: true, powerPreference: 'high-performance' }}
                onCreated={(root) => applyCardiacStudio(root, '#07191f')}
              >
                <CardiacLights />
                <Suspense fallback={null}>
                  <VariantModel variant={selected} />
                </Suspense>
                <OrbitControls
                  enablePan={false}
                  minDistance={camera.minDistance}
                  maxDistance={camera.maxDistance}
                  target={camera.target}
                />
              </Canvas>
            </CanvasErrorBoundary>
          )}
          <span>{selected.label}</span>
        </div>
      </div>
    </section>
  )
}
