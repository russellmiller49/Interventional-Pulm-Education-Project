import { leftAdrenal } from '@/features/eus-b-guided/content/abdomen'
import { question } from '@/features/eus-b-guided/content/authoring'
import { stationEight, stationNine } from '@/features/eus-b-guided/content/mediastinum'
import { structureName } from '@/features/eus-b-guided/content/names'
import { adrenalSampling } from '@/features/eus-b-guided/content/sampling'
import { eusbViewShown } from '@/features/eus-b-guided/content/tasks'
import type { Lesson, Question } from '@/features/eus-b-guided/content/types'
import type { EusbHeld, EusbObservation } from '@/lib/eus-b-guided-bridge'
import { eusbLab, type EusbLabId } from '@/lib/eus-b-guided-contract'
import type { ChallengeTask, DebriefRow } from '../../kit/types'
import type meta from './meta'

/*
 * Landmarks from the esophagus: the fellow steers the EBUS scope in the EUS-B course's live lab,
 * holds the view that shows the target, clicks the landmarks beside it, then answers one question
 * those landmarks settle.
 *
 * Everything judged comes from the lab's own observations: a view it reports held
 * (`target.found`), a view it had to show (`target.shown`), and the landmarks clicked, shown or
 * missed (`identified`). Each lab starts where the one before it ended, so the scope never jumps:
 * the station 9 lab opens on the station 8 view, the adrenal lab on the celiac trunk.
 *
 * Two of the course's labs cannot carry a "which station?" question: the stations 7, 4L and 4R
 * landmark tasks list the node by its station in the lab's own panel. The stations 8 and 9 tasks
 * ask only for the heart and the vein, so the name stays for the learner to work out.
 */

export type EsophagusVariant = (typeof meta.variants)[number]

type Teaching = { readonly lead: string; readonly text: string }

type FindStage = {
  readonly kind: 'find'
  readonly lab: EusbLabId
  readonly label: string
  readonly detail: string
  /** The debrief row, and where the expert path finds the view. */
  readonly row: string
  readonly path: string
}
type MarkStage = {
  readonly kind: 'mark'
  readonly lab: EusbLabId
  readonly path: string
}
export type Stage = FindStage | MarkStage

export type Patient = {
  readonly brief: readonly string[]
  readonly stages: readonly Stage[]
  readonly questionLead: string
  readonly question: Question
  readonly expertPath: readonly string[]
  readonly teaching: readonly Teaching[]
}

/** The course's own sentences, by the step they are taught in. */
function sentences(lesson: Lesson, id: string): readonly string[] {
  const step = lesson.steps.find((item) => item.id === id)
  if (!step || !('body' in step)) throw new Error(`The EUS-B course has no text at ${id}.`)
  return step.body
}
function explanation(lesson: Lesson, id: string): string {
  const step = lesson.steps.find((item) => item.id === id)
  if (!step || !('question' in step)) throw new Error(`The EUS-B course has no question at ${id}.`)
  return step.question.explanation
}

const SCREEN =
  'The EBUS scope is just below the gastroesophageal junction, about 43 cm from the incisors, and the left lobe of the liver fills the image. Steer with Advance / withdraw and Rotate the shaft.'
const HOLD = 'When enough of it is in the image, keep still for one second and the view is held.'

const FIND_EIGHT_PATH =
  'Withdraw from the liver to about 38 cm and turn the shaft back a little, to about 30° clockwise.'
const FIND_EIGHT_STEP =
  'Withdraw with Advance / withdraw, from about 43 cm to about 38 cm. The liver leaves the image and the heart comes in.'

export const patients: Record<EsophagusVariant, Patient> = {
  'case-1': {
    brief: [
      'Right lower lobe mass. PET-CT shows one FDG-avid node low in the mediastinum, against the esophagus. The report calls it subcarinal, station 7. The airway EBUS did not show it, so the same scope has gone down the esophagus.',
      SCREEN,
    ],
    stages: [
      {
        kind: 'find',
        lab: 'station-8-reach',
        label: 'Bring the avid node into the image and hold it',
        detail: `Withdraw into the lower esophagus and look against its wall. ${HOLD}`,
        row: 'Finding the node',
        path: FIND_EIGHT_PATH,
      },
      {
        kind: 'mark',
        lab: 'station-8-landmarks',
        path: 'The left atrium is the smaller dark chamber on the right of the image. The right atrium, with the inferior vena cava entering it, is the large dark area on the left.',
      },
    ],
    questionLead:
      'The node is the small structure against the wall, at the top of the image. The left of the image is caudal, the right is cranial.',
    question: question(
      'esophagus-case-1-station',
      'Which station is it?',
      ['Station 8', explanation(stationEight, 'eight-or-seven')],
      [
        'Station 7',
        'That is what the report says. Station 7 lies above the left atrium, under the carina. Here the left atrium lies above the node.',
      ],
      [
        'Station 9',
        'A pulmonary vein beside the node and lung beyond it identify station 9. Neither is in this image: the heart is.',
      ],
    ),
    expertPath: [
      FIND_EIGHT_STEP,
      'Turn the shaft back a little with Rotate the shaft, from 45° to about 30° clockwise, and keep still for one second. The view is held. Select Continue with this image.',
      'Click the left atrium: the smaller dark chamber on the right of the image.',
      'Click the right atrium with the inferior vena cava entering it: the large dark area on the left of the image.',
      'Answer station 8. The left atrium lies above the node, so the node is below the subcarinal station.',
    ],
    teaching: [
      { lead: 'The heart gives the level.', text: sentences(stationEight, 'station-8-labeled')[0] },
      {
        lead: 'What the depth of the node does not tell you.',
        text: 'From the esophagus station 7 is also in the near field, against the wall. Depth in the image does not separate the two stations. The position of the left atrium does.',
      },
      {
        lead: 'Why the name matters here.',
        text: `${sentences(stationEight, 'beside-the-esophagus')[0]} The airway route does not reach it. Recorded as station 7, it would send the next operator back to the airway, where it cannot be sampled.`,
      },
    ],
  },
  'case-2': {
    brief: [
      'Right lower lobe mass. PET-CT shows two FDG-avid nodes beside the lower esophagus. The second lies a few centimeters higher than the first and further toward the right lung. The report calls the second one subcarinal, station 7. The airway EBUS showed neither.',
      SCREEN,
    ],
    stages: [
      {
        kind: 'find',
        lab: 'station-8-reach',
        label: 'Bring the first, lower node into the image and hold it',
        detail: `Withdraw into the lower esophagus and look against its wall. ${HOLD}`,
        row: 'The first node',
        path: FIND_EIGHT_PATH,
      },
      {
        kind: 'find',
        lab: 'station-9-reach',
        label: 'Go on to the second node and hold it',
        detail: `You start from the view of the first node. Withdraw a few centimeters and turn toward the right lung. ${HOLD}`,
        row: 'The second node',
        path: 'Withdraw a further 3 to 4 cm, to about 34 cm, and turn the shaft clockwise to about 60°.',
      },
      {
        kind: 'mark',
        lab: 'station-9-landmarks',
        path: 'The pulmonary vein is the round dark lumen beside the node, just right of the middle of the image, with a bright wall beyond it.',
      },
    ],
    questionLead:
      'The second node is the small structure against the wall, at the top of the image. Beyond the vein the tissue ends and the image is black.',
    question: question(
      'esophagus-case-2-station',
      'Which station is the second node?',
      [
        'Station 9',
        'Two things identify it: a pulmonary vein beside the node, and lung beyond it. Station 9 is the nodes in the pulmonary ligament, below the inferior pulmonary vein.',
      ],
      [
        'Station 7',
        'Station 7 lies above the left atrium, under the carina. Withdrawing a few centimeters from the first node has not taken you there: beside this node is a pulmonary vein, with lung beyond it.',
      ],
      [
        'Station 8',
        'The first node is station 8, with the heart around it. This one has a pulmonary vein beside it and lung beyond it, and those two place it in station 9.',
      ],
    ),
    expertPath: [
      `${FIND_EIGHT_STEP} Turn the shaft back to about 30° clockwise and keep still for one second. Select Continue with this image.`,
      'From there withdraw to about 34 cm, then turn the shaft clockwise to about 60°, toward the right lung. Keep still for one second and select Continue with this image.',
      'Click the pulmonary vein: the round dark lumen beside the node, with a bright wall beyond it.',
      'Answer station 9. The vein beside the node and the lung beyond it identify the pulmonary ligament.',
    ],
    teaching: [
      { lead: 'Vein and lung.', text: sentences(stationNine, 'in-the-ligament')[1] },
      {
        lead: 'A mostly black image is expected.',
        text: sentences(stationNine, 'station-9-labeled')[0],
      },
      {
        lead: 'How much turns on the name.',
        text: sentences(stationNine, 'station-9-labeled')[1],
      },
    ],
  },
  'case-3': {
    brief: [
      'Left lower lobe mass. PET-CT shows an FDG-avid nodule in the left adrenal gland and no avid node. The plasma metanephrines and the clotting studies are normal. The airway cannot reach the gland, so the same scope has gone into the stomach.',
      SCREEN,
    ],
    stages: [
      {
        kind: 'find',
        lab: 'celiac-rotate',
        label: 'From the liver, turn to the celiac trunk and hold it',
        detail: `This step is rotation alone. Watch for two round dark vessels, nearer the transducer than the aorta. ${HOLD}`,
        row: 'The celiac trunk',
        path: 'Stay at the level of the liver and turn the shaft clockwise, from 45° to about 110°.',
      },
      {
        kind: 'find',
        lab: 'adrenal-reach',
        label: 'Go on to the left adrenal gland and hold it',
        detail: `You start from the celiac trunk. The gland is to the patient’s left of the aorta. ${HOLD}`,
        row: 'The adrenal gland',
        path: 'Turn on clockwise past the aorta, to about 165°, and advance about a centimeter, to 44 or 45 cm.',
      },
      {
        kind: 'mark',
        lab: 'adrenal-landmarks',
        path: 'The kidney is the large, even structure in the middle and left of the image. The gland is the thin, darker band close to the transducer.',
      },
    ],
    questionLead:
      'You plan to take the needle straight down the image, through the gland you have just marked.',
    question: question(
      'esophagus-case-3-path',
      'What lies along that path, in order?',
      [
        'Gastric wall, adrenal gland, then left kidney',
        'The gland lies in the near field, behind the gastric wall, with the upper pole of the left kidney beyond it. The needle tip is kept in the gland.',
      ],
      [
        'Gastric wall, left kidney, then adrenal gland',
        'The kidney is the deeper of the two you marked. The gland is the thin, darker band between it and the gastric wall.',
      ],
      [
        'Esophageal wall, adrenal gland, then left kidney',
        'The left adrenal gland lies below the diaphragm, behind the stomach. Withdrawing into the lower esophagus brings the heart into the image instead.',
      ],
    ),
    expertPath: [
      'Turn the shaft clockwise with Rotate the shaft, from 45° to about 110°, without advancing. The celiac trunk comes in. Keep still for one second and select Continue with this image.',
      'Keep turning clockwise, past the aorta, to about 165°, and advance to 44 or 45 cm. The gland comes in close to the transducer. Keep still for one second and select Continue with this image.',
      'Click the left kidney: the large, even structure in the middle and left of the image.',
      'Click the left adrenal gland: the thin, darker band close to the transducer, at the top of the image.',
      'Answer gastric wall, adrenal gland, then left kidney.',
    ],
    teaching: [
      { lead: 'Where it lies.', text: sentences(leftAdrenal, 'behind-the-stomach')[0] },
      {
        lead: 'Before the needle.',
        text: `${sentences(adrenalSampling, 'where-the-needle-goes')[1]}`,
      },
      {
        lead: 'Why the metanephrines came first.',
        text: adrenalSampling.takeaways[1],
      },
      { lead: 'What the sample can tell you.', text: adrenalSampling.takeaways[2] },
    ],
  },
}

export type Find = {
  /** Held by the learner, or shown by the lab because they asked. */
  readonly how: 'found' | 'shown'
  /** Seconds from the first image. */
  readonly at: number
  readonly depthCm: number
  readonly rollDeg: number
  readonly held: EusbHeld
}
export type Marks = {
  readonly keys: readonly string[]
  readonly shown: readonly string[]
  readonly wrong: number
}

export type EsophagusRun = {
  /** Clock time of the first drawn image. Times count from it. */
  readonly startedAt: number | null
  /** The stage on screen; one past the last landmark task it stays there. */
  readonly stage: number
  readonly finds: Readonly<Partial<Record<EusbLabId, Find>>>
  /** Views the learner asked to be shown and then went back to look for. */
  readonly retried: Readonly<Partial<Record<EusbLabId, number>>>
  readonly marks: Readonly<Partial<Record<EusbLabId, Marks>>>
  /** The option chosen, once: the first choice is the one recorded. */
  readonly answer: string | null
}

export const emptyRun: EsophagusRun = {
  startedAt: null,
  stage: 0,
  finds: {},
  retried: {},
  marks: {},
  answer: null,
}

export const stageOf = (variant: EsophagusVariant, run: EsophagusRun): Stage =>
  patients[variant].stages[run.stage]

const askedIn = (lab: EusbLabId) => eusbLab(lab).landmarks ?? []
const markName = (lab: EusbLabId, key: string) =>
  eusbLab(lab).together?.[key]?.name ?? structureName(key)

const isMarked = (marks: Marks | undefined, key: string) =>
  !!marks && (marks.keys.includes(key) || marks.shown.includes(key))

function stageDone(stage: Stage, run: EsophagusRun) {
  return stage.kind === 'find'
    ? !!run.finds[stage.lab]
    : askedIn(stage.lab).every((key) => isMarked(run.marks[stage.lab], key))
}

/** One observation from the lab. `now` is a clock time in seconds. */
export function observe(
  variant: EsophagusVariant,
  run: EsophagusRun,
  obs: EusbObservation,
  now: number,
): EsophagusRun {
  const stage = stageOf(variant, run)
  if (run.answer !== null || !obs.ready || obs.labId !== stage.lab) return run
  const startedAt = run.startedAt ?? (obs.frameReady ? now : null)
  if (startedAt === null) return run
  const next = run.startedAt === null ? { ...run, startedAt } : run

  if (stage.kind === 'find') {
    if (next.finds[stage.lab]) return next
    const shown = eusbViewShown(stage.lab, obs)
    const held = shown ? obs.target?.shownAt : obs.target?.found ? obs.target.foundAt : undefined
    if (!held) return next
    const find: Find = {
      how: shown ? 'shown' : 'found',
      at: now - startedAt,
      depthCm: obs.depthCm,
      rollDeg: held.pose.rollDeg,
      held,
    }
    return { ...next, finds: { ...next.finds, [stage.lab]: find } }
  }

  const seen = obs.identified
  if (!seen) return next
  const before = next.marks[stage.lab] ?? { keys: [], shown: [], wrong: 0 }
  // A landmark keeps the way it was first settled, and a reload of the lab takes nothing back.
  const keys = [...before.keys, ...seen.keys.filter((key) => !isMarked(before, key))]
  const shown = [
    ...before.shown,
    ...seen.shown.filter((key) => !isMarked(before, key) && !keys.includes(key)),
  ]
  const wrong = Math.max(before.wrong, seen.wrong)
  if (
    keys.length === before.keys.length &&
    shown.length === before.shown.length &&
    wrong === before.wrong
  )
    return next
  return { ...next, marks: { ...next.marks, [stage.lab]: { keys, shown, wrong } } }
}

/** Continue with the image held, or with the one shown: on to the next lab. */
export function continueRun(variant: EsophagusVariant, run: EsophagusRun): EsophagusRun {
  const stage = stageOf(variant, run)
  if (run.answer !== null || stage.kind !== 'find' || !stageDone(stage, run)) return run
  return { ...run, stage: run.stage + 1 }
}

/** Look for this view again from the start. Only for a view not yet found by hand. */
export function retryStage(variant: EsophagusVariant, run: EsophagusRun): EsophagusRun {
  const stage = stageOf(variant, run)
  const find = run.finds[stage.lab]
  if (run.answer !== null || stage.kind !== 'find' || find?.how === 'found') return run
  if (!find) return run
  const finds = { ...run.finds }
  delete finds[stage.lab]
  return {
    ...run,
    finds,
    retried: { ...run.retried, [stage.lab]: (run.retried[stage.lab] ?? 0) + 1 },
  }
}

export const questionOpen = (variant: EsophagusVariant, run: EsophagusRun) =>
  run.answer === null && patients[variant].stages.every((stage) => stageDone(stage, run))

export function answerWith(
  variant: EsophagusVariant,
  run: EsophagusRun,
  choice: string,
): EsophagusRun {
  return questionOpen(variant, run) ? { ...run, answer: choice } : run
}

const shownSuffix = ' (shown to you)'

export function esophagusTasks(variant: EsophagusVariant, run: EsophagusRun): ChallengeTask[] {
  const patient = patients[variant]
  return [
    ...patient.stages.flatMap((stage): ChallengeTask[] => {
      if (stage.kind === 'find') {
        const find = run.finds[stage.lab]
        return [
          {
            id: stage.lab,
            label: stage.label + (find?.how === 'shown' ? shownSuffix : ''),
            done: !!find,
            detail: stage.detail,
          },
        ]
      }
      const marks = run.marks[stage.lab]
      return askedIn(stage.lab).map((key) => ({
        id: `mark-${key}`,
        label: `Click ${markName(stage.lab, key)}${marks?.shown.includes(key) ? shownSuffix : ''}`,
        done: isMarked(marks, key),
        detail: 'Click it on the ultrasound image itself. Nothing is named there.',
      }))
    }),
    {
      id: 'answer',
      label: 'Answer the question',
      done: run.answer !== null,
      detail: 'It opens once the landmarks are marked. Your first choice is the one recorded.',
    },
  ]
}

export function rotationText(rollDeg: number) {
  const degrees = Math.round(rollDeg)
  return degrees === 0
    ? '0°'
    : `${Math.abs(degrees)}° ${degrees > 0 ? 'clockwise' : 'counterclockwise'}`
}
const where = (find: Pick<Find, 'depthCm' | 'rollDeg'>) =>
  `${Math.round(find.depthCm)} cm, shaft at ${rotationText(find.rollDeg)}`

/** Whole seconds as the kit's clock shows them. */
export function duration(seconds: number) {
  const s = Math.max(0, Math.round(seconds))
  const m = Math.floor(s / 60)
  return m ? `${m} min ${String(s % 60).padStart(2, '0')} s` : `${s} s`
}

/** What the text column says about the last thing the lab showed. */
export function liveNote(variant: EsophagusVariant, run: EsophagusRun) {
  if (run.startedAt === null) return 'Loading the scope and the ultrasound image…'
  const stage = stageOf(variant, run)
  if (stage.kind === 'find') {
    const find = run.finds[stage.lab]
    if (!find) return null
    return find.how === 'found'
      ? `View held at ${where(find)}. Select Continue with this image.`
      : `You were shown the view, at ${where(find)}. Continue with it, or start this task again and find it yourself.`
  }
  if (questionOpen(variant, run)) return 'The landmarks are marked. Answer the question below.'
  const wrong = run.marks[stage.lab]?.wrong ?? 0
  return wrong
    ? 'That click landed on something else. Look at the shape and the depth of what you are asked for.'
    : 'This still is the reference view at this level, with nothing named, so it may differ a little from yours. Click each landmark as the panel beside it asks.'
}

const times = (n: number) => (n === 1 ? 'once' : n === 2 ? 'twice' : `${n} times`)
const capital = (text: string) => text.charAt(0).toUpperCase() + text.slice(1)

export function esophagusDebrief(variant: EsophagusVariant, run: EsophagusRun): DebriefRow[] {
  const patient = patients[variant]
  const rows = patient.stages.map((stage): DebriefRow => {
    if (stage.kind === 'find') {
      const find = run.finds[stage.lab]
      const retried = run.retried[stage.lab] ?? 0
      const earlier = retried ? `You asked to be shown the view ${times(retried)}, then ` : ''
      return {
        label: stage.row,
        yours: !find
          ? 'Not found.'
          : find.how === 'shown'
            ? 'You asked to be shown this view and went on with it.'
            : earlier
              ? `${earlier}found it yourself at ${where(find)}.`
              : `Found by hand at ${where(find)}, ${duration(find.at)} after the first image.`,
        expected: stage.path,
        met: find?.how === 'found',
      }
    }
    const marks = run.marks[stage.lab]
    const asked = askedIn(stage.lab)
    const own = asked.filter((key) => marks?.keys.includes(key))
    const shown = asked.filter((key) => marks?.shown.includes(key))
    const wrong = marks?.wrong ?? 0
    const parts = [
      own.length
        ? `You clicked ${own.map((key) => markName(stage.lab, key)).join(' and ')}.`
        : 'You clicked none of them.',
      shown.length
        ? `You were shown ${shown.map((key) => markName(stage.lab, key)).join(' and ')}.`
        : '',
      wrong ? `Clicks that landed on something else: ${wrong}.` : '',
    ]
    return {
      label: 'The landmarks',
      yours: parts.filter(Boolean).join(' '),
      expected: stage.path,
      met: own.length === asked.length && wrong === 0,
    }
  })
  const key = patient.question.choices.find((choice) => choice.correct)!
  const chosen = patient.question.choices.find((choice) => choice.id === run.answer)
  rows.push({
    label: 'Your answer',
    yours: chosen ? `${capital(chosen.text)}. ${chosen.rationale}` : 'Not answered.',
    expected: `${capital(key.text)}. ${key.rationale}`,
    met: !!chosen?.correct,
  })
  return rows
}
