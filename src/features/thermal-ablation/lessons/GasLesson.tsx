import { useMemo, useState } from 'react'

import { Check } from '@/features/procedure-course/lesson/Check'
import { ControlBar, StageButton } from '@/features/procedure-course/lesson/controls'
import { LessonFrame } from '@/features/procedure-course/lesson/LessonFrame'
import { useReducedMotion } from '@/features/procedure-course/lesson/useReducedMotion'
import type { SceneLabel } from '@/features/procedure-course/stage/label'
import type { View } from '@/features/procedure-course/stage/Stage'
import { StepBar } from '@/features/procedure-course/stage/StepBar'
import { usePlayer } from '@/features/procedure-course/stage/usePlayer'
import { StageTabs } from '@/features/therapeutic-bronchoscopy/lessons/StageTabs'
import { cn } from '@/lib/cn'

import { course } from '../content/course'
import { gasCheck, gasMoves, gasSteps } from '../content/gas'
import { GasJourney } from '../scene/GasJourney'
import { Verdict } from './benchKit'

const NEAR: { view: View; frame: { width: number; height: number } } = {
  view: { position: [0.5, 0.25, 1], target: [22, 12, 14] },
  frame: { width: 120, height: 100 },
}
const FAR: typeof NEAR = {
  view: { position: [0.35, 0.12, 1], target: [8, 38, 20] },
  frame: { width: 200, height: 270 },
}
const LABELS: (SceneLabel & { from: number })[] = [
  { from: 0, text: 'Probe on the tumor', at: [19, 26, 2], dx: -90, dy: -30, tone: 'target' },
  { from: 1, text: 'Pulmonary vein', at: [30, 17, 16], dx: 70, dy: -40 },
  { from: 2, text: 'Left ventricle', at: [42, -32, 66], dx: 70, dy: 30 },
  { from: 2, text: 'Coronary arteries', at: [-6, 4, 50], dx: -90, dy: 24, tone: 'danger' },
  { from: 3, text: 'Left carotid artery', at: [9, 146, 17], dx: 80, dy: -10, tone: 'danger' },
]

function GasStage({ step, onStep }: { step: number; onStep: (step: number) => void }) {
  const [tab, setTab] = useState<'way' | 'minute'>('way')
  const [done, setDone] = useState(0)
  const [said, setSaid] = useState<{ text: string; good: boolean }>()
  const still = useReducedMotion()
  const current = gasSteps[step]
  const player = usePlayer(`${tab}-${current.id}`, current.seconds, still)
  const minute = tab === 'minute'
  const last = gasMoves.filter(({ order }) => order !== null).length
  const reach = minute
    ? [1, 0.7, 0.45, 0.2, 0.05][Math.min(done, 4)]
    : current.from + (current.to - current.from) * player.t
  const close = !minute && step < 2
  const { view, frame } = close ? NEAR : FAR
  const labels = useMemo(
    () => LABELS.filter(({ from }) => (minute ? from === 0 || from === 3 : from <= step)),
    [minute, step],
  )
  const act = (id: string) => {
    const move = gasMoves.find((m) => m.id === id)
    if (!move) return
    const right = move.order === done
    setSaid({ text: (right ? move.done : move.why) ?? '', good: right })
    if (right) setDone(done + 1)
  }
  return (
    <>
      <StageTabs
        label="View"
        value={tab}
        options={[
          { id: 'way', label: 'The way it takes' },
          { id: 'minute', label: 'The first minute' },
        ]}
        onChange={setTab}
      />
      <div className="relative min-h-0 flex-1 overflow-hidden">
        <GasJourney reach={reach} labels={labels} view={view} frame={frame} still={still} />
        {minute ? (
          <>
            <dl className="absolute right-3 top-3 grid grid-cols-[auto_auto] gap-x-5 gap-y-1 rounded-xl bg-slate-950/85 px-4 py-3 text-sm text-slate-200">
              {[
                ['Exhaled CO₂', done > 2 ? '30' : '14', 'mmHg'],
                ['Blood pressure', done > 2 ? '96/58' : '58/30', 'mmHg'],
                ['Heart rate', done > 2 ? '88' : '42', 'a minute'],
              ].map(([name, value, unit]) => (
                <div key={name} className="contents">
                  <dt>{name}</dt>
                  <dd
                    className={cn(
                      'text-right font-semibold tabular-nums',
                      done > 2 ? 'text-emerald-300' : 'text-rose-300',
                    )}
                  >
                    {value} <span className="font-normal text-slate-400">{unit}</span>
                  </dd>
                </div>
              ))}
            </dl>
            <Verdict
              text={
                said?.text ??
                'During an argon burst the exhaled CO₂ drops, the heart slows and the pressure falls. What do you do, in which order?'
              }
              tone={said ? (said.good ? 'good' : 'bad') : 'plain'}
            />
          </>
        ) : (
          <Verdict text={current.text} tone="plain" />
        )}
      </div>
      {minute ? (
        <ControlBar className="flex flex-wrap gap-2">
          {gasMoves.map(({ id, label, order }) => {
            const finished = order !== null && order < done
            return (
              <button
                key={id}
                type="button"
                aria-disabled={finished}
                onClick={() => !finished && done < last && act(id)}
                className={cn(
                  'rounded-lg border px-3 py-2 text-sm font-semibold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-300',
                  finished
                    ? 'border-emerald-400 bg-emerald-400/15 text-emerald-100'
                    : 'border-white/30 text-white hover:bg-white/10',
                )}
              >
                {finished ? `${(order ?? 0) + 1}. ${label}` : label}
              </button>
            )
          })}
          {done > 0 && (
            <StageButton
              onClick={() => {
                setDone(0)
                setSaid(undefined)
              }}
            >
              Start again
            </StageButton>
          )}
        </ControlBar>
      ) : (
        <StepBar steps={gasSteps} step={step} onStep={onStep} player={player} />
      )}
    </>
  )
}

export function GasLesson() {
  const [step, setStep] = useState(0)
  return (
    <LessonFrame course={course} id="gas" stage={<GasStage step={step} onStep={setStep} />}>
      <p>
        Gas embolism is rare, and it is the complication of argon that kills. It begins at the tip
        of your probe and ends in the brain or the heart, within seconds.
      </p>
      <h2>Suspect it</h2>
      <ul>
        <li>
          <strong>During argon:</strong> a sudden drop in exhaled CO₂, bradycardia, ST change, low
          pressure, arrest.
        </li>
        <li>
          <strong>Afterwards:</strong> slow waking, weakness on one side, a seizure.
        </li>
      </ul>
      <p>
        It has happened with settings that everyone calls safe: a stroke after 30 W at 0.8 to 1
        L/min.
      </p>
      <h2>Prevent it</h2>
      <ol>
        <li>Never touch the wall with the tip. This matters most.</li>
        <li>Clear blood first, so that you see the gap.</li>
        <li>
          Lowest flow that lights, below 1 L/min. That lowers the risk and does not remove it.
        </li>
        <li>Never aim at an open vessel.</li>
        <li>Do not wedge the bronchoscope. Gas needs a way out.</li>
      </ol>
      <p>
        A laser fiber cooled by a stream of gas carries the same risk. Keep its flow low and its tip
        off the tissue too.
      </p>
      <h2>Treat it</h2>
      <p>
        Open “The first minute” and put the moves in order. Stop the source, then 100% oxygen: in
        this emergency, unlike a fire, oxygen is the treatment. After any new deficit call the
        hyperbaric unit, even if the deficit clears: it can come back.
      </p>
      <Check {...gasCheck} />
    </LessonFrame>
  )
}
