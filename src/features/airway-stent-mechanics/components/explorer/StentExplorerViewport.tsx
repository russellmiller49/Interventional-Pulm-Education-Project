'use client'

import { ArrowLeft, ArrowRight, RotateCcw, RotateCw, Scan } from 'lucide-react'
import { Canvas } from '@react-three/fiber'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import * as THREE from 'three'

import { CanvasErrorBoundary } from '@/components/airway-anatomy-lesson/CanvasErrorBoundary'

import { applyStentMechanicsModifiers, getStentExplorerPose } from '../../explorer/pose'
import { StentExplorerCrossSection } from './StentExplorerCrossSection'
import {
  getStationHotspots,
  StentExplorerScene,
  type StentExplorerCameraAction,
  type StentExplorerCameraCommand,
} from './StentExplorerScene'
import type { StentExplorerVisualizationProps } from './visualizationTypes'

export type StentExplorerViewportProps = StentExplorerVisualizationProps

function supportsWebGL() {
  if (typeof document === 'undefined') return true

  try {
    const canvas = document.createElement('canvas')
    return Boolean(
      (typeof window.WebGL2RenderingContext !== 'undefined' && canvas.getContext('webgl2')) ||
      canvas.getContext('webgl') ||
      canvas.getContext('experimental-webgl'),
    )
  } catch {
    return false
  }
}

function usePrefersReducedMotion() {
  const [prefersReducedMotion, setPrefersReducedMotion] = useState(false)

  useEffect(() => {
    const mediaQuery = window.matchMedia('(prefers-reduced-motion: reduce)')
    const update = () => setPrefersReducedMotion(mediaQuery.matches)
    update()
    mediaQuery.addEventListener('change', update)
    return () => mediaQuery.removeEventListener('change', update)
  }, [])

  return prefersReducedMotion
}

function VisualizationFallback({
  reason,
  ...props
}: StentExplorerViewportProps & { reason: string }) {
  return (
    <div
      className={`min-h-[30rem] overflow-hidden rounded-2xl border border-slate-700 bg-slate-950 ${props.className ?? ''}`}
      data-testid="stent-explorer-webgl-fallback"
    >
      <div className="border-b border-slate-700 bg-slate-900 px-4 py-3 text-sm text-slate-200">
        <p className="font-semibold text-amber-200">Static visualization</p>
        <p className="mt-1 leading-5 text-slate-300">{reason}</p>
      </div>
      <StentExplorerCrossSection {...props} viewMode="cross-section" />
    </div>
  )
}

function getPhaseIndex(progress: number, phaseCount: number) {
  if (phaseCount <= 1) return 0
  const normalized = Number.isFinite(progress) ? Math.min(1, Math.max(0, progress)) : 0
  return normalized >= 1 ? phaseCount - 1 : Math.floor(normalized * phaseCount)
}

export function StentExplorerViewport(props: StentExplorerViewportProps) {
  const { onVisibilityChange } = props
  const [webglAvailable] = useState(supportsWebGL)
  const [contextLost, setContextLost] = useState(false)
  const [cameraCommand, setCameraCommand] = useState<StentExplorerCameraCommand>()
  const [visibleOnScreen, setVisibleOnScreen] = useState(true)
  const containerRef = useRef<HTMLElement>(null)
  const systemReducedMotion = usePrefersReducedMotion()
  // The shell owns any explicit learner override. Fall back to the device preference only when
  // this viewport is rendered without an explicit motion setting.
  const effectiveReducedMotion = props.reducedMotion ?? systemReducedMotion
  const crossSectionVisible = props.viewMode === 'cross-section'
  const updateRenderedScene = !crossSectionVisible && visibleOnScreen
  const renderedSceneProgress = updateRenderedScene ? props.progress : 0
  const pose = useMemo(
    () =>
      applyStentMechanicsModifiers(
        props.station.id,
        getStentExplorerPose(props.station.id, props.architectureId, renderedSceneProgress),
        props.modifiers,
      ),
    [props.architectureId, props.modifiers, props.station.id, renderedSceneProgress],
  )
  const phaseIndex = getPhaseIndex(props.progress, props.station.phases.length)
  const phase = props.station.phases[phaseIndex]
  const shouldAnimate =
    props.playing && !effectiveReducedMotion && !crossSectionVisible && visibleOnScreen
  const handleContextLost = useCallback(() => setContextLost(true), [])
  const sendCameraCommand = useCallback((action: StentExplorerCameraAction) => {
    setCameraCommand((current) => ({ action, id: (current?.id ?? 0) + 1 }))
  }, [])
  const hotspots = getStationHotspots(props.station, props.architectureId)

  useEffect(() => {
    const element = containerRef.current
    if (!element || typeof IntersectionObserver === 'undefined') {
      onVisibilityChange?.(true)
      return
    }

    const observer = new IntersectionObserver(
      ([entry]) => {
        const visible = entry.isIntersecting
        setVisibleOnScreen(visible)
        onVisibilityChange?.(visible)
      },
      { rootMargin: '120px 0px', threshold: 0.01 },
    )
    observer.observe(element)
    return () => {
      observer.disconnect()
      onVisibilityChange?.(false)
    }
  }, [onVisibilityChange])

  if (!webglAvailable || contextLost) {
    return (
      <VisualizationFallback
        {...props}
        reason={
          contextLost
            ? 'The WebGL context was lost. The synchronized cross-section and full text equivalent remain available.'
            : 'WebGL is unavailable in this browser. The synchronized cross-section and full text equivalent remain available.'
        }
      />
    )
  }

  return (
    <section
      ref={containerRef}
      aria-label={`${props.station.title} visualization`}
      className={`relative min-h-[30rem] overflow-hidden rounded-2xl border border-slate-700 bg-slate-950 shadow-2xl ${props.className ?? ''}`}
      style={{
        background:
          props.viewMode === 'endoscopic'
            ? 'radial-gradient(closest-side, #150f19, #030611)'
            : 'radial-gradient(ellipse at 48% 42%, #1e4256 0%, #10263a 42%, #061321 78%, #040e1b)',
      }}
      data-testid="stent-explorer-viewport"
    >
      <p className="sr-only" aria-atomic="true" aria-live="polite" role="status">
        {effectiveReducedMotion && props.playing
          ? `Reduced motion is active. ${props.station.reducedMotionSummary}`
          : `${phase?.label ?? props.station.shortLabel}. ${phase?.textEquivalent ?? props.station.reducedMotionSummary}`}
      </p>

      <div
        aria-hidden={crossSectionVisible}
        className={`absolute inset-0 transition-opacity duration-200 ${crossSectionVisible ? 'pointer-events-none invisible opacity-0' : 'visible opacity-100'}`}
      >
        <CanvasErrorBoundary
          fallback={
            <VisualizationFallback
              {...props}
              reason="The 3D renderer could not start. The synchronized cross-section and full text equivalent remain available."
            />
          }
        >
          <Canvas
            aria-label={`Interactive qualitative 3D model for ${props.station.title}`}
            camera={{ far: 100, fov: 38, near: 0.02, position: [7.2, 3.25, 7.5] }}
            dpr={[1, 2]}
            frameloop={shouldAnimate ? 'always' : 'demand'}
            shadows="soft"
            gl={{ alpha: true, antialias: true, powerPreference: 'high-performance' }}
            onCreated={({ gl }) => {
              gl.localClippingEnabled = true
              gl.outputColorSpace = THREE.SRGBColorSpace
              gl.toneMapping = THREE.ACESFilmicToneMapping
              gl.toneMappingExposure = 0.94
            }}
          >
            <StentExplorerScene
              architectureId={props.architectureId}
              cameraCommand={cameraCommand}
              modifiers={props.modifiers}
              onContextLost={handleContextLost}
              progress={renderedSceneProgress}
              pose={pose}
              showHotspots={props.showHotspots}
              station={props.station}
              viewMode={props.viewMode}
            />
          </Canvas>
        </CanvasErrorBoundary>
      </div>

      <div
        aria-hidden={!crossSectionVisible}
        className={`absolute inset-0 transition-opacity duration-200 ${crossSectionVisible ? 'visible opacity-100' : 'pointer-events-none invisible opacity-0'}`}
      >
        {crossSectionVisible && <StentExplorerCrossSection {...props} />}
      </div>

      {!crossSectionVisible ? (
        <>
          <div className="pointer-events-none absolute z-[2] left-3 top-3 max-w-[78%] text-white drop-shadow-lg sm:left-5 sm:top-5">
            <p className="flex items-center gap-2 text-[10px] font-semibold uppercase tracking-[0.14em] text-cyan-200">
              <span className="text-amber-200">Not to scale</span>
              <span className="text-slate-400">/</span>
              {phaseIndex + 1} of {props.station.phases.length}
            </p>
            <p className="mt-1 hidden text-sm font-semibold sm:block">
              {phase?.label ?? props.station.shortLabel}
            </p>
          </div>
          {props.viewMode === 'endoscopic' ? (
            <div className="pointer-events-none absolute inset-0 flex items-end justify-center bg-[radial-gradient(circle_closest-side,transparent_55%,rgba(0,4,10,.5)_91%,#020711_106%)] p-4 text-xs text-slate-200">
              Fixed endoscopic-style camera · illustrative view
            </div>
          ) : (
            <>
              <div className="pointer-events-none absolute bottom-5 right-5 hidden text-[11px] text-slate-300 sm:block">
                Drag to orbit or pan · scroll or pinch to zoom
              </div>
              <div
                className="absolute bottom-3 left-3 z-10 flex rounded-xl border border-white/15 bg-slate-950/70 p-1 backdrop-blur"
                role="group"
                aria-label="Keyboard-accessible 3D camera controls"
              >
                {(
                  [
                    ['orbit-left', 'Orbit left', RotateCcw],
                    ['orbit-right', 'Orbit right', RotateCw],
                    ['pan-left', 'Pan left', ArrowLeft],
                    ['pan-right', 'Pan right', ArrowRight],
                    ['reset', 'Reset camera', Scan],
                  ] as const
                ).map(([action, label, Icon]) => (
                  <button
                    key={action}
                    type="button"
                    aria-label={label}
                    title={label}
                    onClick={() => sendCameraCommand(action)}
                    className="inline-flex h-9 min-w-9 items-center justify-center gap-1.5 rounded-lg px-2 text-[11px] font-semibold text-slate-200 hover:bg-white/15 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-300"
                  >
                    <Icon className="h-4 w-4" aria-hidden />
                    {action === 'reset' && <span className="hidden sm:inline">{label}</span>}
                  </button>
                ))}
              </div>
            </>
          )}
          {props.showHotspots ? (
            <ol className="sr-only" aria-label="Visible 3D inspection hotspots">
              {hotspots.map((hotspot, index) => (
                <li key={hotspot.id}>
                  {index + 1}. {hotspot.label}: {hotspot.description}
                </li>
              ))}
            </ol>
          ) : null}
        </>
      ) : null}
    </section>
  )
}
