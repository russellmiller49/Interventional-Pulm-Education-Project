'use client'

import { useThree } from '@react-three/fiber'
import { type ReactNode, Suspense, useEffect, useMemo, useState } from 'react'

import type { SceneLabel, Vec3 } from '@/features/procedure-course/stage/label'
import {
  SceneLabels,
  StageCanvas,
  StageLoading,
  StudioLight,
  usePoseFrame,
  ViewControls,
  type View,
} from '@/features/procedure-course/stage/Stage'
import { useReducedMotion } from '@/features/procedure-course/lesson/useReducedMotion'

import type { Lesion } from '../engine/lesion'
import type { Route } from '../engine/route'
import type { Energy } from '../engine/solver'
import { loadVolume } from '../engine/useZone'
import type { Solved } from '../engine/zone.worker'
import { CutBlock, OpenBlock, TargetMark, TumorMesh, ZoneMesh } from './BlockScene'
import type { Look } from './look'
import type { AblationStore, Plane } from './pose'
import { type ScanOptions, ScanPanel } from './ScanPanel'
import { Tools } from './Tools'
import { LungUniforms } from './uniforms'

const LEGEND = [
  ['Airway', '#e8d5c8'],
  ['Artery', '#d9505f'],
  ['Vein', '#5570d6'],
] as const

const VIEWS: Record<Plane, View['position']> = {
  coronal: [-0.24, 0.2, 1],
  axial: [-0.12, -1, 0.34],
  sagittal: [1, 0.22, 0.26],
}

/** Loads the block and keeps the numbers that all drawings share. */
export function useLung(lesion: Lesion, shown = true) {
  const lung = useMemo(() => new LungUniforms(), [])
  const [state, setState] = useState<'loading' | 'ready' | 'failed'>('loading')
  useEffect(() => {
    let live = true
    loadVolume().then(
      (data) => {
        if (!live) return
        lung.setVolume(data)
        setState('ready')
      },
      () => live && setState('failed'),
    )
    return () => {
      live = false
    }
  }, [lung])
  useEffect(() => () => lung.dispose(), [lung])
  lung.setLesion(lesion, shown)
  return { lung, state }
}

/** Copies the pose into the shared numbers before anything draws. */
function Conductor({
  lung,
  store,
  solved,
  energy,
}: {
  lung: LungUniforms
  store: AblationStore
  solved: Solved | null
  energy: Energy
}) {
  usePoseFrame(store, (pose) => {
    lung.setPose(pose)
    lung.setZone(solved, energy, pose.time)
  })
  const invalidate = useThree((three) => three.invalidate)
  useEffect(() => lung.onChange(() => invalidate()), [invalidate, lung])
  return null
}

export interface AblationStageProps {
  store: AblationStore
  lesion: Lesion
  route: Route
  energy: Energy
  solved: Solved | null
  look?: Look
  /** The plane in which the block is cut open. */
  plane?: Plane
  scans?: readonly Plane[]
  scanOptions?: ScanOptions
  scanScale?: number
  warmth?: boolean
  ring?: boolean
  edgeLine?: boolean
  labels?: SceneLabel[]
  label: string
  scanLabel?: string
  /** Glass airways in the open block, to show the tool inside. */
  clearAirway?: boolean
  /** Hides the tumor: an empty block. */
  bare?: boolean
  /** Leaves the 3D view out and gives the whole stage to the scan. */
  scansOnly?: boolean
  /** Ring in the 3D view where navigation expects the tumor. */
  mark?: Vec3
  /** Readings and notes over the 3D view. */
  children?: ReactNode
}

/** The lung block in 3D beside cone-beam CT views of the same tissue. */
export function AblationStage({
  store,
  lesion,
  route,
  energy,
  solved,
  look = 'cut',
  plane = 'coronal',
  scans = ['axial', 'coronal', 'sagittal'],
  scanOptions,
  scanScale,
  warmth = false,
  ring = false,
  edgeLine = true,
  labels = [],
  label,
  scanLabel = 'Scan of the same lung in three planes',
  clearAirway = false,
  bare = false,
  scansOnly = false,
  mark,
  children,
}: AblationStageProps) {
  const still = useReducedMotion()
  const { lung, state } = useLung(lesion, !bare)
  // The scan canvas can draw before the 3D canvas has run a frame.
  useEffect(() => {
    lung.setPose(store.current)
    lung.setZone(solved, energy, store.current.time)
    return store.subscribe(() => {
      lung.setPose(store.current)
      lung.setZone(solved, energy, store.current.time)
    })
  }, [energy, lung, solved, store])
  const view = useMemo<View>(
    () => ({ position: VIEWS[plane], target: [0, plane === 'axial' ? 1 : 6, 0] }),
    [plane],
  )
  const fallback = (
    <p className="grid h-full place-items-center p-8 text-center text-sm text-slate-300">
      The 3D view needs WebGL, which this browser has turned off.
    </p>
  )
  if (scansOnly)
    return (
      <div className="relative flex min-h-0 flex-1 flex-col">
        {state === 'failed' ? (
          <p className="grid h-full place-items-center p-8 text-center text-sm text-slate-300">
            The scan did not load. Reload the page to try again.
          </p>
        ) : (
          <ScanPanel
            lung={lung}
            store={store}
            planes={scans}
            options={scanOptions}
            scale={scanScale}
            loaded={state === 'ready'}
            label={scanLabel}
            className="min-h-0 flex-1"
          />
        )}
        {children}
      </div>
    )
  return (
    <div className="flex min-h-0 flex-1 flex-col md:flex-row">
      <div className="relative flex min-h-0 min-w-0 flex-1 flex-col">
        <div className="relative min-h-0 flex-1">
          {state === 'failed' ? (
            <p className="grid h-full place-items-center p-8 text-center text-sm text-slate-300">
              The lung block did not load. Reload the page to try again.
            </p>
          ) : (
            <StageCanvas
              label={label}
              still={fallback}
              className="!absolute inset-0"
              camera={{ position: [-60, 50, 250], fov: 26, near: 20, far: 900 }}
              exposure={0.92}
            >
              <StudioLight />
              <ViewControls
                view={view}
                width={92}
                height={88}
                still={still}
                minDistance={60}
                maxDistance={420}
              />
              <Conductor lung={lung} store={store} solved={solved} energy={energy} />
              {state === 'ready' ? (
                <Suspense fallback={<StageLoading text="Loading the lung" />}>
                  {look === 'cut' ? (
                    <CutBlock
                      lung={lung}
                      store={store}
                      plane={plane}
                      warmth={warmth}
                      ring={ring}
                      edgeLine={edgeLine}
                    />
                  ) : (
                    <>
                      <OpenBlock clearAirway={clearAirway} />
                      {!bare && (
                        <TumorMesh
                          lesion={lesion}
                          lung={lung}
                          store={store}
                          solved={solved}
                          painted
                        />
                      )}
                      <ZoneMesh lung={lung} store={store} solved={solved} energy={energy} />
                    </>
                  )}
                  <Tools route={route} energy={energy} store={store} lung={lung} />
                  {mark && <TargetMark at={mark} radius={lesion.radius + 1} />}
                  <SceneLabels labels={labels} />
                </Suspense>
              ) : (
                <StageLoading text="Loading the lung" />
              )}
            </StageCanvas>
          )}
          {look === 'open' && state === 'ready' && (
            <ul
              aria-label="Colors"
              className="pointer-events-none absolute bottom-2 left-3 flex gap-3 rounded-lg bg-slate-950/70 px-2.5 py-1 text-xs text-slate-200"
            >
              {LEGEND.map(([name, color]) => (
                <li key={name} className="flex items-center gap-1.5">
                  <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: color }} />
                  {name}
                </li>
              ))}
            </ul>
          )}
        </div>
        {children}
      </div>
      {scans.length > 0 && state !== 'failed' && (
        <ScanPanel
          lung={lung}
          store={store}
          planes={scans}
          options={scanOptions}
          scale={scanScale}
          loaded={state === 'ready'}
          label={scanLabel}
          className="h-[34%] shrink-0 border-t border-white/10 md:h-auto md:w-[34%] md:max-w-[21rem] md:border-l md:border-t-0"
        />
      )}
    </div>
  )
}
