'use client'

import { useEffect, useState } from 'react'

import { type Keyframe, poseAt, PoseStore, withPose } from '../neck/pose'
import type { SceneLabel } from '../neck/sceneLabel'
import { CutawayScene } from '../neck/Stage'
import { useReducedMotion } from '../scene/useReducedMotion'
import { Check } from './Check'
import { ControlBar, Segmented, StageButton } from './controls'
import { LessonFrame } from './LessonFrame'
import { Capnogram } from './ProcedureLab'

type Age = 'fresh' | 'mature'
type State = 'in' | 'out' | 'back'

const seated = withPose({
  ett: 0,
  scopeOut: 0,
  tubeOn: 1,
  tube: 83,
  tubeCuff: 1,
  loaderOn: 0,
  hold: 5.9,
})

const OUT: Record<Age, Keyframe[]> = {
  fresh: [
    { at: 0.1, pose: { tubeCuff: 0 } },
    { at: 0.5, pose: { tube: -30, hold: 5.6 } },
    { at: 0.55, pose: { tubeOn: 0 } },
    { at: 1, pose: { hold: 0.35 } },
  ],
  mature: [
    { at: 0.1, pose: { tubeCuff: 0 } },
    { at: 0.5, pose: { tube: -30, hold: 5.6 } },
    { at: 0.55, pose: { tubeOn: 0 } },
    { at: 1, pose: { hold: 4.9 } },
  ],
}
const BACK: Record<Age, Keyframe[]> = {
  fresh: [
    { at: 0.01, pose: { front: 16.5, tubeOn: 1, tube: -40, hold: 0.35 } },
    { at: 0.8, pose: { tube: 83 } },
  ],
  mature: [
    { at: 0.01, pose: { tubeOn: 1, tube: -40 } },
    { at: 0.7, pose: { tube: 83, hold: 5.6 } },
    { at: 1, pose: { tubeCuff: 1 } },
  ],
}

const text: Record<Age, Record<State, string>> = {
  fresh: {
    in: 'Day 3. The dilator pushed the tissue aside. Nothing holds the tract open except the tube.',
    out: 'The skin, fat and isthmus have closed over the hole. There is no path to follow.',
    back: 'The tube ran down in front of the trachea. No CO₂: every breath now goes into the neck.',
  },
  mature: {
    in: 'Week 4. The tract is lined with granulation tissue and epithelium and keeps its shape.',
    out: 'The tract stays open. It narrows over hours, so act now, but there is time to do it properly.',
    back: 'The tube follows the lined tract back into the lumen. The CO₂ trace returns.',
  },
}

const outLabels: Record<Age, SceneLabel[]> = {
  fresh: [{ text: 'Closed', at: [0, -7, 19], dx: 64, dy: -48, tone: 'danger' }],
  mature: [{ text: 'Open tract', at: [0, -6, 19], dx: 64, dy: -48, tone: 'target' }],
}

export function FirstWeekLesson() {
  const still = useReducedMotion()
  const [age, setAge] = useState<Age>('fresh')
  const [state, setState] = useState<State>('in')
  const [store] = useState(() => new PoseStore(seated))

  useEffect(() => {
    if (state === 'in') {
      store.set(seated)
      return
    }
    const from = state === 'out' ? seated : poseAt(seated, OUT[age], 1)
    const keys = (state === 'out' ? OUT : BACK)[age]
    if (still) {
      store.set(poseAt(from, keys, 1))
      return
    }
    let frame = 0
    const start = performance.now()
    const tick = (now: number) => {
      const t = Math.min(1, (now - start) / 3600)
      store.set(poseAt(from, keys, t))
      if (t < 1) frame = requestAnimationFrame(tick)
    }
    frame = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(frame)
  }, [age, state, still, store])

  return (
    <LessonFrame
      id="first-week"
      stage={
        <>
          <div className="relative min-h-0 flex-1">
            <CutawayScene
              store={store}
              still={still}
              labels={state === 'out' ? outLabels[age] : []}
            />
            <div className="pointer-events-none absolute inset-x-3 top-3 flex items-start justify-between gap-3">
              <p
                aria-live="polite"
                className="max-w-md rounded-xl bg-slate-950/75 px-3 py-2 text-sm leading-6"
              >
                {text[age][state]}
              </p>
              {state !== 'out' && (
                <Capnogram
                  on={state === 'in' || age === 'mature'}
                  label={state === 'back' && age === 'fresh' ? 'Flat' : 'Good trace'}
                />
              )}
            </div>
          </div>
          <ControlBar className="flex flex-wrap items-center gap-3">
            <Segmented
              label="Age of the tract"
              value={age}
              options={[
                { id: 'fresh', label: 'Day 3' },
                { id: 'mature', label: 'Week 4' },
              ]}
              onChange={(next) => {
                setAge(next)
                setState('in')
              }}
            />
            {state === 'in' && (
              <StageButton strong onClick={() => setState('out')}>
                The tube comes out
              </StageButton>
            )}
            {state === 'out' && (
              <StageButton strong onClick={() => setState('back')}>
                Push it back in
              </StageButton>
            )}
            {state !== 'in' && (
              <StageButton onClick={() => setState('in')}>Start again</StageButton>
            )}
          </ControlBar>
        </>
      }
    >
      <p>
        For the first week the tube is the only thing keeping the tract open. Take it out on day 3
        and again at week 4, and watch what the tissue does.
      </p>
      <h2>If it comes out in the first days</h2>
      <ol>
        <li>Cover the stoma with a gloved hand and gauze.</li>
        <li>Mask ventilation with 100% oxygen from above.</li>
        <li>Reintubate through the mouth.</li>
        <li>
          Go back to the stoma later, over a bronchoscope or in the operating room. Surgical stay
          sutures, if present, can lift the trachea to the skin.
        </li>
      </ol>
      <p>
        This works because the larynx is still connected. After a laryngectomy it is not: the stoma
        is the only airway.
      </p>
      <h2>Every shift</h2>
      <ul>
        <li>Cuff pressure 20 to 30 cmH₂O, checked every 8 hours</li>
        <li>Inner cannula out, inspected and cleaned; heated humidity or a filter always on</li>
        <li>
          Suction when there is a reason, not by the clock: catheter under half the lumen, 15
          seconds at most, no routine saline
        </li>
        <li>Sutures and ties firm, circuit supported, skin under the flange dry</li>
        <li>
          At the bedside: same-size and one-size-smaller tubes, obturator, spare inner cannula,
          suction, mask and bag
        </li>
      </ul>
      <h2>First tube change</h2>
      <p>
        Not before day 7 to 10 after a percutaneous tracheostomy, or day 4 after a surgical one. If
        it must be earlier, do it over an airway catheter or bronchoscope with intubation equipment
        open. Change a tube for a reason, not on a schedule.
      </p>
      <Check
        prompt="Day 3. The patient coughs during a turn and the tube is on the chest. Saturation 90%. The nurse is holding a clean tube of the same size. What do you do?"
        options={[
          {
            text: 'Slide the new tube in with its obturator while the hole is still open',
            why: 'The tract closes as the tube leaves. On day 3 the obturator is as likely to lead the tube in front of the trachea as into it.',
          },
          {
            text: 'Cover the stoma, ventilate by mask from above and prepare to intubate orally',
            why: 'The upper airway is patent and the larynx is connected to the lungs. That route is known; the tract is not.',
          },
          {
            text: 'Hold the mask over the stoma and wait for the surgeon',
            why: 'Oxygen at a closed tract does not reach the lungs.',
          },
          {
            text: 'Feel for the tract with a finger, then pass a smaller tube',
            why: 'That enlarges the false space. It has a place in a mature tract or when nothing from above works.',
          },
        ]}
        answer={1}
      />
    </LessonFrame>
  )
}
