import { isEusbObservation, type EusbObservation } from '@/lib/eus-b-guided-bridge'
import { eusbLab, type EusbLabId } from '@/lib/eus-b-guided-contract'
import meta from './meta'
import {
  answerWith,
  continueRun,
  emptyRun,
  esophagusDebrief,
  esophagusTasks,
  liveNote,
  observe,
  patients,
  questionOpen,
  retryStage,
  stageOf,
  type EsophagusRun,
  type EsophagusVariant,
} from './logic'
import { expertObservations, foundView, marked, opened, shownView } from './scan'

const variants = [...meta.variants] as EsophagusVariant[]
const STATION_NAME = /station (\d+[LR]?)/i

const feed = (
  variant: EsophagusVariant,
  run: EsophagusRun,
  list: readonly EusbObservation[],
  now = 100,
) => list.reduce((before, obs, index) => observe(variant, before, obs, now + index), run)

/** Every lab of the patient, worked as the expert does, up to the question. */
function toQuestion(variant: EsophagusVariant) {
  return patients[variant].stages.reduce(
    (run, stage) => continueRun(variant, feed(variant, run, expertObservations(stage.lab))),
    emptyRun,
  )
}
const key = (variant: EsophagusVariant) =>
  patients[variant].question.choices.find((choice) => choice.correct)!.id
const other = (variant: EsophagusVariant, text: RegExp) =>
  patients[variant].question.choices.find((choice) => text.test(choice.text))!.id
const row = (variant: EsophagusVariant, run: EsophagusRun, label: string) =>
  esophagusDebrief(variant, run).find((item) => item.label === label)!

describe.each(variants)('%s', (variant) => {
  it('posts observations the bridge accepts', () => {
    for (const stage of patients[variant].stages)
      for (const obs of [...expertObservations(stage.lab), opened(stage.lab)])
        expect(isEusbObservation(obs)).toBe(true)
  })

  it('has nothing done at the start', () => {
    expect(esophagusTasks(variant, emptyRun).some((task) => task.done)).toBe(false)
    const waiting = feed(variant, emptyRun, [opened(stageOf(variant, emptyRun).lab)])
    expect(esophagusTasks(variant, waiting).some((task) => task.done)).toBe(false)
    expect(questionOpen(variant, waiting)).toBe(false)
  })

  it('is met in full along the expert path', () => {
    let run = toQuestion(variant)
    expect(questionOpen(variant, run)).toBe(true)
    run = answerWith(variant, run, key(variant))
    const tasks = esophagusTasks(variant, run)
    expect(tasks.length).toBeGreaterThanOrEqual(4)
    expect(tasks.length).toBeLessThanOrEqual(6)
    expect(tasks.every((task) => task.done)).toBe(true)
    const rows = esophagusDebrief(variant, run)
    expect(rows.length).toBeLessThanOrEqual(6)
    expect(rows.filter((item) => !item.met)).toEqual([])
  })

  it('starts each lab where the one before it ended', () => {
    const finds = patients[variant].stages.filter((stage) => stage.kind === 'find')
    const starts = finds.map((stage) => eusbLab(stage.lab).start)
    for (let index = 1; index < finds.length; index += 1)
      expect(starts[index]).toEqual({ view: eusbLab(finds[index - 1].lab).target })
  })

  it('asks for the landmarks of the view it asked the learner to find', () => {
    const { stages } = patients[variant]
    const mark = stages.find((stage) => stage.kind === 'mark')!
    const last = [...stages].reverse().find((stage) => stage.kind === 'find')!
    expect(eusbLab(mark.lab).start).toEqual({ view: eusbLab(last.lab).target })
    expect(stages[stages.length - 1]).toBe(mark)
  })

  it('keeps the question shut to a learner who has not worked for it', () => {
    expect(answerWith(variant, emptyRun, key(variant))).toBe(emptyRun)
    const first = stageOf(variant, emptyRun)
    expect(continueRun(variant, emptyRun)).toBe(emptyRun)
    // An observation of another lab, or of the landmark task before its turn, counts for nothing.
    const mark = patients[variant].stages.find((stage) => stage.kind === 'mark')!
    const early = marked(mark.lab, [...eusbLab(mark.lab).landmarks!])
    expect(observe(variant, emptyRun, early, 1)).toBe(emptyRun)
    expect(first.kind).toBe('find')
  })

  it('freezes once answered', () => {
    const done = answerWith(variant, toQuestion(variant), 'a')
    expect(answerWith(variant, done, key(variant))).toBe(done)
    const lab = stageOf(variant, done).lab
    expect(observe(variant, done, marked(lab, [], [], 9), 900)).toBe(done)
    expect(retryStage(variant, done)).toBe(done)
    expect(continueRun(variant, done)).toBe(done)
  })
})

it('gives the three patients three different answers', () => {
  const answers = variants.map(
    (variant) => patients[variant].question.choices.find((choice) => choice.correct)!.text,
  )
  expect(new Set(answers).size).toBe(3)
})

it('never says the station the learner has to name before it is answered', () => {
  for (const variant of ['case-1', 'case-2'] as const) {
    const station = patients[variant].question.choices
      .find((choice) => choice.correct)!
      .text.match(STATION_NAME)![1]
    const patient = patients[variant]
    const said = [
      ...patient.brief,
      patient.questionLead,
      patient.question.prompt,
      ...esophagusTasks(variant, emptyRun).flatMap((task) => [task.label, task.detail ?? '']),
      liveNote(variant, toQuestion(variant)) ?? '',
    ].join(' ')
    expect(said).not.toMatch(new RegExp(`station ${station}\\b`, 'i'))
    // The lab's own panel must not name it either: it lists what the landmark task asks for.
    const mark = patient.stages.find((stage) => stage.kind === 'mark')!
    expect(eusbLab(mark.lab).landmarks!.some((name) => name.startsWith('station'))).toBe(false)
  }
})

describe('typical mistakes', () => {
  it('names a view that was shown, and lets the learner go back and find it', () => {
    const lab: EusbLabId = 'station-8-reach'
    const helped = feed('case-1', emptyRun, [opened(lab), shownView(lab)])
    expect(esophagusTasks('case-1', helped)[0]).toMatchObject({ done: true })
    expect(esophagusTasks('case-1', helped)[0].label).toMatch(/shown to you/)
    expect(row('case-1', helped, 'Finding the node')).toMatchObject({
      met: false,
      yours: 'You asked to be shown this view and went on with it.',
    })
    const again = retryStage('case-1', helped)
    expect(esophagusTasks('case-1', again)[0].done).toBe(false)
    const own = feed('case-1', again, [opened(lab), foundView(lab)])
    expect(row('case-1', own, 'Finding the node')).toMatchObject({
      met: true,
      yours: expect.stringContaining('asked to be shown the view once'),
    })
    // A view found by hand is not thrown away.
    expect(retryStage('case-1', own)).toBe(own)
  })

  it('counts clicks on something else, and landmarks that were shown', () => {
    const lab: EusbLabId = 'adrenal-landmarks'
    let run = emptyRun
    for (const reach of ['celiac-rotate', 'adrenal-reach'] as const)
      run = continueRun('case-3', feed('case-3', run, expertObservations(reach)))
    run = feed('case-3', run, [
      opened(lab),
      marked(lab, [], [], 2),
      marked(lab, ['left_kidney'], [], 2),
      marked(lab, ['left_kidney'], ['left_adrenal'], 2),
    ])
    const landmarks = row('case-3', run, 'The landmarks')
    expect(landmarks.met).toBe(false)
    expect(landmarks.yours).toContain('You were shown the left adrenal gland.')
    expect(landmarks.yours).toContain('Clicks that landed on something else: 2.')
    expect(questionOpen('case-3', run)).toBe(true)
  })

  it('takes the report’s station at its word', () => {
    for (const variant of ['case-1', 'case-2'] as const) {
      const run = answerWith(variant, toQuestion(variant), other(variant, /Station 7/))
      const answer = row(variant, run, 'Your answer')
      expect(answer.met).toBe(false)
      expect(answer.yours).toContain('Station 7 lies above the left atrium, under the carina.')
    }
  })

  it('puts the kidney in front of the gland', () => {
    const run = answerWith('case-3', toQuestion('case-3'), other('case-3', /kidney, then adrenal/))
    expect(row('case-3', run, 'Your answer')).toMatchObject({ met: false })
  })
})

it('takes nothing back when the lab reloads during the landmark task', () => {
  const lab: EusbLabId = 'station-8-landmarks'
  let run = continueRun('case-1', feed('case-1', emptyRun, expertObservations('station-8-reach')))
  run = feed('case-1', run, [marked(lab, ['left_atrium'], [], 1), opened(lab)])
  expect(run.marks[lab]).toEqual({ keys: ['left_atrium'], shown: [], wrong: 1 })
})
