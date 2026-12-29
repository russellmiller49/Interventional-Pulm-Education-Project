'use client'

import { Check as CheckIcon } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'

import { cn } from '@/lib/cn'

import { Console } from '../console/Console'
import { useSession, useSnapshot } from '../console/useSession'
import { WithSession } from '../console/Stage'
import { chests } from '../content/chests'
import { type Landmark, landmarks } from '../content/landmarks'
import { nameAt } from '../engine/naming'
import type { Session } from '../engine/session'
import type { ScopePose } from '../engine/scope'
import { add, distance, scale, type Vec3 } from '../engine/vec'
import { LessonFrame } from './LessonFrame'

const matches = (mark: Landmark, looking: { id: string; zone: string } | null) =>
  mark.id === 'recess' ? looking?.zone === 'recess' : looking?.id === mark.id

/** Where to look, and the pose that shows it. */
function route(session: Session, mark: Landmark): { p: Vec3; pose: ScopePose } | null {
  const { anatomy } = session
  let spare: { p: Vec3; pose: ScopePose } | null = null
  const fits = anatomy.samples.filter((s) => {
    if (s.part !== mark.part || (mark.zone && s.zone !== mark.zone)) return false
    if (mark.id === 'recess') return true
    if (mark.id === 'fissure') return s.zone === 'lung-middle'
    return nameAt(anatomy, s, 0).id === mark.id
  })
  if (!fits.length) return null
  const middle = scale(
    fits.reduce<Vec3>((m, s) => add(m, s.p), [0, 0, 0]),
    1 / fits.length,
  )
  const near = [...fits].sort((a, b) => distance(a.p, middle) - distance(b.p, middle))
  for (let i = 0; i < near.length; i += Math.max(1, Math.floor(near.length / 24))) {
    const pose = session.poseFor(near[i], 46)
    if (!pose) continue
    const seen = session.seenFrom(pose)
    const found = { p: near[i].p, pose }
    if (seen && (mark.id === 'fissure' || matches(mark, seen))) return found
    spare ??= found
  }
  return spare
}

function Finder({ session, onFound }: { session: Session; onFound: (id: string) => void }) {
  const shot = useSnapshot(session)
  const near = shot.looking && shot.looking.distance < 85 ? shot.looking : null
  const met = landmarks.find((mark) => mark.quiz && matches(mark, near))?.id
  useEffect(() => {
    if (!met) return
    const timer = setTimeout(() => onFound(met), 600)
    return () => clearTimeout(timer)
  }, [met, onFound])
  return null
}

const asked = landmarks.filter((mark) => mark.quiz)

export function InsideLesson() {
  const state = useSession('inside', chests.healthy, { kind: 'semi-rigid' })
  const [mode, setMode] = useState<'tour' | 'find'>('tour')
  const [current, setCurrent] = useState<Landmark | null>(null)
  const [found, setFound] = useState<string[]>([])
  const { session } = state
  const routes = useMemo(
    () => session && new Map(landmarks.map((mark) => [mark.id, route(session, mark)])),
    [session],
  )
  const add1 = useMemo(
    () => (id: string) => setFound((list) => (list.includes(id) ? list : [...list, id])),
    [],
  )
  return (
    <LessonFrame
      id="inside"
      stage={
        <WithSession state={state}>
          {(s) => (
            <>
              <Console
                session={s}
                names={mode === 'tour'}
                target={mode === 'tour' && current ? routes?.get(current.id)?.p : null}
              />
              {mode === 'find' && <Finder session={s} onFound={add1} />}
            </>
          )}
        </WithSession>
      }
    >
      <p>
        The patient lies on the left side with the right side up. Air has entered, and the right
        lung has fallen onto its root. The scope comes in from the ceiling through the 6th
        interspace.
      </p>
      <p>
        So the mediastinum is the floor of the chest, and fluid and blood run down to it. Head,
        feet, front and back are marked round the rim.
      </p>
      <div
        role="group"
        aria-label="Mode"
        className="grid grid-cols-2 gap-1 rounded-lg bg-muted p-1"
      >
        {(
          [
            ['tour', 'Show me'],
            ['find', 'Let me find them'],
          ] as const
        ).map(([id, label]) => (
          <button
            key={id}
            type="button"
            aria-pressed={mode === id}
            onClick={() => setMode(id)}
            className={cn(
              'rounded-md px-3 py-1.5 text-sm font-semibold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
              mode === id ? 'bg-background shadow-sm' : 'text-muted-foreground',
            )}
          >
            {label}
          </button>
        ))}
      </div>
      {mode === 'tour' ? (
        <div className="space-y-1.5">
          {landmarks.map((mark) => {
            const open = current?.id === mark.id
            return (
              <button
                key={mark.id}
                type="button"
                aria-expanded={open}
                onClick={() => {
                  setCurrent(mark)
                  const to = routes?.get(mark.id)
                  if (to) session?.fly(to.pose)
                }}
                className={cn(
                  'block w-full rounded-lg border px-3 py-2 text-left text-sm leading-6 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
                  open ? 'border-primary bg-primary/10' : 'border-border hover:border-primary/60',
                )}
              >
                <span className="font-semibold">{mark.name}</span>
                {open && <span className="block">{mark.text}</span>}
              </button>
            )
          })}
        </div>
      ) : (
        <div className="space-y-3">
          <p>
            Put the small ring in the middle of the picture on each one and hold it there for a
            moment.
          </p>
          <div className="space-y-1.5" aria-live="polite">
            {asked.map((mark) => {
              const done = found.includes(mark.id)
              return (
                <p
                  key={mark.id}
                  className={cn(
                    'flex items-start gap-2 rounded-lg border px-3 py-2 text-sm leading-6',
                    done ? 'border-emerald-500 bg-emerald-500/10' : 'border-border',
                  )}
                >
                  <CheckIcon
                    className={cn(
                      'mt-1 h-4 w-4 shrink-0',
                      done ? 'text-emerald-600' : 'text-muted-foreground/30',
                    )}
                    aria-label={done ? 'Found' : 'Not yet'}
                  />
                  {mark.quiz}
                </p>
              )
            })}
          </div>
          {found.length === asked.length && (
            <p>
              <strong>All five found.</strong> From here on, name what is under the forceps before
              you close them.
            </p>
          )}
        </div>
      )}
    </LessonFrame>
  )
}
