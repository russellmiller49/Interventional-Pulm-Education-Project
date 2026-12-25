import { useState } from 'react'

import { LessonFrame } from '@/features/procedure-course/lesson/LessonFrame'

import { metalRest, metalSteps, siliconeRest, siliconeSteps } from '../content/stents'
import { course } from '../course'
import { AirwayLab } from './AirwayLab'
import { metalStent, siliconeStent } from './scenes'

export function StentLesson() {
  const [step, setStep] = useState(0)
  const [kind, setKind] = useState('metal')
  return (
    <LessonFrame
      course={course}
      id="stents"
      stage={
        kind === 'metal' ? (
          <AirwayLab
            key="m"
            rest={metalRest}
            steps={metalSteps}
            step={step}
            onStep={setStep}
            {...metalStent}
          />
        ) : (
          <AirwayLab
            key="s"
            rest={siliconeRest}
            steps={siliconeSteps}
            step={step}
            onStep={setStep}
            {...siliconeStent}
          />
        )
      }
    >
      <button
        onClick={() => {
          setKind('silicone')
          setStep(0)
        }}
      >
        silicone
      </button>
    </LessonFrame>
  )
}
