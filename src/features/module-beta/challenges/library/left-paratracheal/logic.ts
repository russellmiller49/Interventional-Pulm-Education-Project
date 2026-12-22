import { question } from '@/features/ebus-guided/content/authoring'
import { FINAL_CASES } from '@/features/ebus-guided/content/cases'
import { locateLessons } from '@/features/ebus-guided/content/locate'
import { labGoalRequirements, type Lab, type Question } from '@/features/ebus-guided/content/types'
import type { EbusObservation } from '@/lib/ebus-guided-bridge'
import {
  LINKED_LANDMARKS,
  LINKED_SWEEP_TOLERANCES,
  linkedLandmarkName,
} from '@/lib/ebus-linked-contract'
import type { ChallengeTask, DebriefRow } from '../../kit/types'
import type meta from './meta'
import type { ScanLesson, ScanStep } from './scan'

/*
 * Find the left paratracheal node: the fellow turns the EBUS scope in the course's live workbench (the
 * linked left paratracheal labs of `content/locate.ts`), finds the aortic arch, the left main
 * pulmonary artery and the node on the ultrasound image, sweeps through the node and holds an
 * image, then answers one question from it.
 *
 * Everything judged comes from the workbench's own observation stream: the landmarks it reports
 * found (`linked.identifiedStructures`), whether the node is in the frame with contact, the
 * rotation, and the lab's own gate (`labGoalRequirements`) at the moment the learner continues.
 * The workbench reports only clicks on the structure it asks for next; a click anywhere else
 * changes nothing the host can see, so misidentification is not recorded here.
 */

export type Find4lVariant = (typeof meta.variants)[number]

const left = locateLessons.find((lesson) => lesson.id === 'left-paratracheal')
if (!left?.lab?.linkedLesson || !left.transferLab?.linkedLesson)
  throw new Error('The 4L challenge needs the left paratracheal labs.')
const fourL: Lab = left.lab
const twoL: Lab = left.transferLab
const lateralSubaortic = FINAL_CASES.find(
  (item) => item.id === 'assessment-access',
)?.questions.find((item) => item.id === 'access-lateral')
if (!lateralSubaortic) throw new Error('The 4L challenge needs the lateral subaortic question.')

/** The sweep the workbench asks for: this much rotation, with tissue contact. */
export const SWEEP = LINKED_SWEEP_TOLERANCES

type Teaching = { readonly lead: string; readonly text: string }

export type Patient = {
  readonly lesson: ScanLesson
  /** The course's lab, as it is, or turned to another starting rotation. */
  readonly lab: Lab
  /** The structure the sweep is about: the lab's last landmark. */
  readonly node: string
  readonly brief: readonly string[]
  readonly question: Question
  /** A line read before the question, where its stem needs it. */
  readonly questionLead?: string
  /** How an option reads on its button. */
  readonly choiceLabel?: (text: string) => string
  readonly windowPath: string
  readonly landmarkPath: string
  /** The expert path, step by step, for "Show me the expert path". */
  readonly expertPath: readonly string[]
  /** The same path as workbench moves, for the tests and the development hook. */
  readonly expertScript: readonly ScanStep[]
  readonly teaching: readonly Teaching[]
}

const SCREEN =
  'On screen: the white-light, ultrasound and 3D views, with the Scope rotation slider under them.'

/** How to tell the two vessels apart on the image: new teaching, from the lesson's boundaries. */
const READING_4L: Teaching = {
  lead: 'Reading the image.',
  text: 'The orientation dot marks the cephalad side of the image. Around 4L the arch lies toward the dot and the left main pulmonary artery away from it: the node sits below the one and above the other.',
}
const WALLS: Teaching = { lead: 'Between its walls.', text: left.paragraphs[0] }

/** The capstone's first-station rationale (`content/capstone.ts`, exam-first-station). */
export const N3_FIRST =
  'For a right lung primary 4L is contralateral mediastinal, N3: the highest category on the plan, so it is sampled first.'
/** The chapter review's 2L item (`content/chapter-reviews.ts`, review-report-2l). */
export const TWO_L_BORDER =
  'The upper margin of the arch is the lower border of station 2L: a left paratracheal node above it is in 2L.'
export const FOUR_L_BELOW =
  'Station 4L lies lower, between the upper margin of the aortic arch and the left pulmonary artery.'

const SWEEP_STEP = `Sweep through the node, at least ${SWEEP.minSpanDeg}° of rotation with it in the image, and select Continue with this image while it is still in view.`

export const patients: Record<Find4lVariant, Patient> = {
  'case-1': {
    lesson: 'left-paratracheal',
    lab: fourL,
    node: 'station_4l',
    brief: [
      'Right upper lobe mass, suspected lung cancer, no distant disease on PET-CT. Staging plan: 4R, 7, 11Ri and a small left lower paratracheal node (4L). For a right lung primary 4L is N3, so you start there.',
      'The EBUS scope is in the trachea, transducer turned toward the patient’s left. ' + SCREEN,
    ],
    question: left.question,
    windowPath:
      'At the start the left main pulmonary artery is in the image. Turn the other way until the arch fills the image, between about 0° and −60°; then back to the pulmonary artery, from about 50°; then to the node between them, at about 10°.',
    landmarkPath:
      'The aortic arch, then the left main pulmonary artery, then the node between them, each clicked on the ultrasound image.',
    expertPath: [
      'Turn the scope with the Scope rotation slider, away from where it starts. Past about 0° the arch fills the image, a large dark lumen between two bright walls. Click it, at about −30°.',
      'Turn back toward the start. From about 50° the left main pulmonary artery is in the image. Click it.',
      'Turn back to about 10°, between the two vessels, where a rounded structure is in the image: the 4L node. Click it.',
      SWEEP_STEP,
      'Station 4L extends down to the upper rim of the left main pulmonary artery: that rim is its lower boundary.',
    ],
    expertScript: [
      { turnTo: -30 },
      { click: 'aorta' },
      { turnTo: 70 },
      { click: 'pulmonary_artery' },
      { turnTo: 10 },
      { click: 'station_4l' },
      { turnTo: -10 },
    ],
    teaching: [WALLS, READING_4L, { lead: 'Why 4L first.', text: N3_FIRST }],
  },
  'case-2': {
    lesson: 'left-paratracheal',
    // The same scan, opened at the other end of the slider: the transducer faces away from both
    // vessels the task bar asks for first.
    lab: { ...fourL, initialRoll: -(fourL.initialRoll ?? 85) },
    node: 'station_4l',
    brief: [
      'Staging EBUS. On CT, a target lies left of the trachea, below the superior arch border and above the left pulmonary artery, in the medial paratracheal compartment.',
      'The scope is at that level in the trachea, but the transducer has been turned well away from the window. ' +
        SCREEN,
    ],
    // The integrated case's lead-in and question (`content/cases.ts`, assessment-access).
    questionLead: 'Separately, a lateral subaortic target is described on CT.',
    question: lateralSubaortic,
    choiceLabel: (text) => 'Station ' + text,
    windowPath:
      'The arch is in the image from the start and fills it by about −45°. Keep turning the same way, past the node, to the left main pulmonary artery, from about 50°; then back to the node, at about 10°.',
    landmarkPath:
      'The aortic arch, then the left main pulmonary artery, then the node between them, each clicked on the ultrasound image.',
    expertPath: [
      'At the start the arch is already in the image. Turn a little, to about −45°, where it fills the image as a large dark lumen between two bright walls, and click it.',
      'Keep turning the same way. The node passes through the image first, but the next landmark is the left main pulmonary artery: keep turning until it comes in, from about 50°, and click it.',
      'Turn back until the node is in the image again, between the two vessels, and click it.',
      SWEEP_STEP,
      'A subaortic target lateral to the ligamentum arteriosum is station 5: the lateral subaortic compartment differs from medial 4L.',
    ],
    expertScript: [
      { turnTo: -45 },
      { click: 'aorta' },
      { turnTo: 65 },
      { click: 'pulmonary_artery' },
      { turnTo: 10 },
      { click: 'station_4l' },
      { turnTo: -10 },
    ],
    teaching: [
      WALLS,
      READING_4L,
      { lead: 'Not every node beside the arch.', text: left.paragraphs[1] },
    ],
  },
  'case-3': {
    lesson: 'left-upper-paratracheal',
    lab: twoL,
    node: 'station_2l',
    brief: [
      'PET-CT shows a node left of the trachea, close to the top of the aortic arch.',
      'The EBUS scope is higher in the trachea than for 4L, transducer turned toward the patient’s left. ' +
        SCREEN,
    ],
    question: question(
      'find-4l-two-l-border',
      'Which border separates this node’s station from 4L?',
      [
        'The superior border of the aortic arch',
        'The superior border of the aortic arch separates 2L from 4L.',
      ],
      [
        'The upper rim of the left main pulmonary artery',
        'That rim is the lower boundary of 4L, where it meets the left hilar compartment.',
      ],
      [
        'The left lateral wall of the trachea',
        'That is the side boundary: right and left paratracheal stations are divided at the left lateral border of the trachea.',
      ],
    ),
    windowPath:
      'The arch is in the image from the start. Keep turning one way until a rounded structure comes in on the dot side of it.',
    landmarkPath: 'The aortic arch, then the node above it, each clicked on the ultrasound image.',
    expertPath: [
      'Turn the scope with the Scope rotation slider. The aortic arch is the large vessel in this window, with smaller vessels beside it. Click the arch.',
      'Keep turning until a rounded structure comes in on the dot side of the arch, the cephalad side: the 2L node. Click it.',
      SWEEP_STEP,
      'The superior border of the aortic arch separates 2L from 4L.',
    ],
    expertScript: [
      { turnTo: 70 },
      { click: 'aorta' },
      { turnTo: 10 },
      { click: 'station_2l' },
      { turnTo: -10 },
    ],
    teaching: [
      { lead: 'One station up.', text: `${TWO_L_BORDER} ${FOUR_L_BELOW}` },
      {
        lead: 'Reading the image.',
        text: 'The dot marks the cephalad side of the image, so a node on the dot side of the arch lies above it.',
      },
      { lead: 'Right and left.', text: left.recall },
    ],
  },
}

/** What the learner did, read from the workbench as they did it. Times are seconds. */
export type Find4lRun = {
  /** Clock time of the first settled ultrasound frame. Times below count from it. */
  readonly startedAt: number | null
  /** The first frame with the node in the image and the transducer in contact. */
  readonly window: { readonly at: number; readonly roll: number } | null
  /** Landmarks the workbench reported found in this session, in order. */
  readonly found: readonly { readonly id: string; readonly at: number; readonly roll: number }[]
  /** The rotation over which the node has been in the image, with contact, since it was clicked. */
  readonly arc: { readonly low: number; readonly high: number } | null
  /** Degrees of rotation turned in all. */
  readonly travel: number
  readonly lastRoll: number | null
  readonly lastActionCount: number
  /** “Reset acquisition” in the workbench, which starts the scan again. */
  readonly restarts: number
  /** Presses of Continue with this image that were refused, and why. */
  readonly refused: readonly HoldReason[]
  readonly held: { readonly at: number; readonly roll: number; readonly arc: number } | null
  /** The option chosen, once: the first choice is the one recorded. */
  readonly answer: string | null
}

export const emptyRun: Find4lRun = {
  startedAt: null,
  window: null,
  found: [],
  arc: null,
  travel: 0,
  lastRoll: null,
  lastActionCount: 0,
  restarts: 0,
  refused: [],
  held: null,
  answer: null,
}

export const arcSpan = (run: Pick<Find4lRun, 'arc'>) =>
  run.arc ? Math.round(run.arc.high - run.arc.low) : 0

/** One observation from the workbench. `now` is a clock time in seconds. */
export function observe(run: Find4lRun, obs: EbusObservation, now: number): Find4lRun {
  if (run.held || !obs.ready) return run
  let next = run
  // A reset reloads the workbench: its count of moves starts again and its findings are gone.
  if (obs.actionCount < next.lastActionCount)
    next = { ...next, restarts: next.restarts + 1, found: [], arc: null, lastRoll: null }
  next = { ...next, lastActionCount: obs.actionCount }
  const startedAt = next.startedAt ?? (obs.frameReady ? now : null)
  if (startedAt === null) return next
  const at = now - startedAt
  const ids = obs.linked?.identifiedStructures ?? []
  const found = [
    ...next.found,
    ...ids
      .filter((id) => !next.found.some((entry) => entry.id === id))
      .map((id) => ({ id, at, roll: obs.roll })),
  ]
  const inView = obs.frameReady && obs.targetVisible && obs.contactQuality >= SWEEP.minContact
  // The sweep counts from the moment the node is clicked: the node is the last landmark, and
  // passing through it on the way to the arch is not a sweep of it.
  const sweeping = inView && found.some((entry) => entry.id.startsWith('station_'))
  return {
    ...next,
    startedAt,
    found: found.length === next.found.length ? next.found : found,
    travel: next.lastRoll === null ? next.travel : next.travel + Math.abs(obs.roll - next.lastRoll),
    lastRoll: obs.roll,
    window: next.window ?? (inView ? { at, roll: obs.roll } : null),
    arc: !sweeping
      ? next.arc
      : next.arc
        ? { low: Math.min(next.arc.low, obs.roll), high: Math.max(next.arc.high, obs.roll) }
        : { low: obs.roll, high: obs.roll },
  }
}

const hasFound = (run: Find4lRun, id: string) => run.found.some((entry) => entry.id === id)

const landmarkLabels: Record<string, string> = {
  aorta: 'Find the aortic arch on the ultrasound image and click it',
  pulmonary_artery: 'Find the left main pulmonary artery and click it',
  station_4l: 'Find the node between them and click it',
  station_2l: 'Find the node beside the arch and click it',
}
/** The vessel half is the course's (`content/chapter-reviews.ts`); the node half adapts its rotation lesson. */
const NODE_LOOK =
  'A vessel shows a dark lumen between two walls. The node is a rounded structure that enters and leaves the image as you turn.'
const landmarkDetails: Record<string, string> = {
  aorta:
    'Use the whole range of the Scope rotation slider. The arch is the largest dark lumen you will meet: click it on the ultrasound image itself, once it is well in view.',
  pulmonary_artery: 'Click it on the ultrasound image.',
  station_4l: NODE_LOOK,
  station_2l: NODE_LOOK,
}

export function find4lTasks(variant: Find4lVariant, run: Find4lRun): ChallengeTask[] {
  const patient = patients[variant]
  return [
    ...LINKED_LANDMARKS[patient.lesson].map((id) => ({
      id,
      label: landmarkLabels[id],
      done: hasFound(run, id),
      detail: landmarkDetails[id],
    })),
    {
      id: 'sweep',
      label: 'Sweep through the node and continue with it in view',
      done: run.held !== null,
      detail: `Keep it in the image across at least ${SWEEP.minSpanDeg}° of rotation, then select Continue with this image.`,
    },
    {
      id: 'answer',
      label: 'Answer the question',
      done: run.answer !== null,
      detail: 'It opens once your image is held. Your first choice is the one recorded.',
    },
  ]
}

export type HoldReason = 'landmarks' | 'out-of-view' | 'sweep'
export type HoldCheck =
  | { readonly ok: true }
  | {
      readonly ok: false
      readonly reason: HoldReason | 'loading' | 'node-sweep'
      readonly text: string
    }

const capital = (text: string) => text.charAt(0).toUpperCase() + text.slice(1)
const landmarkName = (patient: Patient, id: string) =>
  linkedLandmarkName(patient.lab.linkedLesson, id)

/**
 * Whether the image on screen can be held now: the lab's own gate, said as the next move, then a
 * sweep since the node was clicked. The workbench counts rotation from the start, so it can say
 * the sweep is done before the node is found: Continue then asks for the sweep, and the debrief
 * does not hold that press against the learner.
 */
export function holdCheck(variant: Find4lVariant, run: Find4lRun, obs: EbusObservation): HoldCheck {
  const patient = patients[variant]
  const unmet = labGoalRequirements(patient.lab, obs).filter((requirement) => !requirement.met)
  if (!unmet.length)
    return arcSpan(run) >= SWEEP.minSpanDeg
      ? { ok: true }
      : {
          ok: false,
          reason: 'node-sweep',
          text: `Now sweep through the node: turn at least ${SWEEP.minSpanDeg}° with it in the image, then continue with it in view.`,
        }
  const missing = (id: string) => unmet.find((requirement) => requirement.id === id)
  const waiting = missing('ready') ?? missing('frame-ready')
  if (waiting) return { ok: false, reason: 'loading', text: waiting.text }
  if (missing('linked-landmarks') || missing('used-a-control')) {
    const next = LINKED_LANDMARKS[patient.lesson].find(
      (id) => !obs.linked?.identifiedStructures?.includes(id),
    )
    return {
      ok: false,
      reason: 'landmarks',
      text: next
        ? `Find the ${landmarkName(patient, next)} on the ultrasound image and click it first.`
        : 'Move a control first.',
    }
  }
  const updating = missing('linked-frame')
  if (updating) return { ok: false, reason: 'loading', text: updating.text }
  if (missing('scan'))
    return {
      ok: false,
      reason: 'out-of-view',
      text: 'The node is not in the image. Rotate back until it is, then continue with that image.',
    }
  const sweep = missing('linked-sweep')
  if (sweep) return { ok: false, reason: 'sweep', text: sweep.text }
  return { ok: false, reason: 'loading', text: unmet[0].text }
}

/** Continue with this image: hold it if the lab's gate is met, otherwise record why not. */
export function recordHold(
  variant: Find4lVariant,
  run: Find4lRun,
  obs: EbusObservation,
  now: number,
): Find4lRun {
  if (run.held || run.startedAt === null) return run
  const check = holdCheck(variant, run, obs)
  if (check.ok)
    return { ...run, held: { at: now - run.startedAt, roll: obs.roll, arc: arcSpan(run) } }
  if (check.reason === 'loading' || check.reason === 'node-sweep') return run
  return { ...run, refused: [...run.refused, check.reason] }
}

export function answerWith(run: Find4lRun, choice: string): Find4lRun {
  return run.held && run.answer === null ? { ...run, answer: choice } : run
}

/** What the text column says about the last thing the workbench showed. */
export function liveNote(variant: Find4lVariant, run: Find4lRun, obs: EbusObservation) {
  const patient = patients[variant]
  if (run.startedAt === null) return 'Loading the scope and the ultrasound image…'
  if (run.held)
    return 'Your image is held and the scope controls are paused. Answer the question below.'
  if (hasFound(run, patient.node))
    return `The node has been in the image across ${arcSpan(run)}° of rotation so far.`
  const last = run.found[run.found.length - 1]
  if (last) return `${capital(landmarkName(patient, last.id))} found at ${last.roll}° of rotation.`
  if (!obs.actionCount)
    return 'Turn the scope with the Scope rotation slider and watch the ultrasound image.'
  return null
}

/** Whole seconds as the kit's clock shows them. */
export function duration(seconds: number) {
  const s = Math.max(0, Math.round(seconds))
  const m = Math.floor(s / 60)
  return m ? `${m} min ${String(s % 60).padStart(2, '0')} s` : `${s} s`
}

const times = (n: number) => (n === 1 ? 'once' : `${n} times`)

export function choiceText(patient: Patient, text: string) {
  return patient.choiceLabel ? patient.choiceLabel(text) : text
}

export function find4lDebrief(variant: Find4lVariant, run: Find4lRun): DebriefRow[] {
  const patient = patients[variant]
  const landmarks = LINKED_LANDMARKS[patient.lesson]
  const count = (reason: HoldReason) => run.refused.filter((entry) => entry === reason).length
  const rows: DebriefRow[] = []

  rows.push({
    label: 'Finding the window',
    yours: run.window
      ? `The node first came into the image ${duration(run.window.at)} after the image appeared, at ${run.window.roll}° of rotation${run.restarts ? `, after ${run.restarts === 1 ? 'one restart' : `${run.restarts} restarts`} of the scan` : ''}.`
      : 'The node did not come into the image.',
    expected: patient.windowPath,
    met: run.window !== null && run.restarts === 0,
  })

  const early = count('landmarks')
  rows.push({
    label: 'The landmarks',
    yours:
      (run.found.length
        ? capital(
            run.found
              .map(
                (entry) =>
                  `${landmarkName(patient, entry.id)} at ${duration(entry.at)} (${entry.roll}°)`,
              )
              .join(', '),
          ) + '.'
        : 'None found.') +
      (early
        ? ` You selected Continue with this image ${times(early)} before you had found them all.`
        : ''),
    expected: patient.landmarkPath,
    met: landmarks.every((id) => hasFound(run, id)) && early === 0,
  })

  const arc = run.held?.arc ?? arcSpan(run)
  const outside = count('out-of-view')
  const unswept = count('sweep')
  rows.push({
    label: 'The sweep',
    yours:
      (run.arc
        ? `The node was in the image across ${arc}° of rotation.`
        : 'The node was not in the image.') +
      (outside
        ? ` You selected Continue with this image ${times(outside)} with the node out of the image.`
        : '') +
      (unswept ? ` You selected it ${times(unswept)} before the sweep was done.` : '') +
      (run.held ? '' : ' You did not continue with an image.'),
    expected: `Sweep through the node, at least ${SWEEP.minSpanDeg}° of rotation with it in the image, and continue with the node in view.`,
    met: run.held !== null && arc >= SWEEP.minSpanDeg && outside === 0 && unswept === 0,
  })

  const key = patient.question.choices.find((choice) => choice.correct)!
  const chosen = patient.question.choices.find((choice) => choice.id === run.answer)
  rows.push({
    label: 'Your answer',
    yours: chosen ? `${choiceText(patient, chosen.text)}. ${chosen.rationale}` : 'Not answered.',
    expected: `${choiceText(patient, key.text)}. ${key.rationale}`,
    met: !!chosen?.correct,
  })
  return rows
}
