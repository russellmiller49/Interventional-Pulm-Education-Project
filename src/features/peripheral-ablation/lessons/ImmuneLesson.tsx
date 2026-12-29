'use client'

import { Pause, Play } from 'lucide-react'
import { useState } from 'react'

import { Check } from '@/features/procedure-course/lesson/Check'
import { ControlBar, Segmented, StageButton } from '@/features/procedure-course/lesson/controls'
import { LessonFrame } from '@/features/procedure-course/lesson/LessonFrame'
import { useReducedMotion } from '@/features/procedure-course/lesson/useReducedMotion'
import { usePlayer } from '@/features/procedure-course/stage/usePlayer'

import { course } from '../content/course'
import { immuneSteps, immuneStudies } from '../content/immune'
import { CellStage } from '../scene/CellStage'
import { StageNotes, StageText } from './Reading'

export function ImmuneLesson() {
  const still = useReducedMotion()
  const [step, setStep] = useState(0)
  const player = usePlayer(step, 5, still)
  const now = immuneSteps[step]
  return (
    <LessonFrame
      course={course}
      id="immune"
      stage={
        <>
          <div className="relative flex min-h-0 flex-1 flex-col">
            <div className="relative min-h-0 flex-1">
              <CellStage
                show="after"
                step={step}
                t={player.t}
                label={`Edge of a treated tumor beside a capillary. ${now.title}. ${now.text}`}
              />
            </div>
            <StageNotes>
              <div aria-live="polite">
                <StageText title={now.title}>
                  {now.text}
                  <span className="mt-1 block text-amber-200">Evidence: {now.seen}</span>
                </StageText>
              </div>
            </StageNotes>
          </div>
          <ControlBar>
            <div className="flex flex-wrap items-center gap-3">
              <StageButton strong onClick={player.toggle}>
                {player.playing ? (
                  <Pause className="h-4 w-4" aria-hidden />
                ) : (
                  <Play className="h-4 w-4" aria-hidden />
                )}
                {player.playing ? 'Pause' : player.t >= 1 ? 'Replay' : 'Play'}
              </StageButton>
              <Segmented
                label="Step"
                value={String(step)}
                options={immuneSteps.map(({ title }, i) => ({ id: String(i), label: title }))}
                onChange={(id) => setStep(Number(id))}
              />
            </div>
          </ControlBar>
        </>
      }
    >
      <p>
        Ablation leaves dead tumor where the immune system can find it. Whether that helps the
        patient has <strong>not</strong> been shown. Learn the idea in the picture and the evidence
        below.
      </p>
      <h2>What was measured, and in whom</h2>
      <div className="space-y-2">
        {immuneStudies.map(({ what, who, result, limit }) => (
          <div
            key={what}
            className="rounded-xl border border-border bg-card px-3 py-2.5 text-sm leading-6"
          >
            <p className="font-semibold">{what}</p>
            <p className="text-muted-foreground">{who}</p>
            <p>{result}</p>
            <p className="text-muted-foreground">{limit}</p>
          </div>
        ))}
      </div>
      <p>In pigs, cryoablation changed no cytokine.</p>
      <h2>What you may say to a patient</h2>
      <ul>
        <li>There is no randomized trial, and no proven effect on tumors that were not treated.</li>
        <li>A blood marker that moves is not a longer life.</li>
        <li>
          Outside a trial, do not leave tumor behind on purpose to feed the immune system. Aim for
          the full margin.
        </li>
        <li>Do not stop, delay or swap systemic therapy for it.</li>
      </ul>
      <Check
        prompt="In a matched series of stage IV lung cancer after failed drugs, patients who had pulsed field ablation lived longer than patients on systemic therapy (74.3 against 33% at 1 year). What is the most likely threat to that result?"
        options={[
          {
            text: 'Too few patients to calculate a rate',
            why: 'There were 91 patients. Small, but enough for a rate.',
          },
          {
            text: 'Patients had to live long enough and be fit enough to be ablated',
            why: 'Selection and immortal time favor the ablated group. Matching cannot remove them. Only randomization can.',
          },
          {
            text: 'One year of follow-up is far too early to see any difference in survival',
            why: 'A difference was seen. The question is what caused it.',
          },
          {
            text: 'Pulsed field cannot act on metastases',
            why: 'It can be delivered to a metastasis. That does not explain the difference.',
          },
        ]}
        answer={1}
      />
    </LessonFrame>
  )
}
