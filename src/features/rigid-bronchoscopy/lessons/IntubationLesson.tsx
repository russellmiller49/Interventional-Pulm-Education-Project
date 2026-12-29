'use client'

import { useEffect, useState } from 'react'

import { Check } from '@/features/procedure-course/lesson/Check'
import { LessonFrame } from '@/features/procedure-course/lesson/LessonFrame'
import { useReducedMotion } from '@/features/procedure-course/lesson/useReducedMotion'
import { poseAt } from '@/features/procedure-course/stage/pose'
import { StepBar } from '@/features/procedure-course/stage/StepBar'
import { usePlayer } from '@/features/procedure-course/stage/usePlayer'

import { rigidCourse } from '../course/course'
import { intubationSteps, stepStart } from '../course/intubation'
import { rigidStore } from '../scene/pose'
import { CutawayScene, TelescopeFrame } from '../scene/Stage'
import { StepText } from './StepText'
import { OnTheLeftHead, TwoViews, ViewNote } from './TwoViews'

export function IntubationLesson() {
  const still = useReducedMotion()
  const [step, setStep] = useState(0)
  const [store] = useState(() => rigidStore(stepStart(0)))
  const current = intubationSteps[step]
  const player = usePlayer(current.id, current.seconds, still)
  const { t } = player

  useEffect(() => {
    store.set(poseAt(stepStart(step), current.keys, t))
  }, [current, step, store, t])

  return (
    <LessonFrame
      course={rigidCourse}
      id="intubation"
      stage={
        <>
          <TwoViews
            scene={
              <>
                <CutawayScene store={store} view={current.look} still={still} />
                <OnTheLeftHead />
              </>
            }
            telescope={<TelescopeFrame store={store} />}
          >
            <ViewNote title="Through the telescope">{current.view}</ViewNote>
          </TwoViews>
          <StepBar steps={intubationSteps} step={step} onStep={setStep} player={player} />
        </>
      }
    >
      <StepText step={current} index={step} of={intubationSteps.length} />
      {step === intubationSteps.length - 1 && (
        <Check
          prompt="The barrel is through the cords and connected. The bag feels light and the chest does not move. The telescope shows tracheal rings. What do you do first?"
          options={[
            {
              text: 'Advance the barrel a few centimeters and try again',
              why: 'Rings in view mean the tip is in the trachea. The side holes reach several centimeters back from it and can still lie above the cords and let the breath out into the pharynx.',
            },
            {
              text: 'Raise the volume and the pressure on the ventilator',
              why: 'More gas takes the same way out. Find the leak first.',
            },
            {
              text: 'Withdraw and pass the barrel again from the mouth',
              why: 'The barrel is in the right place, only not deep enough. Leaving the trachea gives up the airway.',
            },
            {
              text: 'Give more of the paralytic: the chest wall is stiff',
              why: 'A stiff chest makes the bag feel tight. A light bag points to a leak.',
            },
          ]}
          answer={0}
        />
      )}
    </LessonFrame>
  )
}
