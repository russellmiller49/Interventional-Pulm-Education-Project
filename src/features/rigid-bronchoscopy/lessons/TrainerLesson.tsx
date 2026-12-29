'use client'

import { Check as CheckIcon, Circle, Lightbulb, RotateCcw, Wind } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'

import { cn } from '@/lib/cn'
import { ControlBar, Slider, StageButton } from '@/features/procedure-course/lesson/controls'
import { LessonFrame } from '@/features/procedure-course/lesson/LessonFrame'
import { useReducedMotion } from '@/features/procedure-course/lesson/useReducedMotion'

import { rigidCourse } from '../course/course'
import { connections, faults, hints, landmarkNames } from '../course/trainer'
import { rigidStore } from '../scene/pose'
import { CutawayScene, TelescopeFrame } from '../scene/Stage'
import {
  connect,
  type Connection,
  epiglottisPose,
  type Hands,
  LIMITS,
  move,
  nextMove,
  START,
  tipOfHands,
  type Trainer,
} from '../sim/trainer'
import { OnTheLeftHead, TwoViews, ViewNote } from './TwoViews'

const poseOf = (state: Trainer) => ({
  head: 1,
  jaw: 1.15,
  guard: 1,
  barrel: 1,
  optic: 11,
  depth: state.hands.depth,
  angle: state.hands.angle,
  roll: state.hands.roll,
  rise: state.hands.lift,
  epiglottis: epiglottisPose(state),
  over: state.epiglottis === 'over' ? 1 : 0,
})

const clock = (roll: number) => {
  const hour = Math.round((((roll % 360) + 360) % 360) / 30) || 12
  return `${hour} o’clock`
}

export function TrainerLesson() {
  const still = useReducedMotion()
  const [state, setState] = useState(START)
  const [hint, setHint] = useState(false)
  const [result, setResult] = useState<Connection>()
  const store = useMemo(() => rigidStore(poseOf(START)), [])
  useEffect(() => store.set({ ...store.current, ...poseOf(state) }), [state, store])

  const { hands, fault, seen, contacts } = state
  const [y] = tipOfHands(hands)
  const look = y > 70 ? 'throat' : y > 10 ? 'larynx' : 'trachea'
  const change = (part: Partial<Hands>) => {
    setState((now) => move(now, part))
    setHint(false)
    setResult(undefined)
  }
  const touched = Object.values(contacts).reduce((sum, n) => sum + (n ?? 0), 0)
  const done = result === 'both-lungs'

  return (
    <LessonFrame
      course={rigidCourse}
      id="your-hands"
      stage={
        <>
          <TwoViews
            scene={
              <>
                <CutawayScene store={store} view={look} still={still} />
                <OnTheLeftHead />
                <div aria-live="polite" className="absolute inset-x-3 top-3 max-w-xl space-y-2">
                  {fault && (
                    <p className="rounded-xl border border-rose-300/50 bg-rose-950/90 px-3 py-2 text-sm leading-5 text-rose-50">
                      <strong className="block">{faults[fault].title}</strong>
                      {faults[fault].fix}
                    </p>
                  )}
                  {result && (
                    <p
                      className={cn(
                        'rounded-xl border px-3 py-2 text-sm leading-5',
                        done
                          ? 'border-emerald-300/50 bg-emerald-950/90 text-emerald-50'
                          : 'border-rose-300/50 bg-rose-950/90 text-rose-50',
                      )}
                    >
                      <strong className="block">{connections[result].title}</strong>
                      {connections[result].text}
                    </p>
                  )}
                  {hint && !result && (
                    <p className="rounded-xl border border-cyan-300/50 bg-slate-950/90 px-3 py-2 text-sm leading-5">
                      <strong className="block text-cyan-200">Next move</strong>
                      {hints[nextMove(state)]}
                    </p>
                  )}
                </div>
              </>
            }
            telescope={<TelescopeFrame store={store} />}
          >
            <ViewNote title="Seen so far">
              <span className="sr-only">
                {seen.length} of {landmarkNames.length} landmarks
              </span>
            </ViewNote>
            <ul className="!mt-1 space-y-1 text-sm">
              {landmarkNames.map(({ id, name }) => {
                const found = seen.includes(id)
                return (
                  <li
                    key={id}
                    className={cn('flex items-center gap-2', !found && 'text-slate-400')}
                  >
                    {found ? (
                      <CheckIcon className="h-4 w-4 text-emerald-300" aria-label="Seen" />
                    ) : (
                      <Circle className="h-4 w-4" aria-label="Not yet" />
                    )}
                    {name}
                  </li>
                )
              })}
            </ul>
            <p className="text-sm text-slate-300">
              Contacts: <strong className="tabular-nums text-white">{touched}</strong>
            </p>
          </TwoViews>
          <ControlBar>
            <div className="grid grid-cols-2 gap-x-6 gap-y-1 xl:grid-cols-4">
              <Slider
                label="Depth"
                {...LIMITS.depth}
                value={hands.depth}
                text={`${(hands.depth / 10).toFixed(1)} cm past the teeth`}
                onChange={(depth) => change({ depth })}
              />
              <Slider
                label="Handle"
                min={-LIMITS.angle.max}
                max={-LIMITS.angle.min}
                step={LIMITS.angle.step}
                value={-hands.angle}
                text={hands.angle > 70 ? 'Upright' : `${Math.round(hands.angle)}° off the trachea`}
                onChange={(angle) => change({ angle: -angle })}
              />
              <Slider
                label="Lip"
                {...LIMITS.roll}
                value={hands.roll}
                text={clock(hands.roll)}
                onChange={(roll) => change({ roll })}
              />
              <Slider
                label="Lift"
                {...LIMITS.lift}
                value={hands.lift}
                text={hands.lift === 0 ? 'None' : `${hands.lift} mm forward`}
                onChange={(lift) => change({ lift })}
              />
            </div>
            <div className="mt-2 flex flex-wrap gap-2">
              <StageButton
                strong={y < 12}
                onClick={() => {
                  setHint(false)
                  setResult(connect(state))
                }}
              >
                <Wind className="h-4 w-4" aria-hidden />
                Connect and ventilate
              </StageButton>
              <StageButton pressed={hint} onClick={() => setHint(!hint)}>
                <Lightbulb className="h-4 w-4" aria-hidden />
                What next?
              </StageButton>
              <StageButton
                onClick={() => {
                  setState(START)
                  setHint(false)
                  setResult(undefined)
                }}
              >
                <RotateCcw className="h-4 w-4" aria-hidden />
                Start again
              </StageButton>
            </div>
          </ControlBar>
        </>
      }
    >
      <p>
        Take the barrel from the lips to the lower trachea and ventilate. Move one thing at a time
        and watch both pictures.
      </p>
      <h2>Your four movements</h2>
      <ul>
        <li>
          <strong>Depth</strong> moves the barrel in and out over your thumb.
        </li>
        <li>
          <strong>Handle</strong> swings the barrel from upright to level with the trachea.
        </li>
        <li>
          <strong>Lip</strong> turns the barrel about its own axis.
        </li>
        <li>
          <strong>Lift</strong> raises the whole barrel toward the ceiling.
        </li>
      </ul>
      <h2>Try to</h2>
      <ul>
        <li>see every landmark before you pass it</li>
        <li>touch nothing</li>
        <li>arrive with the side holes below the cords</li>
      </ul>
      {done && (
        <section
          aria-label="Your pass"
          className="space-y-2 rounded-xl border border-emerald-500/40 bg-emerald-500/10 p-4"
        >
          <h2 className="!mt-0">Your pass</h2>
          <p>
            {touched === 0
              ? 'No contact from lips to trachea.'
              : `${touched} ${touched === 1 ? 'contact' : 'contacts'} on the way:`}
          </p>
          {touched > 0 && (
            <ul>
              {(Object.keys(contacts) as (keyof typeof contacts)[]).map((id) => (
                <li key={id}>
                  <strong>{faults[id].title}.</strong> {faults[id].lesson}
                </li>
              ))}
            </ul>
          )}
          <p>
            {touched === 0
              ? 'Now do it again without the hints, and look only at the telescope.'
              : 'Start again and pass that point more slowly.'}
          </p>
        </section>
      )}
      <h2>How long it takes to learn</h2>
      <p>
        Twelve fellows reached the target score after 5 to 24 procedures, with a median of 15.
        Intubating in under a minute and at the first attempt came last.
      </p>
    </LessonFrame>
  )
}
