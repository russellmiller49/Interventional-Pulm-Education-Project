'use client'

import { useRef, useState } from 'react'
import {
  ChevronLeft,
  ChevronRight,
  Expand,
  Eye,
  EyeOff,
  Minus,
  Pause,
  Play,
  Plus,
  RotateCcw,
  Scan,
} from 'lucide-react'

import { Button } from '@/components/ui/button'
import {
  getTracheostomyPart,
  tracheostomyModelParts,
  tracheostomyPartColors,
  type TracheostomyPartId,
  type TracheostomySetupMode,
} from '@/features/tracheostomy/content/modelParts'
import { cn } from '@/lib/cn'

import { Airway } from '../scene/Airway'
import { Studio, type CameraAction } from '../scene/Studio'
import { Labels } from '../scene/Labels'
import { Tube } from '../scene/Tube'
import { useReducedMotion } from '../scene/useReducedMotion'

type CuffState = 'inflated' | 'deflated'

function TextFallback() {
  return (
    <div className="flex h-full min-h-[430px] items-center justify-center p-8 text-center text-sm leading-6 text-slate-300">
      The interactive 3D view is unavailable. Use the component selector and complete text
      descriptions beside the viewer; the Practice section also includes a keyboard-accessible tube
      labeling diagram.
    </div>
  )
}

export function Tracheostomy3DLab() {
  const reduceMotion = useReducedMotion()
  const [selected, setSelected] = useState<TracheostomyPartId>('whole')
  const [setupMode, setSetupMode] = useState<TracheostomySetupMode>('in-use')
  const [cuffState, setCuffState] = useState<CuffState>('inflated')
  const [exploded, setExploded] = useState(false)
  const [rotating, setRotating] = useState(true)
  const [showAnatomy, setShowAnatomy] = useState(true)
  const [showLabels, setShowLabels] = useState(true)
  const [action, setAction] = useState<CameraAction>()
  const anatomyBeforeExplode = useRef(true)
  const active = getTracheostomyPart(selected)
  const effectiveRotating = rotating && !reduceMotion

  function assembleFromExplodedView() {
    if (exploded) setShowAnatomy(anatomyBeforeExplode.current)
    setExploded(false)
  }

  function changeSetupMode(next: TracheostomySetupMode) {
    setRotating(false)
    setSetupMode(next)
    assembleFromExplodedView()
    if (next === 'insertion') {
      setCuffState('deflated')
      setSelected('obturator')
    } else if (selected === 'obturator') {
      setSelected('whole')
    }
  }

  function selectPart(partId: TracheostomyPartId) {
    setRotating(false)
    setSelected(partId)
    if (partId === 'obturator') {
      setSetupMode('insertion')
      setCuffState('deflated')
      assembleFromExplodedView()
    } else if (partId === 'inner-cannula') {
      setSetupMode('in-use')
      assembleFromExplodedView()
    }
  }

  function resetLesson() {
    setSelected('whole')
    setSetupMode('in-use')
    setCuffState('inflated')
    setExploded(false)
    setShowLabels(true)
    setRotating(!reduceMotion)
    setShowAnatomy(true)
    anatomyBeforeExplode.current = true
    setAction({ type: 'reset' })
  }

  return (
    <section className="rounded-3xl border border-slate-700/70 bg-slate-950 text-white shadow-xl">
      <div className="grid items-start lg:grid-cols-[minmax(0,1.35fr)_minmax(300px,0.65fr)]">
        <div className="relative flex h-[570px] flex-col overflow-hidden rounded-t-3xl border-b border-slate-700/70 lg:sticky lg:top-24 lg:h-[calc(100vh-7rem)] lg:max-h-[760px] lg:min-h-[630px] lg:rounded-l-3xl lg:rounded-tr-none lg:border-b-0 lg:border-r">
          <p className="sr-only" role="status" aria-live="polite">
            Interactive segmented tracheostomy model.{' '}
            {showAnatomy && 'The tube enters between intact tracheal rings 2 and 3. '}
            Current setup:{' '}
            {setupMode === 'insertion'
              ? 'insertion setup, not ventilatable, obturator installed'
              : 'in-use setup, inner cannula installed'}
            . Cuff {cuffState}. {exploded ? 'Removable parts are exploded.' : 'Tube is assembled.'}
          </p>
          <div className="flex items-center justify-between gap-2 border-b border-white/10 bg-slate-900/70 px-4 py-3">
            <div>
              <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-cyan-300">
                Tube anatomy
              </p>
              <p className="text-sm font-medium">
                {exploded ? 'Exploded view' : active.shortLabel}
              </p>
            </div>
            <div className="flex gap-2">
              <Button
                type="button"
                size="sm"
                variant="outline"
                aria-pressed={showLabels}
                onClick={() => setShowLabels(!showLabels)}
                className="hidden border-white/25 bg-slate-950/75 text-white hover:bg-white/10 sm:flex"
              >
                {showLabels ? 'Hide labels' : 'Show labels'}
              </Button>
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={() => setShowAnatomy((value) => !value)}
                aria-pressed={showAnatomy}
                disabled={exploded}
                className="gap-2 border-white/25 bg-slate-950/75 text-white hover:bg-white/10"
              >
                {showAnatomy ? (
                  <EyeOff className="h-4 w-4" aria-hidden />
                ) : (
                  <Eye className="h-4 w-4" aria-hidden />
                )}
                {showAnatomy ? 'Hide anatomy' : 'Show anatomy'}
              </Button>
            </div>
          </div>
          <div className="relative min-h-0 flex-1" data-testid="trach-structure">
            <Studio
              anatomy={showAnatomy}
              exploded={exploded}
              running={effectiveRotating}
              onOrbit={() => setRotating(false)}
              action={action}
              fallback={<TextFallback />}
            >
              {showAnatomy && <Airway cut={false} />}
              <Tube
                inflated={cuffState === 'inflated'}
                exploded={exploded}
                onSelect={selectPart}
                reducedMotion={reduceMotion}
                selected={selected}
                setupMode={setupMode}
              />
              {showLabels && (
                <Labels
                  inflated={cuffState === 'inflated'}
                  exploded={exploded}
                  obturator={setupMode === 'insertion'}
                />
              )}
            </Studio>
            <div
              className={cn(
                'absolute z-[2] right-2 top-2 flex rounded-xl border border-white/15 bg-slate-950/60 p-1',
                exploded ? 'sm:flex-col' : 'flex-col',
              )}
              role="group"
              aria-label="3D camera"
            >
              {(
                [
                  ['left', 'Orbit left', ChevronLeft],
                  ['right', 'Orbit right', ChevronRight],
                  ['closer', 'Zoom in', Plus],
                  ['farther', 'Zoom out', Minus],
                  ['reset', 'Reset camera', Scan],
                ] as const
              ).map(([type, label, Icon]) => (
                <button
                  key={type}
                  type="button"
                  aria-label={label}
                  title={label}
                  onClick={() => {
                    setRotating(false)
                    setAction({ type })
                  }}
                  className="rounded-lg p-2 text-slate-200 hover:bg-white/10 focus-visible:ring-2 focus-visible:ring-cyan-300"
                >
                  <Icon size={16} aria-hidden />
                </button>
              ))}
            </div>
          </div>
          <div className="border-t border-white/10 px-4 py-3">
            <p className="mb-3 flex flex-wrap justify-between gap-1 text-[11px] text-slate-300">
              <span>Drag to rotate · scroll or pinch to zoom</span>
              <span>Flange anterior · cranial ↑ · caudal ↓</span>
            </p>
            <div className="flex flex-wrap gap-2">
              <Button
                type="button"
                size="sm"
                variant="secondary"
                onClick={() => {
                  if (exploded) assembleFromExplodedView()
                  else {
                    anatomyBeforeExplode.current = showAnatomy
                    setShowAnatomy(false)
                    setExploded(true)
                  }
                  setRotating(false)
                }}
                aria-pressed={exploded}
                className="gap-2 bg-white/90 text-slate-950 hover:bg-white"
              >
                <Expand className="h-4 w-4" aria-hidden />
                {exploded ? 'Reassemble tube' : 'Explode removable parts'}
              </Button>
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={() => setRotating((value) => !value)}
                aria-pressed={effectiveRotating}
                disabled={reduceMotion}
                title={reduceMotion ? 'Disabled by reduced-motion preference' : undefined}
                className="gap-2 border-white/30 bg-slate-950/70 text-white hover:bg-white/10 disabled:text-slate-500"
              >
                {effectiveRotating ? (
                  <Pause className="h-4 w-4" aria-hidden />
                ) : (
                  <Play className="h-4 w-4" aria-hidden />
                )}
                {effectiveRotating ? 'Pause rotation' : 'Auto rotate'}
              </Button>
              <Button
                type="button"
                size="sm"
                variant="ghost"
                onClick={resetLesson}
                className="gap-2 text-slate-200 hover:bg-white/10 hover:text-white"
              >
                <RotateCcw className="h-4 w-4" aria-hidden />
                Reset lesson
              </Button>
            </div>
          </div>
        </div>
        <div className="space-y-6 p-5 md:p-7">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.16em] text-cyan-300">
              Structure explorer
            </p>
            <h2 className="mt-2 text-2xl font-semibold">See what stays—and what comes out</h2>
            <p className="mt-2 text-sm leading-6 text-slate-300">
              The fixed outer assembly remains connected. Explode the view to withdraw the two
              removable pieces, then select any structure to isolate it in context.
            </p>
          </div>

          <div className="rounded-2xl border border-slate-700 bg-slate-900/70 p-4">
            <div className="flex items-center justify-between gap-3">
              <p className="text-xs font-semibold uppercase tracking-[0.14em] text-slate-300">
                Functional setup
              </p>
              <span
                role="status"
                aria-live="polite"
                className={cn(
                  'rounded-full px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wide',
                  setupMode === 'insertion'
                    ? 'bg-amber-400/15 text-amber-200'
                    : 'bg-emerald-400/15 text-emerald-200',
                )}
              >
                {setupMode === 'insertion' ? 'Not ventilatable' : 'In-use setup'}
              </span>
            </div>
            <div className="mt-3 grid grid-cols-2 gap-2" role="group" aria-label="Tube setup">
              <button
                type="button"
                onClick={() => changeSetupMode('in-use')}
                aria-pressed={setupMode === 'in-use'}
                className={cn(
                  'rounded-xl border px-3 py-2.5 text-left text-xs font-medium transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-300',
                  setupMode === 'in-use'
                    ? 'border-emerald-300 bg-emerald-300/10 text-emerald-100'
                    : 'border-slate-700 text-slate-300 hover:border-slate-500 hover:text-white',
                )}
              >
                Inner cannula in
              </button>
              <button
                type="button"
                onClick={() => changeSetupMode('insertion')}
                aria-pressed={setupMode === 'insertion'}
                className={cn(
                  'rounded-xl border px-3 py-2.5 text-left text-xs font-medium transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-300',
                  setupMode === 'insertion'
                    ? 'border-amber-300 bg-amber-300/10 text-amber-100'
                    : 'border-slate-700 text-slate-300 hover:border-slate-500 hover:text-white',
                )}
              >
                Obturator in
              </button>
            </div>
            <div className="mt-3 flex items-center justify-between gap-3 border-t border-slate-700 pt-3">
              <div>
                <p className="text-xs font-semibold text-white">
                  Cuff {cuffState === 'inflated' ? 'inflated' : 'deflated'}
                </p>
                <p className="mt-1 text-[11px] text-slate-400">
                  {setupMode === 'insertion'
                    ? 'Locked deflated for insertion'
                    : 'Animate radial inflation state'}
                </p>
              </div>
              <Button
                type="button"
                size="sm"
                variant="outline"
                disabled={setupMode === 'insertion'}
                onClick={() => {
                  setRotating(false)
                  setCuffState((value) => (value === 'inflated' ? 'deflated' : 'inflated'))
                  setSelected('cuff')
                }}
                className="border-cyan-300/30 bg-cyan-300/5 text-cyan-100 hover:bg-cyan-300/10"
              >
                {cuffState === 'inflated' ? 'Deflate cuff' : 'Inflate cuff'}
              </Button>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2" role="group" aria-label="Tube components">
            {tracheostomyModelParts.map((part) => (
              <button
                key={part.id}
                type="button"
                onClick={() => selectPart(part.id)}
                aria-pressed={selected === part.id}
                className={cn(
                  'rounded-xl border px-3 py-2.5 text-left text-xs font-medium transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-300',
                  selected === part.id
                    ? 'border-cyan-300 bg-cyan-300/15 text-cyan-100'
                    : 'border-slate-700 bg-slate-900/70 text-slate-300 hover:border-slate-500 hover:text-white',
                )}
              >
                {part.shortLabel}
              </button>
            ))}
          </div>

          <div
            className="rounded-2xl border border-slate-700 bg-slate-900/70 p-4"
            aria-live="polite"
          >
            <div className="flex items-center gap-2">
              <span
                className="h-2.5 w-2.5 rounded-full"
                style={{ backgroundColor: tracheostomyPartColors[active.id] }}
                aria-hidden
              />
              <h3 className="text-sm font-semibold text-white">{active.label}</h3>
            </div>
            <p className="mt-3 text-sm leading-6 text-slate-300">{active.description}</p>
            {active.safety ? (
              <p className="mt-3 rounded-xl border border-amber-400/30 bg-amber-400/10 px-3 py-2 text-xs leading-5 text-amber-100">
                <span className="font-semibold">Safety cue:</span> {active.safety}
              </p>
            ) : null}
          </div>

          {exploded ? (
            <p className="rounded-xl border border-cyan-300/20 bg-cyan-300/5 px-3 py-2 text-xs leading-5 text-cyan-100">
              Exploded view is schematic: the flange, connector, cuff, and pilot system remain
              attached to the outer assembly. The inner cannula and obturator are shown parked
              outside; only the selected functional setup is installed when reassembled.
            </p>
          ) : null}
        </div>
      </div>
    </section>
  )
}
