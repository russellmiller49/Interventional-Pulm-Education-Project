'use client'

import { Check as CheckIcon, Circle } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'

import { Check } from '@/features/procedure-course/lesson/Check'
import {
  ControlBar,
  Segmented,
  Slider,
  StageButton,
} from '@/features/procedure-course/lesson/controls'
import { LessonFrame } from '@/features/procedure-course/lesson/LessonFrame'
import { useReducedMotion } from '@/features/procedure-course/lesson/useReducedMotion'
import { cn } from '@/lib/cn'

import { rigidCourse } from '../course/course'
import { findings, modes, ventilationTasks } from '../course/ventilation'
import { Gas } from '../scene/Gas'
import { workStore } from '../scene/workPose'
import { WorkScene } from '../scene/WorkScene'
import {
  DEFAULT_SETTINGS,
  DRIVES,
  findingOf,
  type Lungs,
  RATES,
  type Settings,
} from '../sim/ventilation'
import { ChestTrace } from './ChestTrace'
import { Readout, type Tone } from './TwoViews'
import { useLungs } from './useLungs'

const TIPS = {
  high: { depth: -86, yaw: 0 },
  trachea: { depth: -30, yaw: 0 },
  right: { depth: 16, yaw: -13 },
  left: { depth: 16, yaw: 20 },
} as const

export function LungReadings({ reading }: { reading: Lungs }) {
  const { spo2, co2, trapped } = reading
  const rate = (low: boolean, very: boolean): Tone => (very ? 'bad' : low ? 'warn' : 'good')
  return (
    <dl className="grid grid-cols-3 gap-2">
      <Readout
        label="SpO₂"
        value={Math.round(spo2).toString()}
        unit="%"
        tone={rate(spo2 < 94, spo2 < 89)}
      />
      <Readout
        label="PaCO₂"
        value={Math.round(co2).toString()}
        unit="mmHg"
        tone={rate(co2 > 50, co2 > 65)}
      />
      <Readout
        label="Trapped"
        value={Math.round(trapped).toString()}
        unit="cmH₂O"
        tone={rate(trapped > 5, trapped > 14)}
      />
    </dl>
  )
}

export function VentilationLesson() {
  const still = useReducedMotion()
  const [settings, setSettings] = useState<Settings>(DEFAULT_SETTINGS)
  const [found, setFound] = useState<string[]>([])
  const store = useMemo(() => workStore({ ...TIPS.trachea }), [])
  const { reading, gas, lungs, reset } = useLungs(settings, store, still)

  useEffect(() => {
    const goal = TIPS[settings.tip]
    if (still) {
      store.patch(goal)
      return
    }
    let frame = 0
    const tick = () => {
      const { depth, yaw } = store.current
      const gap = goal.depth - depth
      const lean = goal.yaw - yaw
      const near = Math.abs(gap) < 0.3 && Math.abs(lean) < 0.1
      store.patch(near ? goal : { depth: depth + gap * 0.12, yaw: yaw + lean * 0.12 })
      if (!near) frame = requestAnimationFrame(tick)
    }
    frame = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(frame)
  }, [settings.tip, still, store])

  const finding = findingOf(settings, reading)
  const settled = still || reading.time > 0
  const reached = ventilationTasks.filter(
    (task) => task.finding === finding && (!task.mode || task.mode === settings.mode),
  )
  const fresh = settled && reached.some(({ id }) => !found.includes(id))
  useEffect(() => {
    if (!fresh) return
    const ids = reached.map(({ id }) => id)
    // A state has to last before it counts, so that passing through it does not.
    const timer = window.setTimeout(() => setFound((now) => [...new Set([...now, ...ids])]), 1500)
    return () => window.clearTimeout(timer)
    // eslint-disable-next-line react-hooks/exhaustive-deps -- follows the finding, not the array
  }, [fresh, finding, settings.mode])

  const set = (change: Partial<Settings>) => setSettings((now) => ({ ...now, ...change }))
  function setMode(mode: Settings['mode']) {
    set({
      mode,
      rate: RATES[mode].start,
      drive: mode === 'closed' ? settings.drive : DRIVES[mode].start,
      capped: mode === 'closed',
      packed: mode === 'closed',
    })
  }
  const { title, text, tone } = findings[finding]
  const { mode } = settings

  return (
    <LessonFrame
      course={rigidCourse}
      id="ventilation"
      tall
      stage={
        <>
          <div className="flex min-h-0 flex-1 flex-col sm:grid sm:grid-cols-[minmax(0,1fr)_minmax(16rem,36%)]">
            <div className="relative min-h-0 flex-1 overflow-hidden max-sm:min-h-60">
              <WorkScene store={store} view="chest" lungs still={still}>
                {!still && <Gas store={store} gas={gas} />}
              </WorkScene>
              <p className="pointer-events-none absolute bottom-2 left-3 rounded bg-slate-950/60 px-2 py-0.5 text-xs text-slate-300">
                Patient’s right
              </p>
              <p className="pointer-events-none absolute bottom-2 right-3 rounded bg-slate-950/60 px-2 py-0.5 text-xs text-slate-300">
                Patient’s left
              </p>
              {mode === 'closed' && !settings.capped && (
                <p className="absolute left-1/2 top-3 -translate-x-1/2 rounded-lg bg-rose-950/90 px-3 py-1.5 text-sm font-semibold text-rose-100">
                  ↑ Breath leaves at the open top
                </p>
              )}
            </div>
            <div className="space-y-3 border-white/10 bg-slate-950/45 p-3 max-sm:border-t sm:overflow-y-auto sm:border-l">
              <LungReadings reading={reading} />
              <ChestTrace lungs={lungs} still={still} />
              <p
                aria-live="polite"
                className={cn(
                  'rounded-xl border px-3 py-2 text-sm leading-6',
                  tone === 'good'
                    ? 'border-emerald-300/40 bg-emerald-950/70 text-emerald-50'
                    : 'border-rose-300/40 bg-rose-950/70 text-rose-50',
                )}
              >
                <strong className="block">{title}</strong>
                {text}
              </p>
              <p className="text-xs leading-5 text-slate-400 max-sm:hidden">
                Saturation and CO₂ run about ten times faster than in a patient.
              </p>
            </div>
          </div>
          <ControlBar className="space-y-3">
            <div className="flex flex-wrap gap-x-6 gap-y-2">
              <Segmented label="Mode" value={mode} options={modes} onChange={setMode} />
              <Segmented
                label="Barrel tip"
                value={settings.tip}
                options={[
                  { id: 'high', label: 'Just past the cords' },
                  { id: 'trachea', label: 'Lower trachea' },
                  { id: 'right', label: 'Right main bronchus' },
                ]}
                onChange={(tip) => set({ tip })}
              />
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <StageButton
                pressed={settings.capped}
                onClick={() => set({ capped: !settings.capped })}
              >
                Caps {settings.capped ? 'on' : 'off'}
              </StageButton>
              {mode === 'closed' && (
                <StageButton
                  pressed={settings.packed}
                  onClick={() => set({ packed: !settings.packed })}
                >
                  Mouth {settings.packed ? 'packed' : 'not packed'}
                </StageButton>
              )}
              <StageButton
                pressed={settings.crowded}
                onClick={() => set({ crowded: !settings.crowded })}
              >
                Barrel {settings.crowded ? 'full of instruments' : 'empty'}
              </StageButton>
              <span className="ml-auto">
                <StageButton
                  onClick={() => {
                    setSettings(DEFAULT_SETTINGS)
                    reset()
                  }}
                >
                  Reset
                </StageButton>
              </span>
            </div>
            <div className="grid gap-x-8 sm:grid-cols-2">
              <Slider
                label="Rate"
                min={RATES[mode].min}
                max={RATES[mode].max}
                step={mode === 'high-frequency' ? 5 : 1}
                value={settings.rate}
                text={`${settings.rate} per minute`}
                onChange={(rate) => set({ rate })}
              />
              {mode !== 'closed' && (
                <Slider
                  label="Driving pressure"
                  min={DRIVES[mode].min}
                  max={DRIVES[mode].max}
                  value={settings.drive}
                  text={`${settings.drive} psi`}
                  onChange={(drive) => set({ drive })}
                />
              )}
            </div>
          </ControlBar>
        </>
      }
    >
      <p>
        Two ideas explain most trouble with ventilation through a barrel. A <strong>closed</strong>{' '}
        circuit has to be closed everywhere. A <strong>jet</strong> pushes gas in and does nothing
        to bring it out.
      </p>
      <h2>Make these happen</h2>
      <ul className="!list-none !pl-0">
        {ventilationTasks.map((task) => {
          const done = found.includes(task.id)
          return (
            <li key={task.id} className="flex items-start gap-2 !pl-0">
              {done ? (
                <CheckIcon className="mt-1.5 h-4 w-4 shrink-0 text-emerald-600" aria-label="Done" />
              ) : (
                <Circle
                  className="mt-1.5 h-4 w-4 shrink-0 text-muted-foreground"
                  aria-label="To do"
                />
              )}
              {task.text}
            </li>
          )
        })}
      </ul>
      <h2>Modes</h2>
      <ul>
        {modes.map(({ id, label, text: about }) => (
          <li key={id}>
            <strong>{label}.</strong> {about}
          </li>
        ))}
        <li>
          <strong>Spontaneous, assisted.</strong> The patient keeps breathing and you help by hand
          at the side port. It keeps muscle tone and negative pressure, which suits a fistula, a
          tear or a mediastinal mass. The price is movement, low oxygen and high CO₂.
        </li>
        <li>
          <strong>No breaths at all.</strong> After 100% oxygen, for a very short task. CO₂ climbs
          from the first minute.
        </li>
      </ul>
      <p>
        In the AQuIRE registry, rigid and flexible, complications followed 7.6% of procedures in
        patients left to breathe on their own, 3.5% on a ventilator or with assisted breaths, and
        2.6% on a jet. After adjustment for the type of anesthesia the mode made no difference.
      </p>
      <p>
        Manual jet: 10–14 breaths a minute, each one watched until the chest has fallen.
        High-frequency jet: start at 15–25 psi, 60–150 a minute, with an inspiratory fraction of
        30–40%. At these rates the chest barely moves, so lay a hand on it.
      </p>
      <h2>When the gases drift</h2>
      <ul>
        <li>
          <strong>Oxygen low:</strong> barrel position first, then blood or tumor, then gas
          delivery, then pneumothorax, bronchospasm or atelectasis.
        </li>
        <li>
          <strong>Oxygen still low:</strong> heat source off, 100% oxygen, instruments out. Then
          hand breaths with the mouth sealed, then a cuffed tube. ECMO is last, and only if it was
          prepared.
        </li>
        <li>
          <strong>CO₂ high on a high-frequency jet:</strong> raise the driving pressure and lower
          the rate. Bigger breaths, more time to leave. On a slow manual jet or a closed circuit,
          give more breaths.
        </li>
        <li>
          <strong>How high is too high?</strong> A PaCO₂ of 60 to 100 mmHg for the length of a case
          did no serious harm in one series. Above 100 oxygen fell too. If it keeps climbing, or
          acidosis or arrhythmia follows, pause for large hand breaths, then change to a closed
          circuit or a cuffed tube.
        </li>
        <li>
          <strong>Chest stays full:</strong> stop the jet before anything else.
        </li>
      </ul>
      <h2>Heat needs less oxygen</h2>
      <p>
        FiO₂ 0.40 or less, then wait 1 to 3 minutes before laser, electrocautery or argon plasma.
        Air drawn in by a 100% oxygen jet does not get you there.
      </p>
      <Check
        prompt="High-frequency jet at 150 a minute and 18 psi. SpO₂ 98%, transcutaneous CO₂ 78 mmHg and climbing. The chest falls well. What do you change?"
        options={[
          {
            text: 'Raise the rate to 180 a minute',
            why: 'Each breath gets smaller and expiration shorter. CO₂ climbs faster.',
          },
          {
            text: 'Raise the driving pressure and lower the rate',
            why: 'Larger breaths clear more than the dead space, and expiration gets longer.',
          },
          {
            text: 'Cap the top of the barrel to keep the gas in',
            why: 'That closes the way out. Pressure builds until the lung tears.',
          },
          {
            text: 'Raise the oxygen concentration',
            why: 'Oxygenation is fine. CO₂ depends on the volume moved, not on what is in it.',
          },
        ]}
        answer={1}
      />
    </LessonFrame>
  )
}
