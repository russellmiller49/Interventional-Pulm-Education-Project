'use client'

import { useEffect } from 'react'

import { Check } from '@/features/tracheostomy/lessons/Check'
import { cn } from '@/lib/cn'

import { Console } from '../console/Console'
import { SampleTray } from '../console/SampleTray'
import { WithSession } from '../console/Stage'
import { useSession, useSnapshot } from '../console/useSession'
import { judgeBite } from '../content/bites'
import { chests } from '../content/chests'
import { THORACOSCOPY_NUMBERS as N } from '../content/teachingNumbers'
import type { Session } from '../engine/session'
import { LessonFrame } from './LessonFrame'

const GOAL = 5

export function BiteList({ session }: { session: Session }) {
  const { bites } = useSnapshot(session)
  const good = bites.filter((bite) => judgeBite(bite).good).length
  return (
    <div aria-live="polite" className="space-y-2">
      <p className="font-semibold">
        {good} of {GOAL} good samples
      </p>
      <SampleTray bites={bites} />
      <div className="space-y-1.5">
        {bites
          .map((bite, i) => ({ verdict: judgeBite(bite), i, lesion: bite.lesion }))
          .reverse()
          .slice(0, 4)
          .map(({ verdict, i, lesion }) => (
            <p
              key={i}
              className={cn(
                'rounded-lg border-l-4 px-3 py-1.5 text-sm leading-6',
                verdict.good
                  ? 'border-emerald-500 bg-emerald-500/10'
                  : 'border-amber-500 bg-amber-500/10',
              )}
            >
              <strong>
                {i + 1}. {verdict.title}
                {lesion && verdict.good ? ', on a deposit' : ''}.
              </strong>{' '}
              {verdict.text}
            </p>
          ))}
      </div>
    </div>
  )
}

export function BiopsyLesson() {
  const state = useSession('biopsy', chests.metastases, { kind: 'rigid-30' })
  const { session } = state
  useEffect(() => {
    const pose = session?.showcase()
    if (pose) session?.place(pose)
  }, [session])
  return (
    <LessonFrame
      id="biopsy"
      stage={
        <WithSession state={state}>
          {(s) => (
            <Console
              session={s}
              kinds={['rigid-30', 'semi-rigid']}
              tools={['none', 'forceps', 'suction']}
            />
          )}
        </WithSession>
      }
    >
      <p>
        Choose <strong>Forceps</strong>, bring a deposit into the small ring, go in until the jaws
        reach it, and bite. Take five good samples. Then change scope, bite again, and compare the
        size.
      </p>
      {session && <BiteList session={session} />}
      <h2>How to take one</h2>
      <ol>
        <li>Press the closed forceps on the pleura and feel for hard rib.</li>
        <li>Open, grip the pleura on the flat of the rib, then lift and peel along it.</li>
        <li>Go deep enough to bring fat. The pathologist needs it to judge invasion.</li>
        <li>
          Look at the site before you move on. A slow ooze stops by itself. A pulsing jet does not.
        </li>
      </ol>
      <p>
        Take {N.value('biopsy-number')} samples, from more than one site. Put some in formalin and
        some in saline for culture.
      </p>
      <p>
        <strong>Leave alone:</strong> lung, heart and vessels, the interspaces, and plaques.
        Guidelines differ on the diaphragm; if the same disease lies on a rib, take it there.
      </p>
      <p>
        The artery lies bare in the interspace {N.value('artery-exposed')}. Keep entry and biopsies
        lateral to that whenever the disease allows.
      </p>
      <Check
        prompt="The largest deposits are on the posterior wall, 3 cm from the spine. Smaller ones run out along the 8th rib to the posterior axillary line. Where do you put the forceps?"
        options={[
          {
            text: 'On a smaller deposit on the flat of the 8th rib, near the posterior axillary line',
            why: 'Bone behind it, and the artery is tucked under the rib by then. A smaller deposit gives the same diagnosis.',
          },
          {
            text: 'On the largest deposit, which fills an interspace 3 cm from the spine',
            why: 'The artery crosses the interspace uncovered here. Size is not worth that risk.',
          },
          {
            text: 'On the flat of the rib, 3 cm from the spine',
            why: 'Bone helps, but here the artery crosses the open space beside it, and the sympathetic chain lies on the rib heads.',
          },
          {
            text: 'On the lower edge of the 8th rib, near the posterior axillary line',
            why: 'The vein, artery and nerve run along that edge.',
          },
        ]}
        answer={0}
      />
    </LessonFrame>
  )
}
