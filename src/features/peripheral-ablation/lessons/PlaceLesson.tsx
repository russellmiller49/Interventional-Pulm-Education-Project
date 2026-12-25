'use client'

import { useEffect, useState } from 'react'

import { Check } from '@/features/procedure-course/lesson/Check'
import { ControlBar, Segmented } from '@/features/procedure-course/lesson/controls'
import { LessonFrame } from '@/features/procedure-course/lesson/LessonFrame'
import { useReducedMotion } from '@/features/procedure-course/lesson/useReducedMotion'
import { usePlayer } from '@/features/procedure-course/stage/usePlayer'

import { course } from '../content/course'
import { type Term, terms } from '../content/terms'
import { AblationStage } from '../scene/AblationStage'
import type { ScanOptions } from '../scene/ScanPanel'
import { Readings, StageNotes, StageText } from './Reading'
import { useAblation, useReading } from './useAblation'

const SCANS: Partial<Record<Term['id'], ScanOptions>> = {
  efficacy: {
    outline: true,
    grain: 0.25,
    healing: { scar: [13.5, 38, 2.5, 0], band: 0, bulge: 0 },
  },
  progression: {
    outline: true,
    grain: 0.25,
    healing: { scar: [7.5, 48, 0, 0], band: 0.35, bulge: 6 },
  },
}

export function PlaceLesson() {
  const still = useReducedMotion()
  const [id, setId] = useState<Term['id']>('tumor')
  const term = terms.find((item) => item.id === id)!
  const plan = useAblation({
    site: 'clear',
    shots: [{ energy: 'mwa', dose: 0.5 }],
    pose: { catheter: 1, applicator: 1 },
  })
  const { store } = plan
  const player = usePlayer(`${id === 'zone'}`, 5, still || id !== 'zone')
  const t = id === 'tumor' ? 0 : id === 'zone' ? Math.max(0, player.t) : 1
  useEffect(() => store.patch({ time: t, applicator: id === 'tumor' ? 0 : 1 }), [id, store, t])
  const now = useReading(plan, 1)
  const later = SCANS[id]

  return (
    <LessonFrame
      course={course}
      id="place"
      tall
      stage={
        <>
          <AblationStage
            {...plan}
            key={later ? 'later' : 'today'}
            scansOnly={Boolean(later)}
            scans={later ? ['axial', 'coronal'] : undefined}
            ring={id === 'margin' || id === 'success'}
            scanOptions={
              later ?? { outline: true, marginLine: id === 'margin' || id === 'success' }
            }
            label="Block of lung cut through a small tumor, with a microwave antenna"
          >
            <StageNotes className={later ? 'md:top-10' : undefined}>
              <div aria-live="polite">
                <StageText title={term.name}>{term.text}</StageText>
              </div>
              {later && (
                <Readings
                  items={[{ label: 'CT', value: id === 'efficacy' ? '1 month' : '9 months' }]}
                />
              )}
              {now && (id === 'margin' || id === 'success') && (
                <Readings
                  items={[
                    { label: 'Tumor', value: '14 mm' },
                    {
                      label: 'Zone',
                      value: `${now.span.long.toFixed(0)} × ${now.span.short.toFixed(0)} mm`,
                    },
                    {
                      label: 'Thinnest margin',
                      value: `${now.margin.least.toFixed(0)} mm`,
                      tone: 'good',
                    },
                  ]}
                />
              )}
            </StageNotes>
          </AblationStage>
          <ControlBar>
            <Segmented
              label="Term"
              value={id}
              options={terms.map(({ id: value, name }) => ({ id: value, label: name }))}
              onChange={setId}
            />
          </ControlBar>
        </>
      }
    >
      <p>
        Bronchoscopic ablation places the energy source inside a peripheral tumor through the
        airway, without a needle through the pleura. It is <strong>investigational</strong>. It does
        not replace surgery or stereotactic radiation.
      </p>
      <h2>Beside the other options</h2>
      <ul>
        <li>
          <strong>Surgery</strong> remains first for a patient who can have it.
        </li>
        <li>
          <strong>Stereotactic radiation</strong> has the longest and best record without surgery:
          97.6% control of the primary tumor at 3 years. No anesthesia.
        </li>
        <li>
          <strong>Percutaneous ablation</strong> has 5-year data, but the needle crosses the pleura.
          About one patient in three has a pneumothorax and about 11 to 12% need treatment for it.
        </li>
        <li>
          <strong>Bronchoscopic ablation</strong> has mostly 1-year results from single-arm series.
        </li>
      </ul>
      <h2>Where it may help</h2>
      <p>
        Recurrence in a field that has been radiated. Several small tumors. A need to repeat, with
        lung spared. Tissue, node staging and treatment under one anesthetic.
      </p>
      <h2>What crossing the airway changes</h2>
      <p>
        In a comparison without randomization, 12-month control was the same as with the
        percutaneous route (95.0 and 95.5%). A pneumothorax had to be aspirated in{' '}
        <strong>3.3% against 18.8%</strong>, and chest pain fell from 66.7% to 10.0%. Bronchopleural
        fistula did <strong>not</strong> become rarer: 1.9% of sessions, against 0.4 to 2%
        percutaneously.
      </p>
      <h2>Six terms, used exactly</h2>
      <p>
        Series use the same words for different things. Step through the terms under the picture
        before you compare any two papers.
      </p>
      <Check
        prompt="A series of robotic microwave ablation reports 100% technical success, defined as “catheter in the lesion and planned energy delivered”. What does this establish?"
        options={[
          {
            text: 'Each tumor was covered with a margin on every side',
            why: 'Coverage was not part of this definition. The working group asks for coverage plus a margin.',
          },
          {
            text: 'The procedure was carried out as planned',
            why: 'Placement and energy were counted, nothing more. Look in the paper for the thinnest margin and for control at a fixed time.',
          },
          {
            text: 'No living tumor was visible at 1 month',
            why: 'That is technique efficacy, which needs a follow-up scan at a time fixed in advance.',
          },
          {
            text: 'The tumors had no viable cells after treatment',
            why: 'Only resection with full sampling of the specimen can show that.',
          },
        ]}
        answer={1}
      />
    </LessonFrame>
  )
}
