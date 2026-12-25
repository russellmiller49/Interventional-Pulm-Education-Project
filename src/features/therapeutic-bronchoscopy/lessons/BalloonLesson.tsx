import { useState } from 'react'

import { LessonFrame } from '@/features/procedure-course/lesson/LessonFrame'

import { webRest, webSteps } from '../content/balloon'
import { course } from '../course'
import { AirwayLab } from './AirwayLab'
import { web } from './scenes'

export function BalloonLesson() {
  const [step, setStep] = useState(0)
  return (
    <LessonFrame
      course={course}
      id="balloon"
      stage={<AirwayLab rest={webRest} steps={webSteps} step={step} onStep={setStep} {...web} />}
    >
      <h2>{webSteps[step].title}</h2>
    </LessonFrame>
  )
}
