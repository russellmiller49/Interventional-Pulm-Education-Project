'use client'

import {
  ChevronLeft,
  ChevronRight,
  Expand,
  Minus,
  Pause,
  Play,
  Plus,
  Scan,
  type LucideIcon,
} from 'lucide-react'
import { useRef, useState } from 'react'

import { cn } from '@/lib/cn'

import {
  getTracheostomyPart,
  tracheostomyModelParts,
  tracheostomyPartColors,
  type TracheostomyPartId,
  type TracheostomySetupMode,
} from '../content/modelParts'
import { Airway } from '../scene/Airway'
import { Labels } from '../scene/Labels'
import { Studio, type CameraAction } from '../scene/Studio'
import { Tube } from '../scene/Tube'
import { useReducedMotion } from '../scene/useReducedMotion'
import { Check } from './Check'
import { ControlBar, Segmented, StageButton } from './controls'
import { LessonFrame } from './LessonFrame'

const CAMERA: [CameraAction['type'], string, LucideIcon][] = [
  ['left', 'Orbit left', ChevronLeft],
  ['right', 'Orbit right', ChevronRight],
  ['closer', 'Zoom in', Plus],
  ['farther', 'Zoom out', Minus],
  ['reset', 'Reset camera', Scan],
]

export function TubeLesson() {
  const still = useReducedMotion()
  const [selected, setSelected] = useState<TracheostomyPartId>('whole')
  const [setup, setSetup] = useState<TracheostomySetupMode>('in-use')
  const [inflated, setInflated] = useState(true)
  const [apart, setApart] = useState(false)
  const [rotating, setRotating] = useState(true)
  const [anatomy, setAnatomy] = useState(true)
  const [labels, setLabels] = useState(true)
  const [action, setAction] = useState<CameraAction>()
  const hadAnatomy = useRef(true)
  const part = getTracheostomyPart(selected)
  const inserting = setup === 'insertion'

  function assemble() {
    if (apart) setAnatomy(hadAnatomy.current)
    setApart(false)
  }
  function changeSetup(next: TracheostomySetupMode) {
    setRotating(false)
    setSetup(next)
    assemble()
    if (next === 'insertion') {
      setInflated(false)
      setSelected('obturator')
    } else if (selected === 'obturator') setSelected('whole')
  }
  function select(id: TracheostomyPartId) {
    setRotating(false)
    setSelected(id)
    if (id === 'obturator') changeSetup('insertion')
    else if (id === 'inner-cannula' && inserting) changeSetup('in-use')
    setSelected(id)
  }

  return (
    <LessonFrame
      id="tube"
      stage={
        <>
          <div className="relative min-h-0 flex-1" data-testid="trach-structure">
            <p className="sr-only" role="status">
              {anatomy && 'The tube enters between intact tracheal rings 2 and 3. '}
              {inserting ? 'Obturator in, no path for gas.' : 'Inner cannula in.'} Cuff{' '}
              {inflated ? 'inflated' : 'deflated'}. {apart ? 'Removable parts are out.' : ''}
            </p>
            <Studio
              anatomy={anatomy}
              exploded={apart}
              running={rotating && !still}
              onOrbit={() => setRotating(false)}
              action={action}
              fallback={
                <p className="flex h-full items-center justify-center p-8 text-center text-sm leading-6 text-slate-300">
                  The 3D view is unavailable in this browser. Every part is described in the text.
                </p>
              }
            >
              {anatomy && <Airway cut={false} />}
              <Tube
                inflated={inflated}
                exploded={apart}
                onSelect={select}
                reducedMotion={still}
                selected={selected}
                setupMode={setup}
              />
              {labels && <Labels inflated={inflated} exploded={apart} obturator={inserting} />}
            </Studio>
            <div
              className="absolute right-2 top-2 z-[2] flex flex-col rounded-xl border border-white/15 bg-slate-950/60 p-1"
              role="group"
              aria-label="Camera"
            >
              {CAMERA.map(([type, label, Icon]) => (
                <button
                  key={type}
                  type="button"
                  aria-label={label}
                  title={label}
                  onClick={() => {
                    setRotating(false)
                    setAction({ type })
                  }}
                  className="rounded-lg p-2 text-slate-200 hover:bg-white/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-300"
                >
                  <Icon size={16} aria-hidden />
                </button>
              ))}
            </div>
            {inserting && (
              <p className="absolute left-3 top-3 z-[2] rounded-lg bg-amber-400 px-3 py-1.5 text-sm font-semibold text-slate-950">
                Obturator in: no gas can pass
              </p>
            )}
          </div>
          <ControlBar className="flex flex-wrap items-center gap-2">
            <Segmented
              label="Inside the tube"
              value={setup}
              options={[
                { id: 'in-use', label: 'Inner cannula in' },
                { id: 'insertion', label: 'Obturator in' },
              ]}
              onChange={changeSetup}
            />
            {!inserting && (
              <StageButton
                onClick={() => {
                  setRotating(false)
                  setInflated(!inflated)
                  setSelected('cuff')
                }}
              >
                {inflated ? 'Deflate cuff' : 'Inflate cuff'}
              </StageButton>
            )}
            <StageButton
              strong
              pressed={apart}
              onClick={() => {
                setRotating(false)
                if (apart) assemble()
                else {
                  hadAnatomy.current = anatomy
                  setAnatomy(false)
                  setApart(true)
                }
              }}
            >
              <Expand className="h-4 w-4" aria-hidden />
              {apart ? 'Put it together' : 'Take it apart'}
            </StageButton>
            {!apart && (
              <StageButton pressed={anatomy} onClick={() => setAnatomy(!anatomy)}>
                Neck
              </StageButton>
            )}
            <StageButton pressed={labels} onClick={() => setLabels(!labels)}>
              Labels
            </StageButton>
            {!still && (
              <StageButton pressed={rotating} onClick={() => setRotating(!rotating)}>
                {rotating ? (
                  <Pause className="h-4 w-4" aria-hidden />
                ) : (
                  <Play className="h-4 w-4" aria-hidden />
                )}
                Turn
              </StageButton>
            )}
          </ControlBar>
        </>
      }
    >
      <p>
        The tube passes between two intact rings, turns down the trachea and is held at the skin by
        its flange. Only two parts come out: the inner cannula and the obturator.
      </p>
      <div role="group" aria-label="Tube parts" className="grid grid-cols-2 gap-1.5">
        {tracheostomyModelParts.map(({ id, shortLabel }) => (
          <button
            key={id}
            type="button"
            aria-pressed={selected === id}
            onClick={() => select(id)}
            className={cn(
              'flex items-center gap-2 rounded-lg border px-3 py-1.5 text-left text-sm font-medium focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
              selected === id
                ? 'border-primary bg-primary/10'
                : 'border-border hover:border-primary/50',
            )}
          >
            <span
              className="h-2.5 w-2.5 shrink-0 rounded-full ring-1 ring-slate-400"
              style={{ backgroundColor: tracheostomyPartColors[id] }}
              aria-hidden
            />
            {shortLabel}
          </button>
        ))}
      </div>
      <div aria-live="polite" className="rounded-xl border border-primary/30 bg-primary/5 p-4">
        <h2>{part.label}</h2>
        <p className="text-sm leading-6">{part.description}</p>
        {part.safety && (
          <p className="mt-2 text-sm font-medium leading-6 text-rose-700 dark:text-rose-300">
            {part.safety}
          </p>
        )}
      </div>
      <h2>Choosing a tube</h2>
      <ul>
        <li>
          <strong>Size on the box is not a standard.</strong> Compare inner diameter, outer diameter
          and length. An inner cannula narrows the lumen further.
        </li>
        <li>
          <strong>Deep neck:</strong> extra length before the bend, or an adjustable flange.
        </li>
        <li>
          <strong>Tracheomalacia or a stenosis further down:</strong> extra length after the bend.
        </li>
        <li>
          <strong>Leaving the ICU with thick secretions:</strong> a removable inner cannula.
        </li>
      </ul>
      <Check
        prompt="A ventilated patient’s peak pressure climbs and a suction catheter stops at 6 cm. The tube has an inner cannula. What do you do first?"
        options={[
          {
            text: 'Take out the inner cannula and pass the catheter again',
            why: 'Dried secretions collect in the inner cannula. Taking it out clears the blockage and leaves the airway in place. Some tubes need a spare inserted before the circuit fits.',
          },
          {
            text: 'Deflate the cuff so that gas can pass around the tube',
            why: 'That comes later, if the tube still does not pass a catheter. It costs you the seal and leaves the plug where it is.',
          },
          {
            text: 'Exchange the whole tube over a catheter',
            why: 'A catheter will not pass a blocked lumen, and you have not yet tried the part that is made to come out.',
          },
          {
            text: 'Push the catheter harder to break up the plug',
            why: 'That packs the plug into the tip.',
          },
        ]}
        answer={0}
      />
    </LessonFrame>
  )
}
