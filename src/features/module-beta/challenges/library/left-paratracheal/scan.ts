import type { EbusObservation } from '@/lib/ebus-guided-bridge'
import {
  LINKED_LANDMARKS,
  LINKED_PRESETS,
  emptyLinkedSweep,
  stepLinkedSweep,
  type LinkedSweep,
} from '@/lib/ebus-linked-contract'
import { acquired } from '@/features/ebus-guided/testing/linked-fixture'

/*
 * A scripted scan of the two left paratracheal labs, for the tests and the development hook. It
 * emits the observations the EBUS workbench posts while the learner turns the scope and clicks
 * structures on the ultrasound image, built on the course's own recorded-observation fixture
 * (`testing/linked-fixture.ts`) and its sweep sampler (`stepLinkedSweep`).
 *
 * The windows are where each structure is in the image as the scope turns, read from the case-001
 * acoustic volume at each lab's preset with the renderer the workbench uses (192-pixel frames,
 * 5° steps, the loop of `EBUS-course/apps/web/src/guided/acquisitionWindows.test.ts`), measured
 * 2026-12-21. The node is in view from its first pixel, as the workbench reports it; a structure
 * is clickable from 1% of the image, the size that test asks of every landmark. Contact stays at
 * 1 across the whole rotation at both presets.
 */

export type ScanLesson = 'left-paratracheal' | 'left-upper-paratracheal'
type Range = readonly [low: number, high: number]

export const SCAN_WINDOWS: Record<
  ScanLesson,
  { readonly inView: Range; readonly clickable: Readonly<Record<string, Range>> }
> = {
  'left-paratracheal': {
    inView: [-45, 40],
    clickable: { aorta: [-90, 85], pulmonary_artery: [50, 90], station_4l: [-40, 35] },
  },
  'left-upper-paratracheal': {
    inView: [-25, 35],
    clickable: { aorta: [-55, 90], station_2l: [-15, 25] },
  },
}

const within = (roll: number, [low, high]: Range) => roll >= low && roll <= high

/** A move in the workbench: turn the scope to a rotation, or click a structure on the image. */
export type ScanStep = { readonly turnTo: number } | { readonly click: string }

export type Scanner = ReturnType<typeof scanner>

/** The observations a sequence of moves produces, the opening frame first. */
export function play(scan: Scanner, steps: readonly ScanStep[]): EbusObservation[] {
  const out = [scan.observation()]
  for (const step of steps) {
    if ('turnTo' in step) out.push(...scan.turnTo(step.turnTo))
    else {
      const reported = scan.click(step.click)
      if (reported) out.push(reported)
    }
  }
  return out
}

/** One workbench session at a lab's preset, opening at `initialRoll`. */
export function scanner(lesson: ScanLesson, initialRoll: number) {
  const base = acquired(lesson)
  let roll = initialRoll
  let actions = 0
  let frame = 0
  let identified: string[] = []
  let sweep: LinkedSweep | undefined

  function observe(): EbusObservation {
    const frameId = `${lesson}-frame-${frame}`
    const source = base.linked!.source!
    return {
      ...base,
      actionCount: actions,
      usedControls: actions ? ['roll'] : [],
      lastAction: actions ? 'roll' : '',
      roll,
      flexion: 0,
      contactQuality: 1,
      targetVisible: within(roll, SCAN_WINDOWS[lesson].inView),
      targetLateral: undefined,
      linked: {
        ...base.linked!,
        approach: 'default',
        scannedApproaches: sweep?.phase === 'complete' ? ['default'] : [],
        identifiedStructures: [...identified],
        sweeps: sweep ? { default: sweep } : {},
        frameId,
        baselineFrameId: undefined,
        source: {
          ...source,
          presetKey: LINKED_PRESETS[lesson],
          frameId,
          renderSequence: frame + 1,
          scope: { ...source.scope, roll, flexion: 0, approach: 'default' },
        },
      },
    }
  }

  return {
    observation: observe,
    get roll() {
      return roll
    },
    /** Turn to a rotation in 5° steps, one settled frame per step, as dragging the slider does. */
    turnTo(target: number): EbusObservation[] {
      const out: EbusObservation[] = []
      while (roll !== target) {
        // The workbench counts the rotation the learner starts from as part of the sweep.
        if (!sweep) sweep = { ...emptyLinkedSweep(), lastRoll: roll, startRoll: roll }
        roll += Math.sign(target - roll) * Math.min(5, Math.abs(target - roll))
        actions += 1
        frame += 1
        sweep = stepLinkedSweep(sweep, {
          roll,
          frameId: `${lesson}-frame-${frame}`,
          visible: within(roll, SCAN_WINDOWS[lesson].inView),
          contact: 1,
        }).sweep
        out.push(observe())
      }
      return out
    },
    /**
     * A click on the ultrasound image. The workbench reports it only when it lands on the
     * structure its task bar asks for next; any other click changes nothing the host can see.
     */
    click(id: string): EbusObservation | null {
      const next = LINKED_LANDMARKS[lesson].find((landmark) => !identified.includes(landmark))
      const where = SCAN_WINDOWS[lesson].clickable[id]
      if (id !== next || !where || !within(roll, where)) return null
      identified = [...identified, id]
      return observe()
    },
    /** “Reset acquisition” in the workbench: it reloads and starts again from the preset. */
    restart(): EbusObservation {
      roll = initialRoll
      actions = 0
      frame += 1
      identified = []
      sweep = undefined
      return observe()
    },
  }
}
