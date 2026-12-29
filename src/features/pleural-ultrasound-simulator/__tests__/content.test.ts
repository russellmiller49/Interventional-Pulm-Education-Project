/** @jest-environment node */
import { teachingNumberErrors } from '../../learning-module/numbers/teachingNumbers'
import { CASES } from '../content/cases'
import { ACTIVITIES, optionOrder } from '../content/course'
import { LESSONS } from '../content/lessons'
import { PATIENTS } from '../content/patients'
import { SOURCES } from '../content/sources'
import { PLEURAL_US_NUMBERS } from '../content/teachingNumbers'
import type { AskStep, Lesson, Step } from '../content/types'

const asks = ACTIVITIES.flatMap((activity) =>
  activity.steps.flatMap((step) =>
    step.kind === 'ask' ? [{ name: `${activity.id}: ${step.title}`, activity, step }] : [],
  ),
)

const words = (step: Step): string[] => [
  step.title,
  ...step.text,
  ...(step.kind === 'ask'
    ? [step.question, ...step.options.flatMap((o) => [o.text, o.why])]
    : [step.task, step.found]),
]
const everything = (activity: Lesson) => [
  activity.title,
  activity.aim,
  ...activity.takeaways,
  ...activity.steps.flatMap(words),
  ...('stem' in activity
    ? [String(activity.stem), String((activity as (typeof CASES)[number]).diagnosis)]
    : []),
]

describe('the course', () => {
  it('has six lessons and eight patients with ids of their own', () => {
    expect(LESSONS).toHaveLength(6)
    expect(CASES).toHaveLength(8)
    expect(new Set(ACTIVITIES.map((a) => a.id)).size).toBe(14)
  })

  it('gives every step a title of its own within its activity', () => {
    for (const { steps } of ACTIVITIES) {
      expect(new Set(steps.map((s) => s.title)).size).toBe(steps.length)
    }
  })

  it('has a view to show wherever the learner must find one', () => {
    for (const { steps } of ACTIVITIES)
      for (const step of steps) if (step.kind !== 'ask') expect(step.show).toBeDefined()
  })

  it('cites sources that exist, each with a link', () => {
    for (const { sources } of ACTIVITIES) {
      expect(sources.length).toBeGreaterThan(0)
      for (const id of sources) expect(SOURCES[id].url).toMatch(/^https:\/\//)
    }
  })
})

describe('the wording', () => {
  // Words about the software, and words that grade the learner.
  const refused =
    /\b(correct|incorrect|wrong|scored?|scoring|grad(?:e|ed|ing)|mastery|synthetic|simulated|simulation|simulator|authored|prototype|experimental|preset|placeholder|utili[sz]e|leverage)\b/i

  it.each(ACTIVITIES.map((a) => [a.id, a] as const))('%s stays plain', (_, activity) => {
    for (const line of everything(activity)) {
      expect(line).not.toMatch(refused)
      expect(line).not.toMatch(/—|\.\.|\s{2}/)
    }
  })

  it('does not name the diagnosis in a patient’s title or story', () => {
    for (const { title, stem } of CASES) {
      expect(`${title} ${stem}`).not.toMatch(
        /hemothorax|pneumothorax|ascites|malignan|empyema|edema/i,
      )
    }
  })
})

describe('the questions', () => {
  it.each(asks.map((a) => [a.name, a.step] as const))(
    '%s has four options, each explained',
    (_, step) => {
      expect(step.options).toHaveLength(4)
      expect(new Set(step.options.map((o) => o.text)).size).toBe(4)
      expect(step.options[step.key]).toBeDefined()
      for (const { why } of step.options) expect(why.length).toBeGreaterThan(40)
    },
  )

  it('does not give the answer away by its length', () => {
    const longest = asks.filter(({ step }) => {
      const sizes = step.options.map((o) => o.text.length)
      return sizes[step.key] === Math.max(...sizes)
    })
    expect(longest.length / asks.length).toBeLessThan(0.5)
  })

  it('does not favor a position, and keeps the order for a given question', () => {
    const seats = asks.map(({ activity, step }) => {
      const order = optionOrder(activity, step)
      expect([...order].sort()).toEqual([0, 1, 2, 3])
      expect(optionOrder(activity, step)).toEqual(order)
      return order.indexOf((step as AskStep).key)
    })
    for (const seat of [0, 1, 2, 3]) {
      const share = seats.filter((s) => s === seat).length / seats.length
      expect(share).toBeGreaterThan(0.08)
      expect(share).toBeLessThan(0.45)
    }
  })
})

describe('the clinical numbers', () => {
  const { rows } = PLEURAL_US_NUMBERS

  it('trace to the listed sources and wait for a clinical signature', () => {
    expect(teachingNumberErrors(PLEURAL_US_NUMBERS, new Set(Object.keys(SOURCES)))).toEqual([])
    for (const row of rows) {
      expect(row.signedBy).toBeNull()
      expect(row.signedOn).toBeNull()
    }
  })

  it('all reach the learner', () => {
    const text = ACTIVITIES.flatMap(everything).join(' ')
    for (const { value } of rows) expect(text).toContain(value)
  })
})

it('labels every patient without giving anything away twice', () => {
  const labels = Object.values(PATIENTS).map((p) => p.label)
  expect(new Set(labels).size).toBe(labels.length)
})
