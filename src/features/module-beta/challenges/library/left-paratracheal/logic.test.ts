import { capstoneLessons } from '@/features/ebus-guided/content/capstone'
import { CHAPTER_REVIEWS } from '@/features/ebus-guided/content/chapter-reviews'
import { lessonHref } from '@/features/ebus-guided/content/curriculum'
import { locateLessons } from '@/features/ebus-guided/content/locate'
import { labGoalMet } from '@/features/ebus-guided/content/types'
import {
  EMPTY_EBUS_OBSERVATION,
  isEbusConfig,
  isEbusObservation,
  type EbusObservation,
} from '@/lib/ebus-guided-bridge'
import { LINKED_LANDMARKS, LINKED_PRESETS } from '@/lib/ebus-linked-contract'
import meta from './meta'
import {
  FOUR_L_BELOW,
  N3_FIRST,
  SWEEP,
  TWO_L_BORDER,
  answerWith,
  emptyRun,
  find4lDebrief,
  find4lTasks,
  holdCheck,
  liveNote,
  observe,
  patients,
  recordHold,
  type Find4lRun,
  type Find4lVariant,
} from './logic'
import { SCAN_WINDOWS, play, scanner, type ScanStep } from './scan'

/** A session: the workbench's observations arrive one second apart and feed the run. */
function session(variant: Find4lVariant) {
  const patient = patients[variant]
  const scan = scanner(patient.lesson, patient.lab.initialRoll!)
  let run: Find4lRun = emptyRun
  let now = 1000
  let last: EbusObservation = EMPTY_EBUS_OBSERVATION
  const feed = (observations: EbusObservation[]) => {
    for (const obs of observations) {
      expect(isEbusObservation(obs)).toBe(true)
      last = obs
      run = observe(run, obs, now)
      now += 1
    }
  }
  feed(play(scan, []))
  return {
    scan,
    get run() {
      return run
    },
    get last() {
      return last
    },
    moves(steps: readonly ScanStep[]) {
      feed(play(scan, steps).slice(1))
    },
    feed,
    hold() {
      run = recordHold(variant, run, last, now)
      return holdCheck(variant, run, last)
    },
    answer(choice: string) {
      run = answerWith(run, choice)
    },
  }
}

const keyOf = (variant: Find4lVariant) =>
  patients[variant].question.choices.find((choice) => choice.correct)!.id
const done = (variant: Find4lVariant, run: Find4lRun) =>
  Object.fromEntries(find4lTasks(variant, run).map((task) => [task.id, task.done]))
const row = (variant: Find4lVariant, run: Find4lRun, label: string) =>
  find4lDebrief(variant, run).find((entry) => entry.label === label)!

describe.each(meta.variants)('left-paratracheal: %s', (variant) => {
  const patient = patients[variant]

  it('scans the course lab at its own preset, opening with the node out of the image', () => {
    expect(patient.lab).toMatchObject({
      kind: 'simulator',
      linkedLesson: patient.lesson,
      goal: 'scan',
      controls: ['roll'],
      presetKey: LINKED_PRESETS[patient.lesson],
    })
    // The node the sweep is about is the lab's last landmark.
    const landmarks = LINKED_LANDMARKS[patient.lesson]
    expect(landmarks[landmarks.length - 1]).toBe(patient.node)
    const start = patient.lab.initialRoll!
    expect(Math.abs(start)).toBeLessThanOrEqual(90)
    const [low, high] = SCAN_WINDOWS[patient.lesson].inView
    expect(start < low || start > high).toBe(true)
    // The workbench accepts the configuration the challenge sends.
    expect(
      isEbusConfig({
        sessionId: `challenge-left-paratracheal-${variant}-0-generation`,
        kind: 'simulator',
        presetKey: patient.lab.presetKey,
        controls: patient.lab.controls,
        locked: false,
        reveal: false,
        view: 'sector',
        linkedLesson: patient.lesson,
        linkedVariant: 'guided',
        linkedTaskVersion: 2,
        initialRoll: start,
        initialDepth: 40,
        initialGain: 0,
      }),
    ).toBe(true)
    const opening = session(variant)
    expect(opening.last.targetVisible).toBe(false)
    expect(find4lTasks(variant, opening.run).some((task) => task.done)).toBe(false)
  })

  it('is solved by the expert path, and the debrief says so', () => {
    const run = session(variant)
    run.moves(patient.expertScript)
    expect(labGoalMet(patient.lab, run.last)).toBe(true)
    expect(run.hold()).toEqual({ ok: true })
    expect(run.run.held).not.toBeNull()
    expect(done(variant, run.run)).toMatchObject({ sweep: true, answer: false })
    run.answer(keyOf(variant))
    expect(find4lTasks(variant, run.run).every((task) => task.done)).toBe(true)
    expect(run.run.refused).toEqual([])
    expect(run.run.held!.arc).toBeGreaterThanOrEqual(SWEEP.minSpanDeg)
    const rows = find4lDebrief(variant, run.run)
    expect(rows).toHaveLength(4)
    expect(rows.filter((entry) => !entry.met)).toEqual([])
    expect(liveNote(variant, run.run, run.last)).toMatch(/held/)
  })
})

describe('the expert paths, step by step', () => {
  it('4L: the arch away from the start, back to the pulmonary artery, then the node', () => {
    const run = session('case-1')
    // At the start the pulmonary artery is in the image, but the task bar asks for the arch first.
    expect(run.scan.click('pulmonary_artery')).toBeNull()
    run.moves([{ turnTo: -30 }, { click: 'aorta' }, { turnTo: 70 }, { click: 'pulmonary_artery' }])
    expect(done('case-1', run.run)).toMatchObject({
      aorta: true,
      pulmonary_artery: true,
      station_4l: false,
    })
    // On the way to the arch the node passes through the image, from 40°.
    expect(run.run.window).toMatchObject({ roll: 40 })
    run.moves([{ turnTo: 10 }])
    run.moves([{ click: 'station_4l' }])
    expect(done('case-1', run.run).station_4l).toBe(true)
    // The sweep counts from the click, not from the pass on the way to the arch.
    expect(liveNote('case-1', run.run, run.last)).toBe(
      'The node has been in the image across 0° of rotation so far.',
    )
  })

  it('turned away: the node passes through the image before the pulmonary artery can be found', () => {
    const run = session('case-2')
    expect(run.scan.click('aorta')).not.toBeNull()
    // The pulmonary artery is not in the image at the start, and the node is not asked for yet.
    expect(run.scan.click('pulmonary_artery')).toBeNull()
    run.moves([{ turnTo: 0 }])
    expect(run.scan.click('station_4l')).toBeNull()
    expect(run.run.window).not.toBeNull()
    run.moves([
      { turnTo: 65 },
      { click: 'pulmonary_artery' },
      { turnTo: 10 },
      { click: 'station_4l' },
    ])
    expect(done('case-2', run.run)).toMatchObject({
      aorta: true,
      pulmonary_artery: true,
      station_4l: true,
    })
  })

  it('2L: the arch, then the node above it, with no pulmonary artery to find', () => {
    expect(find4lTasks('case-3', emptyRun).map((task) => task.id)).toEqual([
      'aorta',
      'station_2l',
      'sweep',
      'answer',
    ])
  })
})

describe('typical mistakes', () => {
  it('continuing at the first sight of the node asks for the sweep, and is not held against it', () => {
    const run = session('case-1')
    run.moves([
      { turnTo: -30 },
      { click: 'aorta' },
      { turnTo: 70 },
      { click: 'pulmonary_artery' },
      { turnTo: 35 },
      { click: 'station_4l' },
    ])
    // The workbench counts the rotation from the start, so its own sweep is already done.
    expect(labGoalMet(patients['case-1'].lab, run.last)).toBe(true)
    expect(run.hold()).toMatchObject({ ok: false, reason: 'node-sweep' })
    expect(run.run.held).toBeNull()
    expect(run.run.refused).toEqual([])
    run.moves([{ turnTo: 10 }])
    expect(run.hold()).toEqual({ ok: true })
    run.answer(keyOf('case-1'))
    expect(row('case-1', run.run, 'The sweep').met).toBe(true)
  })

  it('continuing with the node out of the image is refused and recorded', () => {
    const run = session('case-1')
    run.moves([
      { turnTo: -30 },
      { click: 'aorta' },
      { turnTo: 70 },
      { click: 'pulmonary_artery' },
      { turnTo: 10 },
      { click: 'station_4l' },
      { turnTo: -60 },
    ])
    expect(run.last.targetVisible).toBe(false)
    expect(run.hold()).toMatchObject({ ok: false, reason: 'out-of-view' })
    expect(run.run.held).toBeNull()
    expect(done('case-1', run.run).sweep).toBe(false)
    run.moves([{ turnTo: 0 }])
    expect(run.hold()).toEqual({ ok: true })
    run.answer(keyOf('case-1'))
    const sweep = row('case-1', run.run, 'The sweep')
    expect(sweep.met).toBe(false)
    expect(sweep.yours).toContain('once with the node out of the image')
  })

  it('continuing before the landmarks are found is refused, and names the next one', () => {
    const run = session('case-3')
    run.moves([{ turnTo: 10 }])
    expect(run.hold()).toEqual({
      ok: false,
      reason: 'landmarks',
      text: 'Find the aortic arch on the ultrasound image and click it first.',
    })
    run.moves([{ click: 'aorta' }, { click: 'station_2l' }, { turnTo: -15 }])
    expect(run.hold()).toEqual({ ok: true })
    run.answer(keyOf('case-3'))
    expect(row('case-3', run.run, 'The landmarks').met).toBe(false)
    expect(row('case-3', run.run, 'The sweep').met).toBe(true)
  })

  it('a reset in the workbench is recorded as a restart and its findings cleared', () => {
    const run = session('case-2')
    run.moves([{ click: 'aorta' }, { turnTo: 20 }])
    expect(done('case-2', run.run).aorta).toBe(true)
    run.feed([EMPTY_EBUS_OBSERVATION, run.scan.restart()])
    expect(run.run.restarts).toBe(1)
    expect(done('case-2', run.run).aorta).toBe(false)
    run.moves(patients['case-2'].expertScript)
    expect(run.hold()).toEqual({ ok: true })
    run.answer(keyOf('case-2'))
    expect(row('case-2', run.run, 'Finding the window').met).toBe(false)
    expect(row('case-2', run.run, 'Finding the window').yours).toContain('after one restart')
  })

  it('the first choice is the one recorded; a choice other than the key leaves the answer row unmet', () => {
    const run = session('case-2')
    run.moves(patients['case-2'].expertScript)
    run.hold()
    const other = patients['case-2'].question.choices.find((choice) => !choice.correct)!
    run.answer(other.id)
    run.answer(keyOf('case-2'))
    expect(run.run.answer).toBe(other.id)
    const answer = row('case-2', run.run, 'Your answer')
    expect(answer.met).toBe(false)
    expect(answer.expected).toBe(
      'Station 5. The lateral subaortic compartment differs from medial 4L.',
    )
  })

  it('cannot answer before an image is held', () => {
    expect(answerWith(emptyRun, 'b').answer).toBeNull()
  })
})

describe('the workbench stream', () => {
  it('ignores observations before the image appears, and starts the clock on the first frame', () => {
    let run = observe(emptyRun, EMPTY_EBUS_OBSERVATION, 10)
    expect(run).toBe(emptyRun)
    run = observe(run, { ...EMPTY_EBUS_OBSERVATION, ready: true }, 11)
    expect(run.startedAt).toBeNull()
    expect(liveNote('case-1', run, EMPTY_EBUS_OBSERVATION)).toMatch(/^Loading/)
    expect(holdCheck('case-1', run, EMPTY_EBUS_OBSERVATION)).toMatchObject({
      ok: false,
      reason: 'loading',
    })
    expect(recordHold('case-1', run, EMPTY_EBUS_OBSERVATION, 12)).toBe(run)
  })

  it('changes nothing once the image is held', () => {
    const run = session('case-1')
    run.moves(patients['case-1'].expertScript)
    run.hold()
    const held = run.run
    run.moves([{ turnTo: -80 }])
    expect(run.run).toBe(held)
  })
})

describe('the copy', () => {
  const left = locateLessons.find((lesson) => lesson.id === 'left-paratracheal')!

  it('links to the 4L lesson and reuses its labs and questions', () => {
    expect(meta.lesson).toBe(lessonHref('left-paratracheal'))
    expect(patients['case-1'].lab).toBe(left.lab)
    expect(patients['case-1'].question).toBe(left.question)
    expect(patients['case-3'].lab).toBe(left.transferLab)
    expect(patients['case-2'].lab.initialRoll).toBe(-left.lab!.initialRoll!)
  })

  it('quotes the course text it reuses', () => {
    const capstone = JSON.stringify(capstoneLessons)
    expect(capstone).toContain(N3_FIRST)
    const reviews = JSON.stringify(CHAPTER_REVIEWS)
    expect(reviews).toContain(TWO_L_BORDER)
    expect(reviews).toContain(FOUR_L_BELOW)
    expect(left.worked.context).toBe(
      patients['case-2'].brief[0].replace('Staging EBUS. On CT, a', 'A'),
    )
    expect(left.paragraphs[0]).toContain(
      patients['case-3'].question.choices.find((choice) => choice.correct)!.rationale,
    )
  })

  it('avoids builder and scoring words in what the learner reads', () => {
    const text = meta.variants.flatMap((variant) => {
      const patient = patients[variant]
      return [
        ...patient.brief,
        patient.windowPath,
        patient.landmarkPath,
        ...patient.expertPath,
        ...patient.teaching.map((item) => item.lead + ' ' + item.text),
        patient.questionLead ?? '',
        patient.question.prompt,
        ...patient.question.choices.flatMap((choice) => [choice.text, choice.rationale]),
        ...find4lTasks(variant, emptyRun).flatMap((task) => [task.label, task.detail ?? '']),
      ]
    })
    const banned =
      /\b(simulat\w*|model\w*|authored|preset|synthetic|engine|reducer|seed|state|score|points?|grade|pass|mastery|exam|quiz|competency|correct|incorrect|wrong)\b/i
    expect(text.filter((line) => banned.test(line))).toEqual([])
  })
})
