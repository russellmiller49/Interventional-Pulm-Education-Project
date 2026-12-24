'use client'

import { useCallback, useEffect, useMemo, useState } from 'react'

import { Check } from '@/features/tracheostomy/lessons/Check'

import { Console } from '../console/Console'
import { WithSession } from '../console/Stage'
import { useSession, useSnapshot } from '../console/useSession'
import { chests } from '../content/chests'
import { THORACOSCOPY_NUMBERS as N } from '../content/teachingNumbers'
import type { Anatomy, Sample } from '../engine/anatomy'
import type { Session } from '../engine/session'
import { distance, type Vec3 } from '../engine/vec'
import { Choices } from './Choices'
import { LessonFrame } from './LessonFrame'

type TargetId = 'gutter' | 'apex' | 'recess' | 'beside'

/** The point of the pleura nearest to a place in the chest. */
function nearest(anatomy: Anatomy, zone: Sample['zone'], p: Vec3) {
  return anatomy.samples
    .filter((s) => s.zone === zone)
    .reduce((best, s) => (distance(s.p, p) < distance(best.p, p) ? s : best))
}

function targetsIn(session: Session): Record<TargetId, Sample> {
  const { anatomy, port } = session
  return {
    gutter: nearest(anatomy, 'posterior', [-52, -10, -80]),
    apex: nearest(anatomy, 'apex', [-60, 105, -20]),
    recess: nearest(anatomy, 'recess', [-95, -110, -60]),
    beside: nearest(anatomy, 'lateral', [port.p[0], port.p[1] + 34, port.p[2] + 26]),
  }
}

const TARGETS: { id: TargetId; title: string; body: string }[] = [
  {
    id: 'gutter',
    title: '1. The gutter beside the spine',
    body: 'Aim down and back. It lies nearly in line with the port, so any scope sees it.',
  },
  {
    id: 'apex',
    title: '2. The apex',
    body: 'Swing the tip toward the head, which means moving your hand toward the feet. Then go in.',
  },
  {
    id: 'recess',
    title: '3. The costophrenic recess',
    body: 'Swing toward the feet and look over the top of the diaphragm.',
  },
  {
    id: 'beside',
    title: '4. The chest wall beside your own port',
    body: 'The lens has to look sideways or back. Try it with the 0° scope first, then change scope: turn the 30° lens toward the wall, or bend the flex-rigid tip.',
  },
]

function Watch({
  session,
  target,
  onReach,
}: {
  session: Session
  target: Sample | null
  onReach: () => void
}) {
  const shot = useSnapshot(session)
  let near = false
  if (target && shot.pose) {
    const o = session.optics()
    const v: Vec3 = [target.p[0] - o.p[0], target.p[1] - o.p[1], target.p[2] - o.p[2]]
    const d = Math.hypot(...v)
    const middle = (v[0] * o.forward[0] + v[1] * o.forward[1] + v[2] * o.forward[2]) / d
    const facing = -(v[0] * target.n[0] + v[1] * target.n[1] + v[2] * target.n[2]) / d
    near =
      middle > 0.955 &&
      d < 95 &&
      facing > 0.12 &&
      session.anatomy.clear(
        o.p,
        [
          target.p[0] + target.n[0] * 1.5,
          target.p[1] + target.n[1] * 1.5,
          target.p[2] + target.n[2] * 1.5,
        ],
        session.open,
      )
  }
  useEffect(() => {
    if (!near) return
    const timer = setTimeout(onReach, 500)
    return () => clearTimeout(timer)
  }, [near, onReach])
  return null
}

export function DrivingLesson() {
  const state = useSession('driving', chests.healthy)
  const { session } = state
  const [current, setCurrent] = useState<TargetId>('gutter')
  const [reached, setReached] = useState<TargetId[]>([])
  const targets = useMemo(() => session && targetsIn(session), [session])
  const target = targets?.[current] ?? null
  const onReach = useCallback(
    () => setReached((list) => (list.includes(current) ? list : [...list, current])),
    [current],
  )
  return (
    <LessonFrame
      id="driving"
      stage={
        <WithSession state={state}>
          {(s) => (
            <>
              <Console
                session={s}
                kinds={['rigid-0', 'rigid-30', 'semi-rigid']}
                target={target?.p}
              />
              <Watch session={s} target={target} onReach={onReach} />
            </>
          )}
        </WithSession>
      }
    >
      <p>
        The rib holds the scope like an oarlock. Your hand moves one way and the tip moves the
        other: to look toward the head, bring the handle toward the feet. Watch it happen in the
        chest view.
      </p>
      <p>
        Bring each target into the middle of the picture. The arrow points the way; a ring marks it
        once it is in view.
      </p>
      <Choices items={TARGETS} current={current} done={reached} onPick={setCurrent} />
      <p aria-live="polite">
        {reached.length === TARGETS.length
          ? 'All four reached. The last one is the reason angled and bending scopes exist.'
          : `${reached.length} of ${TARGETS.length} reached.`}
      </p>
      <h2>The trocar moves too</h2>
      <p>
        It pivots at the chest wall with the scope. If its end crowds the picture, pull it back
        along the scope. The lens can then work close to the chest wall, and a flex-rigid tip can
        bend sooner. About 1 to 3 cm inside the pleural space is usual. Pulled back further than
        that, hold it in place: if it slips out you lose your access, and air tracks into the chest
        wall.
      </p>
      <h2>Which scope</h2>
      <ul>
        <li>
          <strong>Rigid, 0°.</strong> Looks straight ahead. Bright, simple to steer, and takes the
          largest forceps. Blind to the wall around its own port.
        </li>
        <li>
          <strong>Rigid, 30°.</strong> Turn it to look round corners. The picture does not point
          where the shaft goes, so keep the shaft in mind when you push.
        </li>
        <li>
          <strong>Flex-rigid,</strong> also called semi-rigid. The last 5 cm bends up and down (R
          and F), and it handles like a bronchoscope. The forceps are small.
        </li>
      </ul>
      <p>
        In a randomized trial the samples measured {N.value('sample-size')}. Once a sample was in
        hand, both reached the diagnosis about equally often. Counting every patient, rigid reached
        it in 97.8% and flex-rigid in 73.3%, because the small forceps sometimes got no sample.
        Pooled series put the two level. Another study used both kinds of forceps in the same
        patients, through a rigid scope: fat came with {N.value('fat-rigid')} of rigid-forceps
        samples and {N.value('fat-flexible')} of flexible ones. Choose rigid for thick, tough
        pleura.
      </p>
      <Check
        prompt="The picture goes red, blurred and close. What do you do?"
        options={[
          {
            text: 'Withdraw until you see a surface you can name',
            why: 'You are on the lung or the wall. Coming back costs nothing and gives you your bearings again.',
          },
          {
            text: 'Swing the scope to the side to clear the lens',
            why: 'Swinging with the tip against tissue drags it across the lung.',
          },
          {
            text: 'Advance a little to get past it',
            why: 'Whatever is touching the lens is what you would push through.',
          },
        ]}
        answer={0}
      />
    </LessonFrame>
  )
}
