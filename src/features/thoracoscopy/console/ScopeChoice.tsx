'use client'

import { useEffect, useState } from 'react'

import { cn } from '@/lib/cn'

import { THORACOSCOPY_NUMBERS as N } from '../content/teachingNumbers'
import type { Session } from '../engine/session'
import type { ChestViewpoint } from '../scene/ChestScene'
import { ChestView } from './ChestView'

type Choice = 'rigid' | 'flexible'

const VIEW: ChestViewpoint = { from: [-0.5, -0.2, 1], target: [-148, -16, 0], width: 310 }

const CARDS: { id: Choice; name: string; line: string; facts: [string, string][] }[] = [
  {
    id: 'rigid',
    name: 'Rigid',
    line: 'A straight 7 mm telescope. Change between a 0° and a 30° lens whenever you like.',
    facts: [
      ['Looks', 'Straight ahead, or around corners by turning the 30° lens'],
      [
        'Forceps',
        `Large. In one study ${N.value('fat-rigid')} of samples reached the fat beneath the pleura`,
      ],
      ['Suits', 'Thick, firm pleura, or a need for a lot of tissue'],
    ],
  },
  {
    id: 'flexible',
    name: 'Flex-rigid (semi-rigid)',
    line: 'A 7 mm shaft with a tip that bends, held and steered like a bronchoscope.',
    facts: [
      ['Looks', 'Wherever the last 5 cm bends: 160° up, 130° down'],
      [
        'Forceps',
        `Small, to fit the channel. In the same study flexible forceps reached fat in ${N.value('fat-flexible')}`,
      ],
      ['Suits', 'Corners a straight shaft cannot face, such as beside the port'],
    ],
  },
]

/** Shows each scope in the port and lets the learner go in with one of them. */
export function ScopeChoice({
  session,
  onChoose,
}: {
  session: Session
  onChoose: (choice: Choice) => void
}) {
  const [choice, setChoice] = useState<Choice>('rigid')
  useEffect(() => {
    session.setKind(choice === 'rigid' ? 'rigid-30' : 'semi-rigid')
    session.place({
      sleeve: 12,
      along: 0,
      across: 0,
      // Between the chest wall and the lung, which has not fallen yet.
      depth: choice === 'rigid' ? 26 : 45,
      roll: 0,
      flex: choice === 'rigid' ? 0 : 115,
    })
  }, [choice, session])
  return (
    <div className="flex h-full min-h-0 flex-col gap-3 p-3 lg:p-4">
      <ChestView
        session={session}
        view={VIEW}
        label={`The ${choice === 'rigid' ? 'rigid' : 'flex-rigid'} scope in its port`}
        className="min-h-[12rem] flex-1 overflow-hidden rounded-2xl bg-slate-950/40 ring-1 ring-white/10"
      />
      <div role="group" aria-label="Scope" className="grid gap-3 sm:grid-cols-2">
        {CARDS.map(({ id, name, line, facts }) => (
          <button
            key={id}
            type="button"
            aria-pressed={choice === id}
            onClick={() => setChoice(id)}
            className={cn(
              'flex flex-col justify-start rounded-2xl border p-4 text-left transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-300',
              choice === id
                ? 'border-cyan-300 bg-cyan-300/10'
                : 'border-white/15 bg-slate-950/50 hover:border-white/40',
            )}
          >
            <span className="block text-base font-semibold text-white">{name}</span>
            <span className="mt-1 block text-sm leading-5 text-slate-200">{line}</span>
            <span className="mt-2 block space-y-1 text-sm leading-5">
              {facts.map(([label, text]) => (
                <span key={label} className="grid grid-cols-[4.25rem_1fr] gap-2">
                  <span className="text-slate-400">{label}</span>
                  <span className="text-slate-100">{text}</span>
                </span>
              ))}
            </span>
          </button>
        ))}
      </div>
      <button
        type="button"
        onClick={() => {
          session.setKind(choice === 'rigid' ? 'rigid-30' : 'semi-rigid')
          onChoose(choice)
        }}
        className="h-11 rounded-lg bg-cyan-300 px-4 text-sm font-semibold text-slate-950 hover:bg-cyan-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
      >
        {choice === 'rigid' ? 'Go in with the rigid scope' : 'Go in with the flex-rigid scope'}
      </button>
    </div>
  )
}
