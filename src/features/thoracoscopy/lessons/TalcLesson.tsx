'use client'

import { useState } from 'react'

import { Check } from '@/features/tracheostomy/lessons/Check'
import { Segmented, StageButton } from '@/features/tracheostomy/lessons/controls'

import { Console } from '../console/Console'
import { WithSession } from '../console/Stage'
import { useSession, useSnapshot } from '../console/useSession'
import { chests } from '../content/chests'
import { THORACOSCOPY_NUMBERS as N } from '../content/teachingNumbers'
import { coated, type Session, TALC_ZONES } from '../engine/session'
import { Item } from './Item'
import { LessonFrame } from './LessonFrame'
import { TalcProgress, useTalcGuide } from './SurveyLesson'

export function LungTest({
  session,
  onAsk,
  plain,
}: {
  session: Session
  onAsk?: () => void
  /** Say only what is seen, and leave the talc decision to the learner. */
  plain?: boolean
}) {
  const shot = useSnapshot(session)
  const [asked, setAsked] = useState(false)
  const settled = asked && shot.open > session.rises - 0.05
  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center gap-2">
        <StageButton
          pressed={asked}
          onClick={() => {
            session.setOpen(asked ? 0 : 0.92)
            setAsked(!asked)
            onAsk?.()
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
          (session.walled
            ? 'Fluid still walled off in pockets holds it down. Open them first.'
            : session.flooded
              ? 'Fluid still holds it down. Drain it first.'
              : session.opensTo > 0.6
                ? plain
                  ? 'It comes up to the chest wall.'
                  : 'It comes up to the chest wall. Talc has two surfaces to join.'
                : 'A peel holds it down, well short of the chest wall.')}
      </p>
    </div>
  )
}

const WET = {
  ...chests.metastases,
  fluid: { ml: 260, colour: '#8d2f1d', clear: 0.055 },
}

function Steps({
  session,
  tested,
  guide,
}: {
  session: Session
  tested: boolean
  guide: ReturnType<typeof useTalcGuide>
}) {
  const shot = useSnapshot(session)
  return (
    <>
      <ol className="!list-none space-y-1 !pl-0">
        <Item done={tested}>Ask for a cough: does the lung come up?</Item>
        <Item done={shot.fluid === 0}>
          <strong>Suction</strong> the last of the fluid from the gutter.
        </Item>
        <Item done={tested && shot.open < 0.1}>Let the lung fall again.</Item>
        <Item done={shot.analgesia}>
          Choose <strong>Talc</strong> and give more analgesia before the first puff. Talc on the
          pleura hurts.
        </Item>
        <Item done={TALC_ZONES.every((zone) => coated(shot.dust, zone) >= 1)}>
          Spray in short bursts, and move between them.
        </Item>
      </ol>
      <TalcProgress session={session} guide={guide} />
    </>
  )
}

export function TalcLesson() {
  const [patient, setPatient] = useState<'metastases' | 'mesothelioma'>('metastases')
  const [attempt, setAttempt] = useState(0)
  const [tested, setTested] = useState(false)
  const key = `talc-${patient}-${attempt}`
  const state = useSession(key, patient === 'metastases' ? WET : chests.mesothelioma, {
    kind: 'rigid-30',
  })
  const { session } = state
  const guide = useTalcGuide(session)
  const start = (next: typeof patient) => {
    setPatient(next)
    setAttempt(attempt + 1)
    setTested(false)
    guide.clear()
  }
  return (
    <LessonFrame
      id="talc"
      stage={
        <WithSession state={state}>
          {(s) => (
            <Console
              key={key}
              session={s}
              kinds={['rigid-0', 'rigid-30', 'semi-rigid']}
              tools={patient === 'metastases' ? ['none', 'suction', 'talc'] : []}
              target={guide.target}
              extra={
                <div className="space-y-3">
                  <Segmented
                    label="Patient"
                    value={patient}
                    options={[
                      { id: 'metastases', label: 'Breast cancer' },
                      { id: 'mesothelioma', label: 'Mesothelioma' },
                    ]}
                    onChange={start}
                  />
                  <LungTest session={s} onAsk={() => setTested(true)} />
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
        The bottle holds 4 g; the usual dose is {N.value('talc-dose')}. Aim for a thin, even coat on
        the chest wall, the diaphragm and the lung.
      </p>
      {session && patient === 'metastases' && (
        <Steps session={session} tested={tested} guide={guide} />
      )}
      <ul>
        <li>Stay well back from the pleura. Up close, the talc cakes in one place.</li>
        <li>Long bursts fill the chest with powder and hide everything. Stop and let it settle.</li>
        <li>Look around once more at the end, and dust what is still pink.</li>
      </ul>
      <p>
        <button
          type="button"
          className="font-medium text-primary underline underline-offset-2"
          onClick={() => start(patient)}
        >
          Start this patient again
        </button>
      </p>
      <p>
        Pain and fever are common: one series recorded fever in {N.value('fever')} after
        pleurodesis.
      </p>
      <p>
        <strong>Poudrage or slurry?</strong> In TAPPS, failure at 90 days was {N.value('tapps')}. If
        you are already inside, use poudrage. Talc alone is no reason to do a thoracoscopy.
      </p>
      <h2>The tube</h2>
      <ul>
        <li>{N.value('tube-size')} through the port.</li>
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
