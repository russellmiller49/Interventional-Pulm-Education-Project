'use client'

import { Check as CheckIcon, X } from 'lucide-react'
import { useState } from 'react'

import { judge, type NeedleSetup } from '../neck/needlePass'
import { Check } from './Check'
import { LessonFrame } from './LessonFrame'
import { NeedleLab } from './NeedleLab'

/** Each start needs different corrections. */
export const needleStarts: NeedleSetup[] = [
  { entry: 6, side: 9, tilt: 0, lean: 0, depth: 0, ettTip: -62 },
  { entry: -34, side: -8, tilt: 50, lean: 10, depth: 0, ettTip: -40 },
  { entry: 2, side: -11, tilt: -10, lean: 14, depth: 0, ettTip: -62 },
]

export function NeedleLesson() {
  const [round, setRound] = useState(0)
  const [setup, setSetup] = useState(needleStarts[0])
  const [checked, setChecked] = useState(false)
  const findings = checked ? judge(setup) : []
  const clean = checked && findings.every(({ ok }) => ok)
  return (
    <LessonFrame
      id="needle"
      stage={
        <NeedleLab
          setup={setup}
          onSetup={(next) => {
            setSetup(next)
            setChecked(false)
          }}
          checked={checked}
          onCheck={() => setChecked(true)}
          onAgain={() => {
            setRound(round + 1)
            setSetup(needleStarts[(round + 1) % needleStarts.length])
            setChecked(false)
          }}
        />
      }
    >
      <p>
        The dilator and the tube follow the needle. Get the tip into the lumen in the midline,
        between rings 2 and 3 or 1 and 2, without touching the endotracheal tube or the back wall.
      </p>
      {checked ? (
        <div aria-live="polite" className="space-y-2">
          <h2>{clean ? 'Clean pass. Pass the wire.' : 'Do not pass a wire yet'}</h2>
          <ul className="!list-none space-y-2 !pl-0">
            {findings.map(({ ok, title, text }) => (
              <li key={title} className="flex gap-2 text-sm leading-6">
                {ok ? (
                  <CheckIcon className="mt-1 h-4 w-4 shrink-0 text-emerald-600" aria-label="Good" />
                ) : (
                  <X className="mt-1 h-4 w-4 shrink-0 text-rose-600" aria-label="Fix" />
                )}
                <span>
                  <strong>{title}.</strong> {text}
                </span>
              </li>
            ))}
          </ul>
          <p className="text-sm">
            {clean
              ? 'Try a new start from the other side.'
              : 'Move a control to go back under the skin and correct it.'}
          </p>
        </div>
      ) : (
        <ol>
          <li>
            <strong>Pull back the endotracheal tube</strong> until the bronchoscope sees the first
            rings.
          </li>
          <li>
            <strong>Press with a fingertip.</strong> The dent on the bronchoscope shows where you
            are. Move until it sits at 12 o’clock between two rings.
          </li>
          <li>
            <strong>Tilt toward the feet</strong> 15 to 30 degrees, then advance while you watch for
            the wall to tent.
          </li>
          <li>
            <strong>Stop when air comes back.</strong> Then check the pass.
          </li>
        </ol>
      )}
      <Check
        prompt="You aspirate air easily, but the bronchoscope does not show the needle. The endotracheal tube tip is just below the puncture level. What do you do first?"
        options={[
          {
            text: 'Pass the wire: air proves the tip is in the trachea',
            why: 'Air also comes from inside the endotracheal tube or its cuff. A wire passed now can thread the tube, and the dilator then follows it.',
          },
          {
            text: 'Take the needle out, pull the tube back until the rings show, and puncture again',
            why: 'You need to see the needle in open trachea. A tube that no longer slides 1 cm in and out has probably been pierced.',
          },
          {
            text: 'Advance 5 mm so the tip clears the tube',
            why: 'That goes through the far side of the tube or into the back wall.',
          },
        ]}
        answer={1}
      />
    </LessonFrame>
  )
}
