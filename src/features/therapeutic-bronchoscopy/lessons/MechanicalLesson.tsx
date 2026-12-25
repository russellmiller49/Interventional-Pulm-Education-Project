import { useMemo, useState } from 'react'

import { Check } from '@/features/procedure-course/lesson/Check'
import { LessonFrame } from '@/features/procedure-course/lesson/LessonFrame'

import { HIDDEN } from '../airway/pose'
import { tumorOf } from '../airway/Stage'
import { TumorPiece } from '../airway/TumorMesh'
import { add, dot, type Vec3 } from '../airway/space'
import { coringRest, coringSteps, mechanicalCheck } from '../content/mechanical'
import { course } from '../course'
import { AirwayLab } from './AirwayLab'
import { coreOf, coring } from './scenes'
import { StepText } from './StepText'

export function MechanicalLesson() {
  const [step, setStep] = useState(0)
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
      <p>
        Mechanical tools open the airway at once and need no limit on oxygen. The rigid barrel does
        three jobs: it cores, it ventilates and it presses on what bleeds.
      </p>
      <StepText steps={coringSteps} step={step} />
      <h2>Choose the mechanical tool</h2>
      <ul>
        <li>
          <strong>Barrel.</strong> Bulky tumor in the trachea or a main bronchus, where the barrel
          can stay in line with the airway.
        </li>
        <li>
          <strong>Forceps.</strong> What the barrel leaves, and softer or smaller lesions.
        </li>
        <li>
          <strong>Microdebrider.</strong> A rotating blade in a suction tube. Run it slowly, at
          1,000 to 2,000 turns a minute, so that suction can draw tissue into the window. Faster
          turning cuts less. Keep the window away from the wall.
        </li>
        <li>
          <strong>Snare.</strong> A lesion on a stalk. It uses current, so the oxygen comes down
          first.
        </li>
      </ul>
      <p>
        If tumor bleeds at a touch, coagulate its surface before you core it. A vascular tumor is a
        reason to prepare, not a reason to refuse: the barrel gives you the best hold on bleeding.
      </p>
      <Check {...mechanicalCheck} />
    </LessonFrame>
  )
}
