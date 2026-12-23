'use client'

import { useEffect, useState } from 'react'

import { cn } from '@/lib/cn'

import { Console } from '../console/Console'
import { WithSession } from '../console/Stage'
import { useSession } from '../console/useSession'
import { candidates } from '../content/candidates'
import { chests } from '../content/chests'
import { THORACOSCOPY_NUMBERS as N } from '../content/teachingNumbers'
import { LessonFrame } from './LessonFrame'

function Candidates() {
  const [picks, setPicks] = useState<Record<string, boolean>>({})
  return (
    <div className="space-y-3">
      {candidates.map(({ id, title, story, yes, why }) => {
        const pick = picks[id]
        const done = pick !== undefined
        return (
          <div key={id} className="rounded-xl border border-border p-3 text-sm leading-6">
            <p className="font-semibold">{title}</p>
            <p>{story}</p>
            <div role="group" aria-label={title} className="mt-2 flex gap-2">
              {[true, false].map((value) => (
                <button
                  key={String(value)}
                  type="button"
                  aria-pressed={pick === value}
                  aria-disabled={done}
                  onClick={() => !done && setPicks({ ...picks, [id]: value })}
                  className={cn(
                    'rounded-lg border px-3 py-1 font-medium focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
                    !done && 'border-border hover:border-primary/60',
                    done && value === yes && 'border-emerald-500 bg-emerald-500/10',
                    done && value !== yes && pick === value && 'border-rose-500 bg-rose-500/10',
                    done && value !== yes && pick !== value && 'border-border opacity-60',
                  )}
                >
                  {value ? 'Thoracoscopy' : 'Something else'}
                </button>
              ))}
            </div>
            <p aria-live="polite" className={cn(done && 'mt-2')}>
              {done && why}
            </p>
          </div>
        )
      })}
    </div>
  )
}

export function PurposeLesson() {
  const state = useSession('purpose', chests.metastases, { kind: 'rigid-30' })
  const { session } = state
  useEffect(() => {
    const pose = session?.showcase()
    if (pose) session?.place(pose)
  }, [session])
  return (
    <LessonFrame
      id="purpose"
      stage={<WithSession state={state}>{(s) => <Console session={s} />}</WithSession>}
    >
      <p>
        This patient’s fluid was negative for cancer twice. Look at the pleura: drag on the picture
        and scroll to go closer.
      </p>
      <p>
        Deposits are patchy and sit low at the back. Fluid may carry no cells from them, and a blind
        needle passes between them. Thoracoscopy lets you see them and choose.
      </p>
      <h2>What it adds</h2>
      <ul>
        <li>
          The first fluid sample finds {N.value('cytology-first')} of malignant effusions, and only{' '}
          {N.value('cytology-mesothelioma')} of mesotheliomas.
        </li>
        <li>Thoracoscopy finds {N.value('yield-malignancy')} of pleural malignancy.</li>
        <li>
          If imaging shows fluid and no lesion, it clearly beats a needle:{' '}
          {N.value('needle-no-target')}. If there is a lesion to aim at, the two are close:{' '}
          {N.value('needle-target')}.
        </li>
        <li>In the same sitting it drains the chest and can give talc.</li>
      </ul>
      <h2>What it costs</h2>
      <p>
        Deaths: {N.value('mortality')}, nine of the 16 in one trial of ungraded talc. Major
        complications: {N.value('major-complications')}. Pain and a night or two in hospital are
        usual, though selected patients go home the same day.
      </p>
      <h2>Do not start if</h2>
      <ul>
        <li>the lung is stuck to the chest wall all around</li>
        <li>respiratory failure, shock or bleeding risk has not been corrected</li>
        <li>the patient cannot lie on the side, cannot stop coughing, or does not consent</li>
      </ul>
      <p>
        Saturation should be {N.value('oxygen-before')}. Correct {N.value('clotting-limits')}.
        Clopidogrel: {N.value('stop-clopidogrel')}. Anticoagulants: stop{' '}
        {N.value('stop-anticoagulant')}.
      </p>
      <h2>Who gains?</h2>
      <Candidates />
    </LessonFrame>
  )
}
