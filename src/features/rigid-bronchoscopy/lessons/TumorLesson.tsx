'use client'

import { useState } from 'react'

import { Check } from '@/features/procedure-course/lesson/Check'
import { LessonFrame } from '@/features/procedure-course/lesson/LessonFrame'

import { rigidCourse } from '../course/course'
import { coring, dilation } from '../course/work'
import { StepText } from './StepText'
import { WorkLab } from './WorkLab'

const TABS = [coring, dilation]

export function TumorLesson() {
  const [sequence, setSequence] = useState(coring)
  const [step, setStep] = useState(0)
  const last = step === sequence.steps.length - 1
  return (
    <LessonFrame
      course={rigidCourse}
      id="tumor-and-stenosis"
      stage={
        <WorkLab
          sequence={sequence}
          step={step}
          onStep={setStep}
          tabs={TABS}
          onTab={(id) => {
            setSequence(TABS.find((item) => item.id === id) ?? coring)
            setStep(0)
          }}
        />
      }
    >
      <StepText step={sequence.steps[step]} index={step} of={sequence.steps.length} />
      {last && sequence.id === 'core' && (
        <>
          <h2>How well it works</h2>
          <p>
            In 23 patients treated mainly by coring, 83% had their airway reopened. Complications
            followed 10 of 31 procedures, mostly bleeding that was easily controlled. Nobody died of
            the procedure.
          </p>
          <Check
            key="core"
            prompt="Half way through a tumor the lumen beyond disappears from view, and turning the barrel takes more force. What now?"
            options={[
              {
                text: 'Keep turning: the hard part means you are nearly through',
                why: 'Rising resistance without a view is how the barrel leaves the airway.',
              },
              {
                text: 'Stop and draw back until you see both rim and lumen',
                why: 'Axis and view protect the wall. Find them again before the next millimeter.',
              },
              {
                text: 'Laser straight ahead to open a channel',
                why: 'Heat in a direction you cannot see goes through the wall as easily as through tumor.',
              },
              {
                text: 'Withdraw the telescope to make room for forceps',
                why: 'You need more sight here, not less.',
              },
            ]}
            answer={1}
          />
        </>
      )}
      {last && sequence.id === 'dilate' && (
        <Check
          key="dilate"
          prompt="The balloon is centered on the stenosis and ready. The high-frequency jet is running behind it. What do you say before inflating?"
          options={[
            {
              text: '“Stop the jet.”',
              why: 'With the balloon up there is no way out for the gas. Pre-oxygenate, stop, inflate for 30 to 60 seconds, deflate, then ventilate.',
            },
            {
              text: '“Raise the driving pressure to get past the balloon.”',
              why: 'Nothing gets past a balloon that fills the trachea. What goes in above it stays there.',
            },
            {
              text: '“Give 100% oxygen on the jet and carry on.”',
              why: 'Oxygen before inflation is good. A running jet against a closed airway is not.',
            },
          ]}
          answer={0}
        />
      )}
    </LessonFrame>
  )
}
