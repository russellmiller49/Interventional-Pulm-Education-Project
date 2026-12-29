'use client'

import { useEffect, useState } from 'react'

import { Check } from '@/features/procedure-course/lesson/Check'
import { ControlBar, Segmented, Slider } from '@/features/procedure-course/lesson/controls'
import { LessonFrame } from '@/features/procedure-course/lesson/LessonFrame'
import { useReducedMotion } from '@/features/procedure-course/lesson/useReducedMotion'
import { poseAt } from '@/features/procedure-course/stage/pose'
import type { SceneLabel } from '@/features/procedure-course/stage/label'

import { rigidCourse } from '../course/course'
import { type Landmark, landmarks } from '../course/path'
import { BentLabels, SightLine } from '../scene/Extras'
import { rigidStore } from '../scene/pose'
import { roomAtTeeth } from '../scene/space'
import { CutawayScene, TelescopeFrame } from '../scene/Stage'
import { OnTheLeftHead, TwoViews, ViewNote } from './TwoViews'

type Tab = 'line' | 'landmarks'

const PARTS: SceneLabel[] = [
  { text: 'Upper teeth', at: [0, 156, -10], dx: -30, dy: 44 },
  { text: 'Tongue', at: [0, 104, 8], dx: 0, dy: -70 },
  { text: 'Uvula', at: [0, 91, -32], dx: -60, dy: 60 },
  { text: 'Epiglottis', at: [0, 60, -2], dx: 20, dy: -84 },
  { text: 'Vocal cords', at: [2, 20, 2], dx: 34, dy: -64 },
  { text: 'Trachea', at: [2, -30, 0], dx: 30, dy: 64 },
]

export function StraightLineLesson() {
  const still = useReducedMotion()
  const [tab, setTab] = useState<Tab>('line')
  const [head, setHead] = useState(0)
  const [jaw, setJaw] = useState(0.2)
  const [mark, setMark] = useState<Landmark>(landmarks[0])
  const [store] = useState(() => rigidStore({ jaw: 0.2 }))

  const room = roomAtTeeth(head, jaw)
  const upper = room.upper > 3
  const lower = room.lower > 0
  const clear = upper && lower

  useEffect(() => {
    if (tab === 'line') {
      store.patch({ head, jaw, barrel: 0, guard: 0, epiglottis: 0, depth: -120, angle: 72 })
      return
    }
    const goal = { ...mark.pose, head: 1, jaw: 1.15, barrel: 1, guard: 1, optic: 11 }
    const from = { ...store.current, barrel: 1, guard: 1, head: 1, jaw: 1.15 }
    if (from.depth < 0) Object.assign(from, { depth: 30, angle: 66 })
    if (still) {
      store.patch(goal)
      return
    }
    let frame = 0
    const start = performance.now()
    const tick = (now: number) => {
      const t = Math.min(1, (now - start) / 1600)
      store.set(poseAt(from, [{ at: 1, pose: goal }], t))
      if (t < 1) frame = requestAnimationFrame(tick)
    }
    frame = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(frame)
  }, [head, jaw, mark, still, store, tab])

  const scene = (
    <>
      <CutawayScene
        store={store}
        view={tab === 'line' ? 'whole' : mark.pose.depth > 150 ? 'trachea' : 'throat'}
        still={still}
      >
        {tab === 'line' && <SightLine clear={clear} />}
        {tab === 'line' && <BentLabels labels={PARTS} head={head} jaw={jaw} />}
      </CutawayScene>
      <OnTheLeftHead />
    </>
  )

  return (
    <LessonFrame
      course={rigidCourse}
      id="straight-line"
      stage={
        <>
          {tab === 'line' ? (
            <div className="relative min-h-0 flex-1 overflow-hidden">
              {scene}
              <p
                aria-live="polite"
                className={`absolute left-3 top-3 max-w-sm rounded-xl px-4 py-3 text-sm leading-6 ${
                  clear ? 'bg-cyan-950/90 text-cyan-50' : 'bg-rose-950/90 text-rose-50'
                }`}
              >
                <strong className="block text-base">
                  {clear
                    ? 'The line is clear'
                    : upper
                      ? 'The lower teeth are in the way'
                      : 'The upper teeth and palate are in the way'}
                </strong>
                {clear
                  ? 'A straight barrel can pass from the mouth to the carina, with a thumb between steel and teeth.'
                  : upper
                    ? 'Open the mouth wider.'
                    : 'The trachea points at the skull. Extend the neck.'}
              </p>
            </div>
          ) : (
            <TwoViews scene={scene} telescope={<TelescopeFrame store={store} />}>
              <ViewNote title={mark.name}>{mark.text}</ViewNote>
            </TwoViews>
          )}
          <ControlBar className="space-y-3">
            <Segmented
              label="What to look at"
              value={tab}
              options={[
                { id: 'line', label: 'Line up the airway' },
                { id: 'landmarks', label: 'Walk the landmarks' },
              ]}
              onChange={setTab}
            />
            {tab === 'line' ? (
              <div className="grid gap-x-8 gap-y-1 sm:grid-cols-2">
                <Slider
                  label="Neck"
                  min={0}
                  max={100}
                  value={Math.round(head * 100)}
                  text={head < 0.05 ? 'On a pillow' : head > 0.94 ? 'Extended' : 'Partly extended'}
                  onChange={(value) => setHead(value / 100)}
                />
                <Slider
                  label="Mouth"
                  min={0}
                  max={115}
                  value={Math.round(jaw * 100)}
                  text={jaw < 0.05 ? 'Closed' : jaw > 0.95 ? 'Wide open' : 'Partly open'}
                  onChange={(value) => setJaw(value / 100)}
                />
              </div>
            ) : (
              <Segmented
                label="Landmark"
                value={mark.id}
                options={landmarks.map(({ id, name }, i) => ({ id, label: `${i + 1}. ${name}` }))}
                onChange={(id) =>
                  setMark(landmarks.find((landmark) => landmark.id === id) ?? landmarks[0])
                }
              />
            )}
          </ControlBar>
        </>
      }
    >
      <p>
        The colored line carries the trachea on out of the mouth, at the width of a barrel. On a
        pillow it runs into the palate. Extend the neck and open the mouth until it is clear.
      </p>
      <h2>What makes the line</h2>
      <ul>
        <li>
          <strong>Extension</strong> at the neck and at the base of the skull. Loss of more than two
          thirds of it is a warning.
        </li>
        <li>
          <strong>Mouth opening.</strong> Three fingers at the bedside. Under 3.5 cm expect
          difficulty.
        </li>
        <li>
          <strong>Head support.</strong> A head that hangs moves with each push.
        </li>
        <li>
          <strong>Rotation.</strong> Not needed for the trachea. Needed for each main bronchus.
        </li>
      </ul>
      <h2>Landmarks in order</h2>
      <p>
        Now walk down them. The operator stands at the head of a supine patient, so front is at 12
        o’clock and the patient’s right is on the right of the picture.
      </p>
      <ol>
        {landmarks.map(({ id, name, text }) => (
          <li key={id}>
            <strong>{name}.</strong> {text}
          </li>
        ))}
      </ol>
      <Check
        prompt="You follow the tongue and see smooth pink mucosa ahead. No uvula, no epiglottis. Where are you?"
        options={[
          {
            text: 'In the trachea, past the cords',
            why: 'The trachea has rings in front and a flat wall behind. Smooth all the way round is not trachea.',
          },
          {
            text: 'Too deep and too far back, near the esophagus',
            why: 'You passed the epiglottis without lifting it. Withdraw slowly until it drops into the picture.',
          },
          {
            text: 'Still in the mouth: advance until you see something',
            why: 'In the mouth you would see palate, arches and uvula. A push against plain mucosa is how the pharynx tears.',
          },
        ]}
        answer={1}
      />
    </LessonFrame>
  )
}
