'use client'

import { useEffect, useMemo, useState } from 'react'

import { Check } from '@/features/procedure-course/lesson/Check'
import { LessonFrame } from '@/features/procedure-course/lesson/LessonFrame'
import { useReducedMotion } from '@/features/procedure-course/lesson/useReducedMotion'
import { poseAt, startOfStep } from '@/features/procedure-course/stage/pose'
import { StepBar } from '@/features/procedure-course/stage/StepBar'
import { usePlayer } from '@/features/procedure-course/stage/usePlayer'

import { course } from '../content/course'
import { procedureSteps } from '../content/procedure'
import { AblationStage } from '../scene/AblationStage'
import { poseFor } from '../scene/pose'
import type { ScanOptions } from '../scene/ScanPanel'
import { marginText, marginTone, Readings, StageNotes, StageText } from './Reading'
import { useAblation, useReading } from './useAblation'

const REST = poseFor('clear', { halo: 0 })
/** Share of a spin step after which its scan is on screen. */
const SPUN = 0.5

/** The C-arm turning around the table. */
function Gantry({ t }: { t: number }) {
  return (
    <figure className="flex items-center gap-3 rounded-xl bg-slate-950/80 px-3 py-2 text-sm">
      <svg viewBox="-30 -30 60 60" className="h-14 w-14" aria-hidden>
        <g transform={`rotate(${-100 + 200 * Math.min(1, t / SPUN)})`}>
          <path d="M0 -24 A24 24 0 0 1 0 24" fill="none" stroke="#cbd5e1" strokeWidth={4.5} />
          <rect x={-8} y={-28} width={16} height={7} rx={1.5} fill="#22d3ee" />
          <rect x={-5} y={21} width={10} height={7} rx={1.5} fill="#94a3b8" />
          <path d="M-5 21 L-8 -21 H8 L5 21 Z" fill="#22d3ee" opacity={0.18} />
        </g>
        <ellipse rx={10} ry={6} fill="#f2c9ad" />
        <rect x={-15} y={6} width={30} height={2.5} rx={1} fill="#64748b" />
      </svg>
      <figcaption>
        <strong className="block text-cyan-200">Breath held</strong>
        {t < SPUN ? 'Spinning' : 'Scan ready'}
      </figcaption>
    </figure>
  )
}

export function ProcedureLesson() {
  const still = useReducedMotion()
  const [step, setStep] = useState(0)
  const current = procedureSteps[step]
  const player = usePlayer(step, current.seconds, still)
  // The first animation frame can carry a time just before zero.
  const t = Math.max(0, player.t)
  const plan = useAblation({ site: 'clear', shots: [{ energy: 'mwa', dose: 0.5 }], pose: REST })
  const { store, applications } = plan
  const start = useMemo(() => startOfStep(REST, procedureSteps, step), [step])
  useEffect(() => {
    const { x, y, z } = store.current
    store.set({ ...poseAt(start, current.keys, t), x, y, z })
  }, [current, start, store, t])
  const time = poseAt(start, current.keys, t).time
  const now = useReading(plan, time)
  const spun = Boolean(current.spin) && t >= SPUN
  const [{ at, axis }] = applications
  const options: ScanOptions = {
    outline: current.id !== 'lung' && current.id !== 'needle',
    marginLine: current.id === 'plan' || current.id === 'check',
    plan:
      current.id === 'plan' || current.id === 'applicator'
        ? { at, axis, long: 37, short: 31 }
        : undefined,
    grain: current.id === 'plan' ? 0.3 : 1,
  }

  return (
    <LessonFrame
      course={course}
      id="procedure"
      tall
      stage={
        <>
          <AblationStage
            {...plan}
            look={current.look}
            clearAirway={current.id !== 'plan'}
            warmth={current.id === 'energy'}
            scans={
              spun || current.id === 'plan' || current.id === 'wait'
                ? ['axial', 'coronal', 'sagittal']
                : []
            }
            scanOptions={options}
            label={`Block of lung: ${current.title}`}
          >
            <StageNotes>
              <StageText title={current.title}>{current.view}</StageText>
              {current.spin && <Gantry t={t} />}
              {current.id === 'energy' && now && (
                <Readings
                  items={[
                    { label: 'Time', value: `${now.minutes.toFixed(1)} of 7 min` },
                    { label: 'Power', value: '100 W' },
                    { label: 'Hottest tissue', value: `${now.tip.toFixed(0)} °C` },
                  ]}
                />
              )}
              {current.id === 'wait' && (
                <Readings
                  items={[{ label: 'Since energy ended', value: `${(10 * t).toFixed(0)} min` }]}
                />
              )}
              {current.id === 'check' && spun && now && (
                <Readings
                  items={[
                    {
                      label: 'Thinnest margin',
                      value: marginText(now.margin.least),
                      tone: marginTone(now.margin.least),
                    },
                    { label: 'Side', value: now.margin.side },
                  ]}
                />
              )}
            </StageNotes>
          </AblationStage>
          <StepBar steps={procedureSteps} step={step} onStep={setStep} player={player} />
        </>
      }
    >
      <div aria-live="polite" className="space-y-3">
        <p className="text-sm font-medium text-muted-foreground">
          Step {step + 1} of {procedureSteps.length}
        </p>
        <h2 className="!mt-0">{current.title}</h2>
        <ul>
          {current.does.map((line) => (
            <li key={line}>{line}</li>
          ))}
        </ul>
        <p className="rounded-xl border border-primary/30 bg-primary/5 px-4 py-3">
          <strong>Go on when: </strong>
          {current.go}
        </p>
      </div>
      <h2>How long, how many spins</h2>
      <p>
        Median 123 minutes in one microwave trial. One series used a median of 7 spins, another a
        mean of 11. Four is the least: baseline, needle, applicator, check.
      </p>
      <h2>Stop rules</h2>
      <p>
        Agree on them before you start. Stop and rebook if bleeding needs treatment or hides the
        view, or if more than <strong>60 minutes</strong> pass between the start of navigation and
        energy.
      </p>
      <Check
        prompt="While you dilate the tunnel, bleeding needs a balloon and the view is lost. It clears partly. Navigation began 70 minutes ago. What now?"
        options={[
          {
            text: 'Go on quickly while the tunnel is still open',
            why: 'You would place the tip without a clear view, in a lung filling with blood that looks like ground glass.',
          },
          {
            text: 'Deliver energy to coagulate the bleeding point',
            why: 'Energy without a view of the tip can injure the vessel further.',
          },
          {
            text: 'Secure the airway, stop and rebook',
            why: 'Both stop rules are met. The tumor will wait; this lung should not take energy today.',
          },
          {
            text: 'Turn the patient and treat through the chest wall',
            why: 'It adds a pleural puncture to a lung that is bleeding, under the same anesthetic.',
          },
        ]}
        answer={2}
      />
    </LessonFrame>
  )
}
