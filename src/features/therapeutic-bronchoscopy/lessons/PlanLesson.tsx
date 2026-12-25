import Link from 'next/link'
import { useState } from 'react'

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

import { ChestScene } from '../chest/ChestModel'
import { outlook, planCheck, toolMap } from '../content/plan'
import { course } from '../course'
import { LessonTable } from './LessonTable'

function LungStage() {
  const still = useReducedMotion()
  const [open, setOpen] = useState(true)
  const [weeks, setWeeks] = useState(1)
  const [perfused, setPerfused] = useState(true)
  const [treated, setTreated] = useState(false)
  const result = outlook({ open, weeks, perfused })
  const expands = open && (weeks <= 4 || !perfused)
  const change = <T,>(set: (value: T) => void) => {
    return (value: T) => {
      set(value)
      setTreated(false)
    }
  }
  return (
    <>
      <div className="relative min-h-0 flex-1 overflow-hidden">
        <ChestScene
          still={still}
          state={{
            collapse: !treated ? 1 : expands ? 0.04 : 0.95,
            plug: treated ? 0 : 1,
            beyond: open ? 0 : 1,
            flow: perfused ? 1 : 0,
          }}
        />
        <p
          aria-live="polite"
          className={cn(
            'absolute inset-x-3 bottom-3 rounded-xl border-l-4 bg-slate-950/85 px-4 py-2.5 text-sm leading-5 text-white',
            !treated ? 'border-slate-500' : result.good ? 'border-emerald-400' : 'border-amber-400',
          )}
        >
          {treated ? (
            <>
              <strong>{result.title}.</strong> {result.text}
            </>
          ) : (
            'Tumor blocks the left main bronchus, and the left lung has collapsed. Read the three findings, make your prediction, then open it.'
          )}
        </p>
      </div>
      <ControlBar className="grid items-end gap-x-6 gap-y-3 lg:grid-cols-[auto_auto_minmax(9rem,1fr)_auto]">
        <div className="space-y-1">
          <p className="text-sm font-medium text-slate-100">Bronchi beyond the tumor</p>
          <Segmented
            label="Bronchi beyond the tumor"
            value={open ? 'open' : 'filled'}
            options={[
              { id: 'open', label: 'Open' },
              { id: 'filled', label: 'Filled' },
            ]}
            onChange={(id) => change(setOpen)(id === 'open')}
          />
        </div>
        <div className="space-y-1">
          <p className="text-sm font-medium text-slate-100">Contrast in the lung</p>
          <Segmented
            label="Contrast in the lung"
            value={perfused ? 'yes' : 'no'}
            options={[
              { id: 'yes', label: 'Even' },
              { id: 'no', label: 'None' },
            ]}
            onChange={(id) => change(setPerfused)(id === 'yes')}
          />
        </div>
        <Slider
          label="Collapsed for"
          min={1}
          max={12}
          value={weeks}
          text={`${weeks} ${weeks === 1 ? 'week' : 'weeks'}`}
          onChange={change(setWeeks)}
        />
        <StageButton strong onClick={() => setTreated(true)}>
          Open the bronchus
        </StageButton>
      </ControlBar>
    </>
  )
}

export function PlanLesson() {
  return (
    <LessonFrame course={course} id="plan" stage={<LungStage />}>
      <h2>Is there lung to save?</h2>
      <p>
        Opening the airway is not the goal. Air has to reach lung that can still use it. Ask three
        questions of the CT before you promise anything:
      </p>
      <ol>
        <li>
          <strong>Are the bronchi beyond the tumor open?</strong> This is the strongest sign. In one
          series, an open airway beyond raised the odds of success about 12-fold.
        </li>
        <li>
          <strong>Did it collapse recently?</strong> After more than about 4 weeks, recovery is
          unlikely.
        </li>
        <li>
          <strong>Does the lung still get blood?</strong> It should take up contrast evenly.
        </li>
      </ol>
      <h2>Be honest about the gain</h2>
      <p>
        In a registry of 1,115 procedures, 93% opened the airway to more than half of normal. Among
        patients who were asked, 48% breathed clearly better and 42% had a better quality of life.
        The more breathless the patient was before, the more they gained.
      </p>
      <p>
        Leave a finding without symptoms alone. A lobar bronchus gives back little. Lymphoma and
        small cell cancer often shrink within days of drug treatment, so if the patient is stable,
        start there.
      </p>
      <h2>Match the tool to the lesion</h2>
      <LessonTable>
        <thead>
          <tr>
            <th scope="col">Lesion</th>
            <th scope="col">Start with</th>
            <th scope="col">Avoid</th>
          </tr>
        </thead>
        <tbody>
          {toolMap.map(({ lesion, first, avoid }) => (
            <tr key={lesion}>
              <th scope="row">{lesion}</th>
              <td>{first}</td>
              <td>{avoid}</td>
            </tr>
          ))}
        </tbody>
      </LessonTable>
      <h2>Flexible or rigid</h2>
      <p>
        Both opened the airway equally often in that registry. Choose rigid when the airway is
        critical, when you expect bleeding, and for coring, a microdebrider or a silicone stent. The{' '}
        <Link href="/rigid-bronchoscopy">rigid bronchoscopy module</Link> teaches how to place the
        barrel and ventilate through it.
      </p>
      <h2>Paralysis: not yet, then yes</h2>
      <p>
        Before the airway is secure, keep the patient breathing. Do not push a tube through the
        tumor; if you must intubate, stop just above it. Once the rigid barrel is in, a muscle
        relaxant helps. In a randomized trial of airway stenting, 10% of patients desaturated with a
        relaxant and controlled ventilation, against 75% who breathed on their own. There the
        relaxant was given before the barrel went in. So the trial shows what controlled ventilation
        is worth, not that paralysis is safe before a critical airway is secure.
      </p>
      <p>
        For a trachea that may close on induction, have ECMO ready before you start, not on the
        phone.
      </p>
      <Check {...planCheck} />
    </LessonFrame>
  )
}
