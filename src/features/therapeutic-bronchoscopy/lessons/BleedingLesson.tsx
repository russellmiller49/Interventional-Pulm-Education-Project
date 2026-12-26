import { useEffect, useRef, useState } from 'react'

import { Check } from '@/features/procedure-course/lesson/Check'
import { ControlBar, Segmented, StageButton } from '@/features/procedure-course/lesson/controls'
import { LessonFrame } from '@/features/procedure-course/lesson/LessonFrame'
import { useReducedMotion } from '@/features/procedure-course/lesson/useReducedMotion'
import { cn } from '@/lib/cn'

import { BloodPool } from '../airway/BloodPool'
import { Saline } from '../airway/FireParts'
import { BleedScene } from '../chest/BleedScene'
import { type Flood, flow, freshFlood, type Isolation, type Position } from '../chest/flood'
import { bleedCheck, bleedRest, bleedSteps } from '../content/bleeding'
import { course } from '../course'
import { AirwayLab } from './AirwayLab'
import { bleeding } from './scenes'
import { StageTabs } from './StageTabs'
import { StepText } from './StepText'

/** Seconds on the clock per second of watching. */
const SPEED = 15
const HELD = 240

function verdict(now: Flood, running: boolean, position: Position, isolation: Isolation) {
  if (now.spo2 < 70)
    return {
      tone: 'bad',
      text: 'The good lung has filled, and there is nothing left to breathe with. Little blood was lost: this patient drowns. Start again and move sooner.',
    } as const
  if (!running)
    return {
      tone: 'none',
      text: 'The left lower lobe is about to bleed. Decide how the patient should lie, then start.',
    } as const
  if (isolation !== 'none')
    return now.right < 0.25
      ? ({
          tone: 'good',
          text: 'The sides are separate and the right lung is safe. This buys hours, not a cure: call for embolization now.',
        } as const)
      : ({
          tone: 'warn',
          text: 'The sides are separate, but much blood is already in the right lung. Clear it with suction.',
        } as const)
  if (position === 'right')
    return {
      tone: 'bad',
      text: 'The good lung is the lowest place, so the blood runs into it. Turn the patient over.',
    } as const
  if (position === 'back')
    return {
      tone: 'warn',
      text: 'On the back, blood runs over the carina into the good lung. Which side should be down?',
    } as const
  return {
    tone: now.left > 0.6 ? 'warn' : 'good',
    text:
      now.left > 0.6
        ? 'The left lung is full and starts to spill over the carina. Gravity bought you minutes. Separate the sides now.'
        : 'Gravity holds the blood in the lung that bleeds. Use the time to separate the two sides.',
  } as const
}

function Bar({ label, value, tone }: { label: string; value: number; tone: string }) {
  return (
    <div>
      <div className="flex justify-between gap-6">
        <dt>{label}</dt>
        <dd className="tabular-nums">{Math.round(value * 100)}%</dd>
      </div>
      <div className="mt-0.5 h-1.5 overflow-hidden rounded-full bg-white/15">
        <div className={cn('h-full rounded-full', tone)} style={{ width: `${value * 100}%` }} />
      </div>
    </div>
  )
}

function FloodStage() {
  const still = useReducedMotion()
  const [position, setPosition] = useState<Position>('back')
  const [isolation, setIsolation] = useState<Isolation>('none')
  const [suction, setSuction] = useState(false)
  const [running, setRunning] = useState(false)
  const [now, setNow] = useState<Flood>(freshFlood)
  const live = useRef<Flood>(freshFlood)
  const handling = { position, isolation, suction }
  const latest = useRef(handling)
  useEffect(() => {
    latest.current = { position, isolation, suction }
  }, [isolation, position, suction])
  useEffect(() => {
    if (!running) return
    let last = performance.now()
    let shown = 0
    let held = 0
    let frame = requestAnimationFrame(function tick(at) {
      const seconds = (Math.min(100, Math.max(0, at - last)) / 1000) * SPEED
      last = at
      live.current = flow(live.current, latest.current, seconds)
      held = latest.current.isolation === 'none' ? 0 : held + seconds
      if (at - shown > 140) {
        shown = at
        setNow(live.current)
      }
      if (live.current.spo2 < 70 || held > HELD) {
        setNow(live.current)
        setRunning(false)
        return
      }
      frame = requestAnimationFrame(tick)
    })
    return () => cancelAnimationFrame(frame)
  }, [running])
  const over = !running && now.t > 0
  const reset = () => {
    live.current = freshFlood
    setNow(freshFlood)
    setRunning(false)
    setPosition('back')
    setIsolation('none')
    setSuction(false)
  }
  const { tone, text } = verdict(now, running || over, position, isolation)
  const clock = `${Math.floor(now.t / 60)}:${String(Math.floor(now.t % 60)).padStart(2, '0')}`
  return (
    <>
      <div className="relative min-h-0 flex-1 overflow-hidden">
        <BleedScene flood={live} handling={handling} running={running} still={still} />
        <dl className="pointer-events-none absolute left-3 top-3 w-60 space-y-2 rounded-xl bg-slate-950/85 px-4 py-3 text-sm text-slate-200">
          <div className="flex items-baseline justify-between">
            <dt>Saturation</dt>
            <dd
              className={cn(
                'text-3xl font-semibold tabular-nums',
                now.spo2 < 85
                  ? 'text-rose-300'
                  : now.spo2 < 92
                    ? 'text-amber-200'
                    : 'text-cyan-200',
              )}
            >
              {Math.round(now.spo2)}%
            </dd>
          </div>
          <Bar label="Blood in the left lung" value={now.left} tone="bg-rose-400" />
          <Bar label="Blood in the right lung" value={now.right} tone="bg-rose-500" />
          <div className="flex justify-between">
            <dt>Time</dt>
            <dd className="tabular-nums">{clock}</dd>
          </div>
        </dl>
        <p className="pointer-events-none absolute right-3 top-3 hidden rounded bg-slate-950/70 px-2 py-1 text-xs text-slate-200 sm:block">
          {position === 'back'
            ? 'Lying on the back, seen from the front'
            : `Lying on the ${position} side, seen from the front`}
        </p>
        <p
          aria-live="polite"
          className={cn(
            'absolute inset-x-3 bottom-3 rounded-xl border-l-4 bg-slate-950/85 px-4 py-2.5 text-sm leading-5 text-white',
            {
              none: 'border-slate-500',
              good: 'border-emerald-400',
              warn: 'border-amber-400',
              bad: 'border-rose-400',
            }[tone],
          )}
        >
          {text}
        </p>
      </div>
      <ControlBar className="flex flex-wrap items-end gap-x-6 gap-y-3">
        <div className="space-y-1">
          <p className="text-sm font-medium text-slate-100">Position</p>
          <Segmented
            label="Position"
            value={position}
            options={[
              { id: 'back', label: 'On the back' },
              { id: 'left', label: 'Left side down' },
              { id: 'right', label: 'Right side down' },
            ]}
            onChange={setPosition}
          />
        </div>
        <div className="space-y-1">
          <p className="text-sm font-medium text-slate-100">Separate the sides</p>
          <Segmented
            label="Separate the sides"
            value={isolation}
            options={[
              { id: 'none', label: 'Not yet' },
              { id: 'blocker', label: 'Blocker, left' },
              { id: 'tube', label: 'Tube, right' },
            ]}
            onChange={setIsolation}
          />
        </div>
        <StageButton pressed={suction} onClick={() => setSuction(!suction)}>
          Suction at the source
        </StageButton>
        <StageButton strong onClick={over || running ? reset : () => setRunning(true)}>
          {over || running ? 'Start again' : 'Start the bleeding'}
        </StageButton>
        <p className="text-xs text-slate-300">The clock runs {SPEED} times faster.</p>
      </ControlBar>
    </>
  )
}

export function BleedingLesson() {
  const [mode, setMode] = useState<'lungs' | 'scope'>('lungs')
  const [step, setStep] = useState(0)
  return (
    <LessonFrame
      course={course}
      id="bleeding"
      stage={
        <>
          <StageTabs
            label="View"
            value={mode}
            options={[
              { id: 'lungs', label: 'Save the good lung' },
              { id: 'scope', label: 'At the source' },
            ]}
            onChange={setMode}
          />
          {mode === 'lungs' ? (
            <FloodStage />
          ) : (
            <AirwayLab
              rest={bleedRest}
              steps={bleedSteps}
              step={step}
              onStep={setStep}
              spec={bleeding.spec}
              framing={bleeding.framing}
              extras={({ store }) => (
                <>
                  <BloodPool store={store} site={bleeding.spec.site} from={-46} to={34} />
                  <Saline store={store} site={bleeding.spec.site} />
                </>
              )}
            />
          )}
        </>
      }
    >
      <p>
        Airway bleeding kills by drowning, not by blood loss. The large airways hold only about 150
        mL. So judge it by what it does, not by a volume: a blocked airway, falling saturation or an
        unstable patient makes any amount life-threatening.
      </p>
      {mode === 'lungs' ? (
        <>
          <h2>Save the good lung</h2>
          <p>
            Put the bleeding side down. That needs no equipment and takes seconds. Then separate the
            two lungs, either with a blocker in the bleeding bronchus or with a tube in the main
            bronchus of the good lung.
          </p>
          <p>Let it bleed with the patient on the back first. Then see what each move is worth.</p>
        </>
      ) : (
        <StepText steps={bleedSteps} step={step} />
      )}
      <Check {...bleedCheck} />
      <h2>Heat has a place, later</h2>
      <p>
        Argon plasma or laser can seal a surface you can see. First clear the blood, and bring the
        oxygen to 40% or less.
      </p>
      <h2>The patient who coughs blood on the ward</h2>
      <ul>
        <li>
          A strong cough clears blood better than any device. Do not intubate by reflex. Do it for
          distress, falling saturation or a cough that fails.
        </li>
        <li>Then use a large tube, 8.5 to 9 mm, so that a therapeutic bronchoscope fits.</li>
        <li>
          If the patient is stable, do CT angiography first. If blood keeps pouring, go to rigid
          bronchoscopy.
        </li>
        <li>
          Nebulized tranexamic acid, 500 mg three times a day, helped in a trial of 47 patients. All
          of them were stable, with non-massive bleeding. It is not a rescue drug.
        </li>
      </ul>
      <h2>Definitive control</h2>
      <p>
        Embolization of the bronchial arteries stops the bleeding early in more than 90%. It returns
        in 10 to 20% within a year. Emergency surgery comes last, because its mortality is high.
      </p>
    </LessonFrame>
  )
}
