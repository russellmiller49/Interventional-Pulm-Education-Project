import { useEffect, useState } from 'react'

import { Check } from '@/features/procedure-course/lesson/Check'
import { ControlBar, StageButton } from '@/features/procedure-course/lesson/controls'
import { LessonFrame } from '@/features/procedure-course/lesson/LessonFrame'
import { useReducedMotion } from '@/features/procedure-course/lesson/useReducedMotion'
import { poseAt } from '@/features/procedure-course/stage/pose'

import type { Pose } from '../airway/pose'
import { HIDDEN, restPose } from '../airway/pose'
import { createStore } from '../airway/store'
import { balloonCheck, webRest, webSteps } from '../content/balloon'
import { course } from '../course'
import { AirwayLab, TwinView } from './AirwayLab'
import { complexScar, web } from './scenes'
import { StageTabs } from './StageTabs'
import { StepText } from './StepText'
import { LessonTable } from './LessonTable'

const scarred: Pose = { ...restPose, cam: -48, ring: 0.5, squeeze: 3.5, scar: 1 }
const attempt = [
  { at: 0.12, pose: { balloon: 0 } },
  { at: 0.4, pose: { inflate: 7.5, ring: 0.2, squeeze: 1 } },
  { at: 0.62, pose: { inflate: 7.5 } },
  { at: 0.78, pose: { balloon: 0, inflate: 1.3, ring: 0.32, squeeze: 2.4 } },
  { at: 0.86, pose: { balloon: -70 } },
  { at: 0.87, pose: { balloon: HIDDEN } },
  { at: 1, pose: { ring: 0.46, squeeze: 3.3 } },
] satisfies { at: number; pose: Partial<Pose> }[]

/** A long scar with collapsed cartilage: it opens around the balloon and closes again. */
function ComplexStage() {
  const still = useReducedMotion()
  const [store] = useState(() => createStore(scarred))
  const [t, setT] = useState(0)
  const [running, setRunning] = useState(false)
  useEffect(() => {
    store.set(poseAt({ ...scarred, balloon: t > 0 ? -44 : HIDDEN }, attempt, t))
  }, [store, t])
  useEffect(() => {
    if (!running) return
    const start = performance.now()
    let frame = requestAnimationFrame(function tick(now) {
      const next = Math.min(1, (now - start) / 9000)
      setT(next)
      if (next < 1) frame = requestAnimationFrame(tick)
      else setRunning(false)
    })
    return () => cancelAnimationFrame(frame)
  }, [running])
  const said =
    t === 0
      ? 'A long pale scar. The rings no longer hold the wall, so the front falls in.'
      : t < 0.7
        ? 'The balloon opens it. Most of its force goes to the healthy wall above and below.'
        : 'Without firm rings the wall falls back in as soon as the balloon is down.'
  return (
    <>
      <TwinView store={store} {...complexScar} still={still} scope={said} />
      <ControlBar className="flex flex-wrap items-center gap-3">
        <StageButton
          strong
          onClick={() => {
            if (still) setT(1)
            else setRunning(true)
          }}
        >
          Dilate it
        </StageButton>
        <p className="text-sm text-slate-200">5 cm of scar, three rings gone</p>
      </ControlBar>
    </>
  )
}

export function BalloonLesson() {
  const [kind, setKind] = useState<'web' | 'complex'>('web')
  const [step, setStep] = useState(0)
  return (
    <LessonFrame
      course={course}
      id="balloon"
      stage={
        <>
          <StageTabs
            label="Type of stenosis"
            value={kind}
            options={[
              { id: 'web', label: 'Simple web' },
              { id: 'complex', label: 'Complex stenosis' },
            ]}
            onChange={setKind}
          />
          {kind === 'web' ? (
            <AirwayLab rest={webRest} steps={webSteps} step={step} onStep={setStep} {...web} />
          ) : (
            <ComplexStage />
          )}
        </>
      }
    >
      <p>
        A balloon works at once and burns nothing. How long the result lasts depends on the
        stenosis, not on the balloon.
      </p>
      <LessonTable>
        <thead>
          <tr>
            <td />
            <th scope="col">Simple</th>
            <th scope="col">Complex</th>
          </tr>
        </thead>
        <tbody>
          <tr>
            <th scope="row">Length</th>
            <td>Under 1 cm</td>
            <td>1 cm or more</td>
          </tr>
          <tr>
            <th scope="row">Cartilage</th>
            <td>Sound</td>
            <td>Lost or soft</td>
          </tr>
          <tr>
            <th scope="row">Plan</th>
            <td>Three cuts, gentle balloon</td>
            <td>Surgeon first; silicone stent if not operable</td>
          </tr>
        </tbody>
      </LessonTable>
      {kind === 'web' ? (
        <StepText steps={webSteps} step={step} />
      ) : (
        <section>
          <h2>Why it comes back</h2>
          <p>
            Press “Dilate it”. The balloon stretches the scar, but nothing holds the wall afterward.
            Most complex stenoses recur after dilation alone, so use it to buy time, not as the
            plan.
          </p>
          <p>
            Ask a surgeon about resection before a stent, before heat, and before the third repeat.
            In idiopathic subglottic stenosis, another operation was needed within 3 years in 28%
            after endoscopic dilation and in about 1% after resection.
          </p>
        </section>
      )}
      <Check {...balloonCheck} />
      <h2>Look for the cause</h2>
      <p>
        Intubation and tracheostomy lead the list. Test for granulomatosis with polyangiitis when
        nothing explains the scar, and treat active disease first, unless the airway cannot wait.
        Steroid injected into the scar helps some patients. In a trial of mitomycin against saline
        after endoscopic treatment, with 15 patients, the time to the next procedure was the same.
      </p>
      <h2>After a tear</h2>
      <p>
        In 124 dilations, 52% left a tear. Nearly all were superficial and none went through the
        wall. The torn airways stayed open longer. Stop at that size, and watch for air under the
        skin.
      </p>
    </LessonFrame>
  )
}
