import { useMemo, useState } from 'react'

import { LessonFrame } from '@/features/procedure-course/lesson/LessonFrame'

import { HIDDEN } from '../airway/pose'
import { tumorOf } from '../airway/Stage'
import { TumorPiece } from '../airway/TumorMesh'
import { add, dot, type Vec3 } from '../airway/space'
import { coringRest, coringSteps } from '../content/mechanical'
import { course } from '../course'
import { AirwayLab } from './AirwayLab'
import { coreOf, coring } from './scenes'

export function MechanicalLesson() {
  const [step, setStep] = useState(0)
  const current = coringSteps[step]
  const pieces = useMemo(() => {
    const tumor = tumorOf({ ...coring.spec.tumor!, site: coring.spec.site })
    const { from, along, radius, depth } = coreOf(coring.spec.site, 22)
    const inside = (p: Vec3) => {
      const q = add(p, from, -1)
      const s = dot(q, along)
      return Math.max(Math.hypot(...add(q, along, -s)) - radius + 0.3, s - depth)
    }
    return { along, cut: tumor.piece(inside, true), whole: tumor.piece(inside, false) }
  }, [])
  return (
    <LessonFrame
      course={course}
      id="mechanical"
      stage={
        <AirwayLab
          rest={coringRest}
          steps={coringSteps}
          step={step}
          onStep={setStep}
          spec={coring.spec}
          framing={coring.framing}
          extras={({ store, uniforms, cut }) => (
            <TumorPiece
              shape={cut ? pieces.cut : pieces.whole}
              store={store}
              uniforms={uniforms}
              inside={!cut}
              place={({ core, lift }) =>
                core > HIDDEN + 20 && lift < 99 ? add([0, 0, 0], pieces.along, -lift) : null
              }
            />
          )}
        />
      }
    >
      <h2>{current.title}</h2>
      {current.teach.map((text) => (
        <p key={text}>{text}</p>
      ))}
    </LessonFrame>
  )
}
