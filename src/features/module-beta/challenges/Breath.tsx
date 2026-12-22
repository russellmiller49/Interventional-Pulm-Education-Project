import { useMemo } from 'react'
import {
  captureStoryBreaths,
  ventilationStoryProblems,
} from '@/features/mechanical-ventilation/content/storyProblems'
import { ventilationExperimentByUnit } from '@/features/mechanical-ventilation/content/learningExperiments'
import {
  labGoalAction,
  labMetricLabels,
} from '@/features/mechanical-ventilation/engine/learningLab'
import { completedBreath } from '@/features/mechanical-ventilation/engine/teachingBreath'
import type { WaveformSample } from '@/features/mechanical-ventilation/engine/types'
import { Exercise, type ExampleProps } from './Exercise'

function elapsed(samples: readonly WaveformSample[]) {
  return samples[samples.length - 1].time - samples[0].time
}

function Flow({
  samples,
  label,
  duration,
  scale,
  shown,
}: {
  samples: readonly WaveformSample[]
  label: string
  duration: number
  scale: number
  shown: boolean
}) {
  const x = (s: WaveformSample) => 4 + (290 * (s.time - samples[0].time)) / duration
  const y = (s: WaveformSample) => 55 - (49 * s.flowLMin) / scale
  const end = samples[samples.length - 2]
  const expiration = samples.find((s) => s.phase === 'expiration')!
  const time = (samples.at(-1)!.time - expiration.time).toFixed(2)
  return (
    <figure className="space-y-1">
      <figcaption className="flex flex-wrap justify-between gap-x-3 text-sm">
        <strong>{label}</strong> <span>Cycle {elapsed(samples).toFixed(2)} s</span>
      </figcaption>
      <svg
        className="w-full"
        role="img"
        aria-label={
          label +
          '. Flow over time. Expiration begins at ' +
          (expiration.time - samples[0].time).toFixed(2) +
          ' seconds.' +
          (shown ? ' Expiration lasts ' + time + ' seconds.' : '')
        }
        viewBox="0 0 300 110"
      >
        {shown && (
          <rect
            x={x(expiration)}
            y="55"
            width={x(end) - x(expiration)}
            height="54"
            fill="#115e59"
          />
        )}
        <path d="M0 55H300" stroke="#94a3b8" strokeDasharray="4 3" />
        <polyline
          points={samples.map((s) => x(s) + ',' + y(s)).join(' ')}
          fill="none"
          stroke="#5eead4"
          strokeWidth="2"
        />
        {shown && <circle cx={x(end)} cy={y(end)} r="3.5" fill="#fde68a" />}
      </svg>
      {shown && <p className="text-sm text-teal-100">Shaded expiration · {time} s</p>}
    </figure>
  )
}

// Use the timing lab's passive patient and alarm settings for both runs. Its
// high-pressure limit keeps the rate change isolated even at the higher rate.
// The second run uses the other rate goal from the CO2 lesson.
export function breathRun(index: 0 | 1) {
  const story = ventilationStoryProblems.find((s) => s.id === 'rate-into-trapping')!
  const unitId = 'expiration-and-air-trapping'
  const timing = ventilationExperimentByUnit.get(unitId)!.rounds[0]
  const goals = index
    ? ventilationExperimentByUnit.get(story.unitId)!.rounds[0].goals
    : timing.goals
  const goal = goals.find((g) => g.type === 'control' && g.key === 'ratePerMin')
  const action = goal && labGoalAction(goal)
  if (!action) throw new Error('Missing rate change')
  return captureStoryBreaths({
    unitId,
    setup: timing.setup ?? [],
    change: [action],
    seconds: index ? timing.seconds : story.seconds,
  })
}

export default function Breath(props: ExampleProps) {
  const { item, index } = props
  const story = ventilationStoryProblems.find((s) => s.id === item.examples[0])!
  const round = ventilationExperimentByUnit.get(item.examples[1])!.rounds[0]
  const run = useMemo(() => breathRun(index), [index])
  const before = completedBreath(run.before.waveforms)
  const after = completedBreath(run.after.waveforms)
  if (!before.length || !after.length) throw new Error('Incomplete breath')
  const duration = Math.max(elapsed(before), elapsed(after))
  const scale = Math.max(...[...before, ...after].map((s) => Math.abs(s.flowLMin)))
  const choices = index
    ? round.choices.map((label, i) => ({ label, id: String(i), rationale: round.rationales[i] }))
    : story.item.choices.map((choice) =>
        choice.id === 'zero-sooner'
          ? {
              ...choice,
              rationale:
                'The set tidal volume stayed the same. The higher rate left less time to empty.',
            }
          : choice,
      )
  return (
    <Exercise
      {...props}
      context={
        index
          ? 'Compare these two captured breaths from a second simulation. Only the set rate changed.'
          : 'A passive patient with narrowed airways exhales slowly. The set rate rises from ' +
            run.before.values.rate.toFixed(0) +
            ' to ' +
            run.after.values.rate.toFixed(0) +
            ' breaths per minute. Tidal volume and inspiratory flow settings stay the same.'
      }
      prompt={
        index
          ? 'How did the higher rate change the time available for passive emptying?'
          : story.item.stem
      }
      answer={index ? String(round.correct) : story.item.correctChoiceIds[0]}
      choices={choices}
      visual={(shown) => (
        <div className="space-y-4 rounded-xl bg-slate-950 p-3 text-slate-50">
          <p className="text-sm">Simulated flow over time · Dashed line at zero</p>
          <Flow
            samples={before}
            label={'Before · ' + run.before.values.rate.toFixed(0) + '/min'}
            duration={duration}
            scale={scale}
            shown={shown}
          />
          {(shown || index === 1) && (
            <Flow
              samples={after}
              label={'After · ' + run.after.values.rate.toFixed(0) + '/min'}
              duration={duration}
              scale={scale}
              shown={shown}
            />
          )}
          {shown && (
            <p className="text-sm text-amber-200">
              Dot at the last sample before the next inspiration
            </p>
          )}
        </div>
      )}
      explanation={
        <>
          <p>{index ? round.rationales[round.correct] : story.item.explanation}</p>
          {!index && (
            <p>
              The yellow dot sits farther below zero after the rate change. Gas is still leaving
              when inspiration starts, and the model’s intrinsic PEEP rises.
            </p>
          )}
          {!index && (
            <dl className="space-y-2">
              {story.triad.map((metric) => {
                const { label, digits, unit } = labMetricLabels[metric]
                return (
                  <div key={metric} className="flex flex-wrap justify-between gap-x-2 text-sm">
                    <dt>{label}</dt>
                    <dd>
                      {run.before.values[metric].toFixed(digits)} →{' '}
                      {run.after.values[metric].toFixed(digits)} {unit}
                    </dd>
                  </div>
                )
              })}
            </dl>
          )}
        </>
      }
      lesson={'/mechanical-ventilation/learn?activity=' + item.lessons[index]}
    />
  )
}
