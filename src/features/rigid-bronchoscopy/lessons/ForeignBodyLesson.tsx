'use client'

import { useState } from 'react'

import { Check } from '@/features/procedure-course/lesson/Check'
import { LessonFrame } from '@/features/procedure-course/lesson/LessonFrame'

import { rigidCourse } from '../course/course'
import { retrieval } from '../course/work'
import { StepText } from './StepText'
import { WorkLab } from './WorkLab'

export function ForeignBodyLesson() {
  const [step, setStep] = useState(0)
  const { steps } = retrieval
  return (
    <LessonFrame
      course={rigidCourse}
      id="foreign-body"
      stage={<WorkLab sequence={retrieval} step={step} onStep={setStep} />}
    >
      <StepText step={steps[step]} index={step} of={steps.length} />
      {step === 0 && (
        <p>
          In adults flexible bronchoscopy retrieves 60–90% of foreign bodies. At the Mayo Clinic the
          rigid scope succeeded in 43 of 44, including 6 of 7 after a failed flexible attempt. Go
          rigid first when the object is large, sharp or stuck, or when breathing is threatened.
        </p>
      )}
      {step === steps.length - 1 && (
        <>
          <Check
            prompt="At the cords the peanut slips out of the forceps and wedges in the upper trachea. You cannot ventilate. Two passes with the forceps have failed. What next?"
            options={[
              {
                text: 'Cricothyrotomy',
                why: 'It enters above the block, or into it. The patient still cannot be ventilated.',
              },
              {
                text: 'Push it down into one main bronchus and ventilate the other lung',
                why: 'One lung is enough to keep the patient alive while you prepare the next attempt. This is the one time to push.',
              },
              {
                text: 'Jet harder from above until it moves',
                why: 'It may act as a valve: gas gets past on the way in and not on the way out.',
              },
              {
                text: 'Turn the patient prone and wait for a cough',
                why: 'The patient is under anesthesia. There will be no cough.',
              },
            ]}
            answer={1}
          />
          <h2>Massive hemoptysis</h2>
          <p>Patients die of asphyxia, not of blood loss. The airway comes first.</p>
          <ol>
            <li>Bleeding side down.</li>
            <li>
              Stable and coughing it clear: do not intubate by reflex. ICU, CT, and a flexible look
              to find the side.
            </li>
            <li>
              Cannot clear it, or tiring: tube of 8.5 to 9 mm, wide enough for a therapeutic scope
              and a blocker into the bleeding side.
            </li>
            <li>
              Unstable, or bleeding that outruns flexible suction: straight to the rigid scope. It
              gives wide suction, a view and ventilation at once.
            </li>
            <li>
              Barrel against a central source to compress it. For a distal source, barrel into the
              good main bronchus to protect and ventilate that lung, or a balloon in the bleeding
              one.
            </li>
            <li>
              Then bronchial artery embolization, which stops more than 90% of bleeding at first. Up
              to 1 in 5 bleed again within a year.
            </li>
          </ol>
        </>
      )}
    </LessonFrame>
  )
}
