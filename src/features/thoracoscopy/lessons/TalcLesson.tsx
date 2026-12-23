'use client'

import { useState } from 'react'

import { Check } from '@/features/tracheostomy/lessons/Check'
import { Segmented, StageButton } from '@/features/tracheostomy/lessons/controls'

import { Console } from '../console/Console'
import { WithSession } from '../console/Stage'
import { useSession, useSnapshot } from '../console/useSession'
import { chests } from '../content/chests'
import { THORACOSCOPY_NUMBERS as N } from '../content/teachingNumbers'
import type { Session } from '../engine/session'
import { LessonFrame } from './LessonFrame'

export function LungTest({ session }: { session: Session }) {
  const shot = useSnapshot(session)
  const [asked, setAsked] = useState(false)
  const settled = asked && shot.open > session.opensTo - 0.05
  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center gap-2">
        <StageButton
          pressed={asked}
          onClick={() => {
            session.setOpen(asked ? 0 : 0.92)
            setAsked(!asked)
          }}
        >
          {asked ? 'Let the lung fall again' : 'Ask for a deep breath and cough'}
        </StageButton>
        <span className="text-sm tabular-nums text-slate-200">
          Lung {Math.round(shot.open * 100)}% up
        </span>
      </div>
      <p className="text-sm text-slate-200" aria-live="polite">
        {settled &&
          (session.opensTo > 0.6
            ? 'It comes up to the chest wall. Talc has two surfaces to join.'
            : 'A peel holds it down, well short of the chest wall.')}
      </p>
    </div>
  )
}

export function TalcLesson() {
  const state = useSession('talc', chests.metastases, { kind: 'rigid-30' })
  const [patient, setPatient] = useState<'metastases' | 'mesothelioma'>('metastases')
  return (
    <LessonFrame
      id="talc"
      stage={
        <WithSession state={state}>
          {(s) => (
            <Console
              session={s}
              tools={patient === 'metastases' ? ['none', 'talc'] : []}
              extra={
                <div className="space-y-3">
                  <Segmented
                    label="Patient"
                    value={patient}
                    options={[
                      { id: 'metastases', label: 'Breast cancer' },
                      { id: 'mesothelioma', label: 'Mesothelioma' },
                    ]}
                    onChange={(id) => {
                      setPatient(id)
                      s.setTool('none')
                      s.load(chests[id])
                    }}
                  />
                  <LungTest key={patient} session={s} />
                </div>
              }
            />
          )}
        </WithSession>
      }
    >
      <h2>Will the lung come up?</h2>
      <p>
        Talc joins two pleural surfaces, so they have to touch. It needs contact over{' '}
        {N.value('talc-contact')}. Test both patients.
      </p>
      <p>
        Your eye is a poor judge of trapped lung. If in doubt, look at the radiograph once the tube
        is in, and give talc as a slurry then.
      </p>
      <h2>Dust the pleura</h2>
      <p>
        Drain to dryness, let the lung fall again, then spray {N.value('talc-dose')} over every
        surface. Keep the tip moving and turn toward the apex, the back and the diaphragm.
      </p>
      <p>
        Pain and fever are common: one series recorded fever in {N.value('fever')} after
        pleurodesis. Give analgesia before you spray.
      </p>
      <p>
        <strong>Poudrage or slurry?</strong> In TAPPS, failure at 90 days was {N.value('tapps')}. If
        you are already inside, use poudrage. It is no reason to go in.
      </p>
      <h2>The tube</h2>
      <ul>
        <li>{N.value('tube-size')} through the port, with its tip toward the apex.</li>
        <li>Chest radiograph {N.value('first-film')}, then again at 24 to 48 hours.</li>
        <li>Suction: {N.value('suction')}.</li>
        <li>
          Out when the lung is up, there is no air leak and the output is {N.value('tube-out')}.
        </li>
      </ul>
      <Check
        prompt="In the patient with mesothelioma the lung stops a third of the way up. Breathlessness is the problem to solve. What do you offer?"
        options={[
          {
            text: 'A full dose of talc now, with strong suction on the tube afterward',
            why: 'Suction does not free a lung held by a peel, and talc cannot join surfaces that do not touch.',
          },
          {
            text: 'Double the talc to make up for the poor contact',
            why: 'More talc adds risk. Contact is what is missing.',
          },
          {
            text: 'An indwelling pleural catheter',
            why: 'It drains fluid at home for as long as it forms, and does not depend on the lung touching the wall.',
          },
        ]}
        answer={2}
      />
    </LessonFrame>
  )
}
