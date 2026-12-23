'use client'

import { useState } from 'react'

import { Check } from '@/features/tracheostomy/lessons/Check'

import { Console } from '../console/Console'
import { WithSession } from '../console/Stage'
import { SurveyList } from '../console/Survey'
import { useSession, useSnapshot } from '../console/useSession'
import { chests } from '../content/chests'
import type { Zone } from '../engine/anatomy'
import { ZONE_NAMES } from '../engine/naming'
import { SURVEY, surveyed, type Session } from '../engine/session'
import type { Vec3 } from '../engine/vec'
import { VIEWS } from '../scene/ChestScene'
import { LessonFrame } from './LessonFrame'

/** Shows the learner to whatever is left unseen in a region. */
export function useGuide(session: Session | null) {
  const [zone, setZone] = useState<Zone | null>(null)
  const [target, setTarget] = useState<Vec3 | null>(null)
  const [note, setNote] = useState('')
  const guide = (next: Zone) => {
    if (!session) return
    setZone(next)
    if (surveyed(session.snapshot().seen, next) >= 1) {
      setTarget(null)
      setNote(`${ZONE_NAMES[next]}: seen.`)
      return
    }
    const missed = session.missed(next)
    setTarget(missed?.sample.p ?? null)
    setNote(
      missed
        ? `Follow the arrow to the part of this region you have not seen.`
        : 'The rest of this region is out of reach from this port with this scope. Try another scope. Some ports never show it all.',
    )
  }
  const clear = () => {
    setZone(null)
    setTarget(null)
    setNote('')
  }
  return { zone, target, note, guide, clear }
}

export function SurveyProgress({
  session,
  guide,
}: {
  session: Session
  guide: ReturnType<typeof useGuide>
}) {
  const shot = useSnapshot(session)
  const left = SURVEY.filter((zone) => surveyed(shot.seen, zone) < 1)
  return (
    <>
      <SurveyList session={session} active={guide.zone} onPick={guide.guide} />
      <p aria-live="polite" className="text-sm leading-6">
        {left.length === 0
          ? 'Complete: all seven regions seen.'
          : guide.note || `${SURVEY.length - left.length} of ${SURVEY.length} regions complete.`}
      </p>
    </>
  )
}

export function SurveyLesson() {
  const state = useSession('survey', chests.sparse, { kind: 'rigid-30' })
  const { session } = state
  const guide = useGuide(session)
  return (
    <LessonFrame
      id="survey"
      stage={
        <WithSession state={state}>
          {(s) => (
            <Console
              session={s}
              kinds={['rigid-30', 'semi-rigid']}
              target={guide.target}
              chest={{ coverage: true, view: VIEWS.cut, shell: 'open' }}
            />
          )}
        </WithSession>
      }
    >
      <p>
        No society recommends one order. What matters is that you have one, and that it leaves
        nothing out. This one works from the feet up:
      </p>
      <p className="font-medium">
        Diaphragm and recess → posterior wall and gutter → lateral wall → apex → anterior wall →
        mediastinum. Then look over the lung.
      </p>
      <p>
        Pleura turns blue in the chest view once you have seen it well. Press a region to be guided
        to what is left.
      </p>
      {session && <SurveyProgress session={session} guide={guide} />}
      <Check
        prompt="Which region hides early metastases most often?"
        options={[
          {
            text: 'The apex',
            why: 'It has to be seen, but it is not where early deposits collect.',
          },
          {
            text: 'The anterior wall behind the costal cartilages, up to the sternum',
            why: 'It is easy to see from the usual port and seldom the first place involved.',
          },
          {
            text: 'The posterior and lowest pleura, down to the recess',
            why: 'Early deposits favor the low posterior pleura and the diaphragm. This chest has a few there: did you see them?',
          },
        ]}
        answer={2}
      />
    </LessonFrame>
  )
}
