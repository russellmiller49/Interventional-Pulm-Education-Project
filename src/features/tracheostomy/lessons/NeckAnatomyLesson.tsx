'use client'

import { useState } from 'react'

import type { Structure } from '../neck/structures'
import { AnatomyLab } from './AnatomyLab'
import { Check } from './Check'
import { LessonFrame } from './LessonFrame'

export function NeckAnatomyLesson() {
  const [structure, setStructure] = useState<Structure>()
  return (
    <LessonFrame id="neck-anatomy" stage={<AnatomyLab onSelect={setStructure} />}>
      <p>
        A tracheostomy passes through skin, fat, the gap between the strap muscles and usually the
        thyroid isthmus before it reaches the trachea. Everything that bleeds or matters is either
        off the midline or too low.
      </p>
      <div
        aria-live="polite"
        className="rounded-xl border border-primary/30 bg-primary/5 p-4 text-sm leading-6"
      >
        {structure ? (
          <>
            <h2>{structure.name}</h2>
            <p className="mt-1">{structure.note}</p>
          </>
        ) : (
          <p>
            <strong>Slide the dissector to take off a layer, then click any structure</strong> to
            see what it means for the procedure. When you are ready, press <em>Find it</em>.
          </p>
        )}
      </div>
      <h2>Count down from the cricoid</h2>
      <ol>
        <li>Find the thyroid notch and run a finger down the midline.</li>
        <li>The first soft gap is the cricothyroid membrane. Leave it for emergencies.</li>
        <li>The next firm ring is the cricoid.</li>
        <li>
          Below it, count tracheal rings. The puncture goes{' '}
          <strong>between rings 2 and 3, or between 1 and 2</strong>.
        </li>
      </ol>
      <h2>Why not higher or lower</h2>
      <ul>
        <li>
          <strong>Higher:</strong> a tube against the cricoid or first ring risks subglottic
          stenosis.
        </li>
        <li>
          <strong>Lower:</strong> below ring 3 the trachea runs deeper, more veins cross it, and the
          innominate artery is nearer. In cadavers the artery lay below as few as 3 rings and as
          many as 10, so scan for it.
        </li>
        <li>
          <strong>Off the midline:</strong> thyroid lobe, anterior jugular vein, then carotid.
        </li>
      </ul>
      <Check
        prompt="The bronchoscope shows your needle entering at 12 o'clock through the space below ring 1. What has the needle most likely passed through on the way?"
        options={[
          {
            text: 'Skin, sternohyoid muscle belly, thyroid lobe',
            why: 'Muscle belly and lobe lie to each side. A needle that stays in the midline goes between the strap muscles.',
          },
          {
            text: 'Skin, fat, the raphe between the strap muscles, and the edge of the isthmus',
            why: 'That is the midline route. The isthmus lies over rings 2 and 3, so its upper edge is often in the path just above.',
          },
          {
            text: 'Skin, platysma, cricothyroid membrane',
            why: 'The cricothyroid membrane is above the cricoid. Below ring 1 you are one level lower.',
          },
          {
            text: 'Skin, sternomastoid, carotid sheath',
            why: 'Those lie 2 to 3 cm lateral. A needle there would never show at 12 o’clock.',
          },
        ]}
        answer={1}
      />
    </LessonFrame>
  )
}
