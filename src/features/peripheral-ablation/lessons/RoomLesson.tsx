'use client'

import { useEffect, useRef, useState } from 'react'

import { Check } from '@/features/procedure-course/lesson/Check'
import { ControlBar, StageButton } from '@/features/procedure-course/lesson/controls'
import { LessonFrame } from '@/features/procedure-course/lesson/LessonFrame'
import { useReducedMotion } from '@/features/procedure-course/lesson/useReducedMotion'
import type { Vec3 } from '@/features/procedure-course/stage/label'

import { course } from '../content/course'
import { SITES } from '../engine/block'
import { AblationStage } from '../scene/AblationStage'
import { Readings, StageNotes, StageText } from './Reading'
import { useAblation } from './useAblation'

/** Shift of the tumor from its place on the planning CT, mm: with collapse, and with the lung open. */
const SHIFT = { closed: [1.5, -10, -6.5] as Vec3, open: [1, -5.5, -3] as Vec3 }
/** Half of the travel with each breath, mm. */
const BREATH: Vec3 = [0.6, 4.6, 1.8]
const HOME = SITES.vessel.centre

const between = (a: Vec3, b: Vec3) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2])
const plus = (a: Vec3, b: Vec3): Vec3 => [a[0] + b[0], a[1] + b[1], a[2] + b[2]]

type Spin = 'none' | 'smeared' | 'hidden' | 'good'
const RESULT: Record<Exclude<Spin, 'none'>, { title: string; text: string }> = {
  smeared: {
    title: 'Smeared',
    text: 'The lung moved 9 mm during the spin. Hold inspiration with pressure, wait 5 to 7 seconds, then spin.',
  },
  hidden: {
    title: 'Hidden',
    text: 'Collapsed lung has the density of tumor and covers it. Recruit, raise PEEP and spin again.',
  },
  good: {
    title: 'Corrected',
    text: 'The tumor is clear and the target now lies on it. This stays true only for this breath-hold and this lung volume.',
  },
}

export function RoomLesson() {
  const still = useReducedMotion()
  const [held, setHeld] = useState(false)
  const [open, setOpen] = useState(false)
  const [spin, setSpin] = useState<Spin>('none')
  const [target, setTarget] = useState<Vec3>(HOME)
  const [offset, setOffset] = useState<Vec3>(SHIFT.closed)
  const plan = useAblation({ site: 'vessel', shots: [] })
  const { store } = plan
  const phase = useRef(0)
  const lung = useRef<{ at: Vec3; collapse: number }>({ at: SHIFT.closed, collapse: 1.95 })

  // The lung breathes until it is held, and opens over a second or two.
  useEffect(() => {
    let frame = 0
    let last = performance.now()
    let shown = 0
    const tick = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000)
      last = now
      const goal = open ? SHIFT.open : SHIFT.closed
      const wide = open ? 0 : 1.95
      const near = still ? 1 : 1 - Math.exp(-dt * 2.2)
      const from = lung.current
      const at = from.at.map((v, i) => v + (goal[i] - v) * near) as Vec3
      const collapse = from.collapse + (wide - from.collapse) * near
      lung.current = { at, collapse }
      if (!held && !still) phase.current += dt * 1.5
      else {
        // Stop at full inspiration.
        const top =
          Math.round((phase.current - Math.PI / 2) / (2 * Math.PI)) * 2 * Math.PI + Math.PI / 2
        phase.current += (top - phase.current) * near * 1.6
      }
      const wave = held ? Math.sin(phase.current) - 1 : Math.sin(phase.current)
      const here = plus(at, BREATH.map((v) => -v * wave) as Vec3)
      store.patch({ moveX: here[0], moveY: here[1], moveZ: here[2], collapse })
      if (now - shown > 90) {
        shown = now
        setOffset(here)
      }
      const settled = between(at, goal) < 0.05 && Math.abs(collapse - wide) < 0.01
      if (settled && (still || (held && Math.abs(Math.sin(phase.current) - 1) < 0.0005))) {
        setOffset(here)
        return
      }
      frame = requestAnimationFrame(tick)
    }
    frame = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(frame)
  }, [held, open, still, store])

  const miss = between(target, plus(HOME, offset))
  const take = () => {
    if (!held) setSpin('smeared')
    else if (!open) setSpin('hidden')
    else {
      setSpin('good')
      setTarget(plus(HOME, SHIFT.open))
    }
  }

  return (
    <LessonFrame
      course={course}
      id="room"
      tall
      stage={
        <>
          <AblationStage
            {...plan}
            plane="sagittal"
            mark={target}
            scans={spin === 'none' ? [] : ['axial', 'sagittal']}
            scanOptions={{ target, smear: spin === 'smeared' }}
            label="Block of lung in a patient lying on their back, cut from top to bottom through the tumor. An orange ring marks where navigation expects it."
          >
            <StageNotes>
              <Readings
                items={[
                  {
                    label: 'Target to tumor',
                    value: `${miss.toFixed(0)} mm`,
                    tone: miss < 2 ? 'good' : miss < 5 ? 'thin' : 'bad',
                  },
                  {
                    label: 'Movement of the tumor',
                    value: held ? 'Held' : '9 mm each breath',
                    tone: held ? 'good' : 'bad',
                  },
                  {
                    label: 'Dependent lung',
                    value: open ? 'Open' : 'Collapsed',
                    tone: open ? 'good' : 'bad',
                  },
                ]}
              />
              <div aria-live="polite">
                {spin === 'none' ? (
                  <StageText title="Orange ring: the target from last week’s CT">
                    Bring it onto the tumor before you tunnel.
                  </StageText>
                ) : (
                  <StageText title={RESULT[spin].title}>{RESULT[spin].text}</StageText>
                )}
              </div>
            </StageNotes>
            <p className="pointer-events-none absolute bottom-2 left-3 rounded bg-slate-950/60 px-2 py-0.5 text-xs text-slate-300">
              Patient on their back: posterior lung lies lowest and collapses first
            </p>
          </AblationStage>
          <ControlBar className="flex flex-wrap items-center gap-2">
            <StageButton
              pressed={open}
              onClick={() => {
                setOpen(!open)
                setSpin('none')
              }}
            >
              {open ? 'Lung recruited, PEEP 10' : 'Recruit and raise PEEP'}
            </StageButton>
            <StageButton
              pressed={held}
              onClick={() => {
                setHeld(!held)
                setSpin('none')
              }}
            >
              {held ? 'Release the breath-hold' : 'Hold inspiration'}
            </StageButton>
            <StageButton strong onClick={take}>
              Cone-beam CT spin
            </StageButton>
          </ControlBar>
        </>
      }
    >
      <p>
        Under anesthesia the tumor is not where the planning CT put it. The gap between the plan and
        the patient was a median of <strong>12 mm</strong> in one series and 15 mm on average in
        another. That is more than the whole margin, so a virtual target alone cannot guide energy.
      </p>
      <h2>Your task</h2>
      <p>Bring the orange ring onto the tumor with as few spins as you can.</p>
      <h2>Room</h2>
      <ul>
        <li>
          Cone-beam CT, fixed or mobile, with overlay on fluoroscopy and software that measures in
          three dimensions.
        </li>
        <li>
          Tomosynthesis helps to reach the lesion. It does not prove the margin on every side.
        </li>
        <li>
          Shape-sensing robots remove the camera when a tool is in the channel. You see the scan,
          not the airway.
        </li>
        <li>
          Check the channel: flexible applicators are 1.8 to 1.9 mm and need 2.0 mm or more. A 2.4
          mm cryoprobe does not fit a robotic catheter.
        </li>
        <li>Interventional radiology and thoracic surgery on call.</li>
        <li>
          Antibiotics: one early microwave protocol gave cover. No trial has tested whether it
          helps.
        </li>
      </ul>
      <h2>Anesthesia</h2>
      <ul>
        <li>
          General anesthesia, full paralysis, and a single-lumen tube wide enough to ventilate
          around the scope (8.5 mm in one protocol). Clear secretions first.
        </li>
        <li>
          Collapse is the rule: <strong>89% of patients at a median of 33 minutes</strong>.
        </li>
        <li>
          Recruit after intubation, PEEP 8 to 10 cm H₂O and FiO₂ under 1.0 cut collapse from 84% to
          29%. One protocol used 15 to 20 for lower-lobe targets; 67% of its patients needed a
          vasopressor. Take care with bullae and severe emphysema, and lower PEEP if pressure falls.
        </li>
        <li>Lateral position keeps a posterior target out of the dependent lung.</li>
        <li>
          Agree on the same inspiratory hold for every spin. During energy, use small breaths or
          repeated holds; 10 minutes cannot be held.
        </li>
      </ul>
      <Check
        prompt="Baseline spin before ablation. A band of new posterior density covers a 9 mm lower-lobe target. What next?"
        options={[
          {
            text: 'Navigate to the target from the planning CT',
            why: 'The lung has moved by more than the margin. You would deliver energy to a place you cannot see.',
          },
          {
            text: 'Switch to tomosynthesis for the rest of the case',
            why: 'Collapsed lung hides the nodule from any imaging. The problem is the lung, not the scanner.',
          },
          {
            text: 'Plan a longer application to cover the uncertainty',
            why: 'A larger zone in an unknown position adds risk without a proven margin.',
          },
          {
            text: 'Recruit, raise PEEP and repeat the spin',
            why: 'Open the lung, then look again. If it stays hidden, turn the patient on their side or stop.',
          },
        ]}
        answer={3}
      />
    </LessonFrame>
  )
}
