'use client'

import { useState } from 'react'

import { procedureSteps } from '../content/procedure'
import { Check } from './Check'
import { LessonFrame } from './LessonFrame'
import { ProcedureLab } from './ProcedureLab'

export function ProcedureLesson() {
  const [step, setStep] = useState(0)
  const current = procedureSteps[step]
  return (
    <LessonFrame id="procedure" stage={<ProcedureLab step={step} onStep={setStep} />}>
      <div key={current.id} className="space-y-3">
        <p className="text-sm font-medium text-muted-foreground">
          Step {step + 1} of {procedureSteps.length}
        </p>
        <h2 className="!mt-0 !text-xl">{current.title}</h2>
        <ol>
          {current.actions.map((action) => (
            <li key={action}>{action}</li>
          ))}
        </ol>
        <p>
          <strong>Why: </strong>
          {current.why}
        </p>
        {current.stop && (
          <p className="rounded-lg border-l-4 border-rose-500 bg-rose-500/10 px-3 py-2">
            <strong>Stop: </strong>
            {current.stop}
          </p>
        )}
      </div>
      {step === procedureSteps.length - 1 && (
        <Check
          prompt="The new tube is in and the bag feels fine, but the CO₂ trace is flat. The endotracheal tube is still in the larynx. What do you do?"
          options={[
            {
              text: 'Take out the endotracheal tube: it may be blocking the new one',
              why: 'That removes the only airway you know is in the trachea.',
            },
            {
              text: 'Inflate the new cuff further and give larger breaths',
              why: 'If the tube lies in front of the trachea, each breath goes into the neck and chest wall.',
            },
            {
              text: 'Move the circuit back to the endotracheal tube, then look with the bronchoscope',
              why: 'A flat trace means the new tube is outside the trachea until proven otherwise. Ventilate through the airway that works, then find out why.',
            },
            {
              text: 'Get a chest radiograph to see the tube',
              why: 'It takes minutes and cannot tell a tube in the trachea from one lying in front of it.',
            },
          ]}
          answer={2}
        />
      )}
    </LessonFrame>
  )
}
