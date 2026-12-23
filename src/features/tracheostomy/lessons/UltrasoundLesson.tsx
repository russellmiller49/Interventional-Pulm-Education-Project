'use client'

import { useState } from 'react'

import { judgeMark, type NeckId, patientNecks } from '../content/necks'
import { Check } from './Check'
import { LessonFrame } from './LessonFrame'
import { UltrasoundLab } from './UltrasoundLab'

const decisions: Record<NeckId, Parameters<typeof Check>[0]> = {
  usual: {
    prompt: 'Patient A: what does this scan let you do?',
    options: [
      {
        text: 'Go ahead between rings 2 and 3 with a standard tube',
        why: 'The space is clear of vessels and the airway is about 1.6 cm from the skin, well within the reach of a standard tube.',
      },
      {
        text: 'Move to the cricothyroid membrane, because the isthmus covers the space',
        why: 'The isthmus lies here in almost everyone and is not a reason to go above the cricoid.',
      },
      {
        text: 'Refer for surgery, because thyroid tissue lies in the path',
        why: 'A normal isthmus is expected in the path. Surgery is for a goiter, a mass or a vessel you cannot avoid.',
      },
    ],
    answer: 0,
  },
  'high-innominate': {
    prompt:
      'Patient B: the innominate artery comes in from the patient’s right beside ring 4 and crosses the midline at ring 5. What now?',
    options: [
      {
        text: 'Puncture between rings 3 and 4, away from the cricoid',
        why: 'That moves the puncture, the dilator and the cuff onto the artery.',
      },
      {
        text: 'Keep the percutaneous plan between rings 2 and 3 and dilate gently',
        why: 'The dilator and the tube run 5 cm or more down the trachea from the puncture, straight past an artery that lies on the front wall there.',
      },
      {
        text: 'Stop the bedside plan and ask for an open tracheostomy',
        why: 'A pulsatile vessel at the lower edge of the field is a relative contraindication to the percutaneous route. A surgeon can see it, stay above it and choose the tube length.',
      },
    ],
    answer: 2,
  },
  deep: {
    prompt: 'Patient C: the airway lies about 4 cm from the skin at rings 2 to 3. What changes?',
    options: [
      {
        text: 'Nothing. Push the flange in until a standard tube fits',
        why: 'The shaft before the bend is too short. The tip ends up against the back wall or slips out when the patient moves.',
      },
      {
        text: 'Have a tube with extra length before the bend open and ready',
        why: 'Extra proximal length spans the thick neck and keeps the curve in the trachea. In a CT series, about 1 patient in 5 needed a longer tube once the distance passed 3.9 cm with the arms down.',
      },
      {
        text: 'Use a tube with extra length beyond the bend',
        why: 'Distal length reaches further down the trachea. It does not help cross a thick neck.',
      },
    ],
    answer: 1,
  },
}

export function UltrasoundLesson() {
  const [neck, setNeck] = useState<NeckId>('usual')
  const [mark, setMark] = useState<number>()
  const patient = patientNecks.find(({ id }) => id === neck) ?? patientNecks[0]
  const verdict = mark === undefined ? undefined : judgeMark(neck, mark)
  return (
    <LessonFrame
      id="ultrasound"
      stage={<UltrasoundLab neck={neck} onNeck={setNeck} mark={mark} onMark={setMark} />}
    >
      <p>
        Two minutes with a linear probe answer three questions: which space, what is in the way, and
        how deep is the airway.
      </p>
      <div className="rounded-xl border border-primary/30 bg-primary/5 p-4 text-sm leading-6">
        <h2>{patient.tab}</h2>
        <p>{patient.story}</p>
        <p className="mt-2">
          <strong>
            Slide the probe down from the thyroid cartilage, count the rings, and press “Puncture
            here” at the level you want.
          </strong>
        </p>
        <p aria-live="polite" className={verdict ? 'mt-2 font-medium' : 'sr-only'}>
          {verdict && (
            <span
              className={
                verdict.ok
                  ? 'text-emerald-700 dark:text-emerald-300'
                  : 'text-rose-700 dark:text-rose-300'
              }
            >
              {verdict.text}
            </span>
          )}
        </p>
      </div>
      {verdict?.ok && <Check key={neck} {...decisions[neck]} />}
      <h2>What you are looking at</h2>
      <ul>
        <li>
          <strong>Thyroid cartilage:</strong> an upside-down V.
        </li>
        <li>
          <strong>Cricoid:</strong> a thick dark arch, the biggest ring you will see.
        </li>
        <li>
          <strong>Tracheal ring:</strong> a thin dark arch with a bright line just behind it. The
          line is air. The repeating bands below it are echoes, not anatomy.
        </li>
        <li>
          <strong>Space between rings:</strong> the bright line without the dark arch.
        </li>
        <li>
          <strong>Vessels:</strong> black circles. Press with the probe, or use color: veins
          flatten, arteries pulse.
        </li>
      </ul>
      <p>
        In a French expert guideline ultrasound guidance is suggested because it lowered
        complications (14.5% versus 26% with landmarks). A trial of 118 patients found it no worse
        than bronchoscopy. They do different jobs: ultrasound plans the path, and the bronchoscope
        proves where the needle, wire and tube are.
      </p>
    </LessonFrame>
  )
}
