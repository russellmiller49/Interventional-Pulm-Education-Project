'use client'

import { useEffect, useState } from 'react'

import { Check } from '@/features/procedure-course/lesson/Check'
import { ControlBar, Segmented } from '@/features/procedure-course/lesson/controls'
import { LessonFrame } from '@/features/procedure-course/lesson/LessonFrame'

import { type Complication, complications } from '../content/complications'
import { course } from '../content/course'
import { AblationStage } from '../scene/AblationStage'
import { poseFor } from '../scene/pose'
import { Readings, StageNotes, StageText } from './Reading'
import { useAblation } from './useAblation'

function Event({ event }: { event: Complication }) {
  const plan = useAblation({ site: event.site, shots: event.shots })
  const { store } = plan
  useEffect(() => store.set(poseFor(event.site, event.pose)), [event, store])
  return (
    <AblationStage
      {...plan}
      plane={event.plane}
      scansOnly={Boolean(event.scan)}
      scans={event.scan ? ['axial', 'coronal'] : undefined}
      scanOptions={event.scan}
      label={event.scene}
      scanLabel={event.scene}
    >
      <StageNotes className={event.scan ? 'md:top-10' : undefined}>
        <div aria-live="polite">
          <StageText title={event.when}>{event.scene}</StageText>
        </div>
        <Readings label="Findings" items={event.facts} />
      </StageNotes>
    </AblationStage>
  )
}

/** The first moves answer the question, so they appear once the learner has committed. */
function Call({ event }: { event: Complication }) {
  const [answered, setAnswered] = useState(false)
  return (
    <>
      <Check
        prompt={event.prompt}
        options={event.options}
        answer={event.answer}
        onAnswer={() => setAnswered(true)}
      />
      {answered && (
        <>
          <h3>First moves</h3>
          <ol>
            {event.first.map((line) => (
              <li key={line}>{line}</li>
            ))}
          </ol>
          <p>{event.why}</p>
        </>
      )}
    </>
  )
}

export function ComplicationsLesson() {
  const [id, setId] = useState<Complication['id']>('bleed')
  const event = complications.find((item) => item.id === id)!
  return (
    <LessonFrame
      course={course}
      id="complications"
      tall
      stage={
        <>
          <Event key={id} event={event} />
          <ControlBar>
            <Segmented
              label="Complication"
              value={id}
              options={complications.map(({ id: value, tab }) => ({ id: value, label: tab }))}
              onChange={setId}
            />
          </ControlBar>
        </>
      }
    >
      <p>
        Five calls you may get. Choose one below the picture and answer it. The first moves, in
        order, follow your answer.
      </p>
      <div className="space-y-4" aria-live="polite">
        <h2>{event.tab}</h2>
        <Call key={id} event={event} />
      </div>
      <h2>How often</h2>
      <div className="overflow-x-auto">
        <table className="w-full text-left text-sm leading-5 [&_td]:border-t [&_td]:border-border [&_td]:py-2 [&_td]:pr-2 [&_th]:py-2 [&_th]:pr-2 [&_th]:font-semibold">
          <thead>
            <tr>
              <th scope="col">Event</th>
              <th scope="col">Bronchoscopic</th>
              <th scope="col">Percutaneous</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td>Drained pneumothorax</td>
              <td>0 to 6.7%</td>
              <td>11 to 12%</td>
            </tr>
            <tr>
              <td>Bronchopleural fistula</td>
              <td>1.9% of sessions</td>
              <td>0.4 to 2%</td>
            </tr>
            <tr>
              <td>Hemoptysis</td>
              <td>3 to 17%</td>
              <td>Bleeding on CT, about 35%</td>
            </tr>
            <tr>
              <td>Effusion</td>
              <td>2 to 13%</td>
              <td>5 to 15%</td>
            </tr>
            <tr>
              <td>Death</td>
              <td>1 of 126; 1 of 10</td>
              <td>4 of 1,000 sessions</td>
            </tr>
          </tbody>
        </table>
      </div>
      <p>
        Read the denominator: patient, tumor or session. And read past “device-related”. One trial
        reported 3.3% device-related events. Counting the procedure and the anesthesia, 70% of its
        patients had an event, and 13.3% one of grade 3.
      </p>
      <p>
        Rare, and known mostly from the route through the chest wall: air embolism, nerve injury and
        seeding of the track.
      </p>
    </LessonFrame>
  )
}
