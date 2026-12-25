'use client'

import { RotateCcw } from 'lucide-react'
import { useEffect, useState } from 'react'

import { Check } from '@/features/procedure-course/lesson/Check'
import { ControlBar, Segmented, StageButton } from '@/features/procedure-course/lesson/controls'
import { LessonFrame } from '@/features/procedure-course/lesson/LessonFrame'
import { useReducedMotion } from '@/features/procedure-course/lesson/useReducedMotion'
import { usePlayer } from '@/features/procedure-course/stage/usePlayer'

import { course } from '../content/course'
import { type MarginCase, marginCases } from '../content/marginCases'
import type { Side } from '../engine/margin'
import { AblationStage } from '../scene/AblationStage'
import type { Look } from '../scene/look'
import { marginText, marginTone, Readings, StageNotes, StageText } from './Reading'
import { useAblation, useReading } from './useAblation'

const SIDES: { id: Side; label: string }[] = [
  { id: 'cranial', label: 'Above' },
  { id: 'caudal', label: 'Below' },
  { id: 'right', label: 'Lateral (R)' },
  { id: 'left', label: 'Medial (L)' },
  { id: 'anterior', label: 'Anterior' },
  { id: 'posterior', label: 'Posterior' },
]
const nameOf = (side: Side) => SIDES.find(({ id }) => id === side)!.label.toLowerCase()

function Trainer({ patient }: { patient: MarginCase }) {
  const still = useReducedMotion()
  const [side, setSide] = useState<Side>()
  const [move, setMove] = useState<string>()
  const [look, setLook] = useState<Look>('cut')
  const made = patient.moves.find(({ id }) => id === move)
  const shots = made?.shot ? [patient.first, made.shot] : [patient.first]
  const plan = useAblation({
    site: patient.site,
    lesion: { radius: patient.radius, shape: patient.shape },
    shots,
    pose: { catheter: 1, applicator: 1, time: 1 },
  })
  const { store, ready } = plan
  const player = usePlayer(`${move}${ready}`, 4, still || !made?.shot)
  const time = !ready ? 0.5 : made?.shot ? 0.5 + 0.5 * Math.max(0, player.t) : 1
  useEffect(() => store.patch({ time }), [store, time])
  const now = useReading(plan, time)
  const done = Boolean(made) && ready && time > 0.99
  const plane = patient.thin === 'posterior' ? 'sagittal' : 'coronal'

  return (
    <>
      <AblationStage
        {...plan}
        look={look}
        plane={plane}
        scanOptions={{ outline: true, marginLine: true }}
        label="Check scan after ablation: block of lung with the dead zone and the first outline of the tumor"
      >
        <StageNotes>
          <div aria-live="polite" className="space-y-2">
            <StageText title={patient.tab}>
              {side ? patient.reading : `${patient.story} Ten minutes have passed.`}
            </StageText>
          </div>
          <Readings
            items={[
              {
                label: 'Thinnest margin',
                value: side && now ? marginText(now.margin.least) : 'Read the scan',
                tone: side && now ? marginTone(now.margin.least) : 'plain',
              },
              ...(side && now ? [{ label: 'Side', value: nameOf(now.margin.side) }] : []),
              ...(made?.shot && !ready ? [{ label: 'Second application', value: 'Working…' }] : []),
            ]}
          />
        </StageNotes>
      </AblationStage>
      <ControlBar className="space-y-2.5">
        {!side ? (
          <>
            <p className="text-sm font-semibold">
              Cyan is the tumor before treatment; the dashed line lies 5 mm outside it. Where is the
              zone thinnest? Drag on the scan to move the planes.
            </p>
            <Segmented label="Thinnest side" value={side} options={SIDES} onChange={setSide} />
          </>
        ) : (
          <>
            <p className="text-sm leading-6" aria-live="polite">
              {!made && (
                <>
                  <strong>
                    {side === patient.thin ? 'Yes. ' : `Look again: ${nameOf(patient.thin)}. `}
                  </strong>
                  What do you do now?
                </>
              )}
              {done && made && (
                <>
                  <strong>{made.id === patient.best ? 'Good move. ' : 'Not enough. '}</strong>
                  {made.why}
                </>
              )}
              {made && !done && 'Treating again…'}
            </p>
            <div className="flex flex-wrap items-center gap-1.5">
              <div role="group" aria-label="Next move" className="flex flex-wrap gap-1.5">
                {patient.moves.map(({ id, label }) => (
                  <StageButton key={id} pressed={move === id} onClick={() => setMove(id)}>
                    {label}
                  </StageButton>
                ))}
              </div>
              <div className="ml-auto flex gap-1.5">
                <StageButton
                  pressed={look === 'open'}
                  onClick={() => setLook(look === 'open' ? 'cut' : 'open')}
                >
                  Color the tumor by margin
                </StageButton>
                {made && (
                  <StageButton onClick={() => setMove(undefined)}>
                    <RotateCcw className="h-4 w-4" aria-hidden />
                    Undo
                  </StageButton>
                )}
              </div>
            </div>
          </>
        )}
      </ControlBar>
    </>
  )
}

export function MarginLesson() {
  const [index, setIndex] = useState(0)
  return (
    <LessonFrame
      course={course}
      id="margin"
      tall
      stage={
        <>
          <ControlBar className="border-b border-t-0">
            <Segmented
              label="Patient"
              value={marginCases[index].id}
              options={marginCases.map(({ id, tab }) => ({ id, label: tab }))}
              onChange={(id) => setIndex(marginCases.findIndex((item) => item.id === id))}
            />
          </ControlBar>
          <Trainer key={marginCases[index].id} patient={marginCases[index]} />
        </>
      }
    >
      <p>
        Four check scans. On each, find the thinnest side first, then choose what to do. Every move
        is worked out again, so you can try them all.
      </p>
      <h2>How to measure</h2>
      <ol>
        <li>Wait 10 minutes. Use the same breath-hold as the baseline spin.</li>
        <li>Register on vessel branch points near the tumor.</li>
        <li>
          Lay the <strong>first</strong> outline over the new scan. Do not measure from what is
          left.
        </li>
        <li>
          Take the <strong>shortest</strong> distance in any direction, not the average. Start on
          the vessel side.
        </li>
      </ol>
      <h2>Name it</h2>
      <ul>
        <li>
          <strong>A0</strong>: 5 mm or more on every side.
        </li>
        <li>
          <strong>A1</strong>: covered, but under 5 mm somewhere.
        </li>
        <li>
          <strong>A2</strong>: tumor uncovered.
        </li>
      </ul>
      <h2>Why the scan can mislead</h2>
      <ul>
        <li>
          Ground glass <strong>overstates</strong> dead tissue: by about 4 mm in one review, and in
          pigs after radiofrequency. The trials measured their 5 mm in ground glass, so the dead rim
          is probably narrower. That is one more reason to aim for 10 mm.
        </li>
        <li>
          Treated lung shrinks by 0 to 43%, most near the antenna. Vessels move with it, so a plain
          overlay can be off.
        </li>
        <li>
          Saline from a perfused tip pools in dependent lung. Count only what is continuous with the
          zone.
        </li>
        <li>
          A missing halo is not proof of failure: in one tumor treated through the chest wall, the
          margin appeared only at 30 hours.
        </li>
      </ul>
      <h2>What the margin buys</h2>
      <p>
        After percutaneous radiofrequency for stage I cancer, a margin of 5 mm or more went with far
        less local progression (odds ratio 0.06). Two thirds of patients did not reach it.
      </p>
      <Check
        prompt="The software reports a mean margin of 8 mm. Side by side it reads 11, 10, 9, 9, 7 and 3 mm, the last one cranial. What do you record?"
        options={[
          {
            text: 'A1, 3 mm, cranial',
            why: 'The thinnest side gives the grade. Record the side as well: it tells the radiologist where regrowth would start, and you where to move if it can be done safely.',
          },
          {
            text: 'A0, mean margin 8 mm',
            why: 'A mean hides the side that fails. A0 needs 5 mm or more all around.',
          },
          {
            text: 'A2, since one side is under 5 mm',
            why: 'A2 means uncovered tumor. Here the tumor is covered everywhere, thinly on one side.',
          },
          {
            text: 'Complete ablation',
            why: 'That word needs a follow-up scan at a fixed time. Today you can only say what was covered.',
          },
        ]}
        answer={0}
      />
    </LessonFrame>
  )
}
