'use client'

import { useEffect, useMemo, useState } from 'react'

import { Check } from '@/features/procedure-course/lesson/Check'
import { ControlBar, Segmented } from '@/features/procedure-course/lesson/controls'
import { LessonFrame } from '@/features/procedure-course/lesson/LessonFrame'
import { useReducedMotion } from '@/features/procedure-course/lesson/useReducedMotion'
import { poseAt, startOfStep } from '@/features/procedure-course/stage/pose'
import { StepBar } from '@/features/procedure-course/stage/StepBar'
import { usePlayer } from '@/features/procedure-course/stage/usePlayer'

import { rigidCourse } from '../course/course'
import { ways } from '../course/otherWays'
import { rigidStore } from '../scene/pose'
import { CutawayScene, TelescopeFrame } from '../scene/Stage'
import { StepText } from './StepText'
import { OnTheLeftHead, TwoViews, ViewNote } from './TwoViews'

export function OtherWaysLesson() {
  const still = useReducedMotion()
  const [way, setWay] = useState(ways[0])
  const [step, setStep] = useState(0)
  const start = useMemo(() => startOfStep(way.rest, way.steps, step), [step, way])
  const [store] = useState(() => rigidStore(start))
  const current = way.steps[step]
  const player = usePlayer(`${way.id}-${current.id}`, current.seconds, still)
  const { t } = player
  const last = step === way.steps.length - 1

  useEffect(() => {
    store.set(poseAt(start, current.keys, t))
  }, [current, start, store, t])

  return (
    <LessonFrame
      course={rigidCourse}
      id="other-ways"
      stage={
        <>
          <ControlBar className="border-b border-t-0">
            <Segmented
              label="Way in"
              value={way.id}
              options={ways.map(({ id, tab }) => ({ id, label: tab }))}
              onChange={(id) => {
                setWay(ways.find((item) => item.id === id) ?? ways[0])
                setStep(0)
              }}
            />
          </ControlBar>
          <TwoViews
            scene={
              <>
                <CutawayScene
                  key={way.id}
                  store={store}
                  way={way.id}
                  view={current.look}
                  still={still}
                />
                <OnTheLeftHead />
              </>
            }
            telescope={<TelescopeFrame key={way.id} store={store} way={way.id} />}
          >
            <ViewNote title="Through the telescope">{current.view}</ViewNote>
          </TwoViews>
          <StepBar steps={way.steps} step={step} onStep={setStep} player={player} />
        </>
      }
    >
      {step === 0 && (
        <p>
          <strong>Choose it when: </strong>
          {way.use}
        </p>
      )}
      <StepText step={current} index={step} of={way.steps.length} />
      {last && way.id === 'tube' && (
        <Check
          prompt="A patient with tumor in the lower trachea is on a ventilator with 100% oxygen, saturation 91%. Your barrel is beside the tube, just above the cords, and the cuff is still up. What comes next?"
          options={[
            {
              text: 'Take the tube out completely, then look for the cords',
              why: 'With no tube in the throat there is no quick way back. At 91% there is little time to look.',
            },
            {
              text: 'Cuff down, tube back under vision, barrel straight after it',
              why: 'The cords are open where the tube has just been. If the barrel does not pass, the tube is still in the throat.',
            },
            {
              text: 'Push the barrel through beside the tube with the cuff up',
              why: 'Both do not fit. Something in the larynx gives way first.',
            },
            {
              text: 'Pass a flexible scope through the tube and slide the barrel over it',
              why: 'The barrel does not fit over a tube, and a flexible scope does not guide a rigid barrel round the tongue.',
            },
          ]}
          answer={1}
        />
      )}
      {last && way.id === 'stoma' && (
        <Check
          prompt="You have just entered a stoma at 90° and red wall fills the picture. What do you do?"
          options={[
            {
              text: 'Advance gently until rings appear',
              why: 'Straight ahead lies the back wall, and behind it the esophagus.',
            },
            {
              text: 'Come back a little and lower the handle toward the chin',
              why: 'Red wall is the back wall seen too close. Rings come into view once the barrel lies along the trachea.',
            },
            {
              text: 'Turn the lip to 6 o’clock',
              why: 'That comes next, once the barrel points down the lumen.',
            },
          ]}
          answer={1}
        />
      )}
    </LessonFrame>
  )
}
