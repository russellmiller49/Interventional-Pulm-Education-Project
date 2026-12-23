import { existsSync, readFileSync } from 'node:fs'
import path from 'node:path'

import { teachingNumberErrors } from '@/features/learning-module/numbers/teachingNumbers'

import { candidates } from '../content/candidates'
import { practiceCases } from '../content/cases'
import { emergencies } from '../content/emergencies'
import { lateProblems } from '../content/lateProblems'
import { isLessonId, lessons } from '../content/lessons'
import { chartItems, roles } from '../content/preparation'
import { procedureSteps } from '../content/procedure'
import { assessmentQuestions } from '../content/quizItems'
import { tracheostomyReferences, tracheostomyTopics } from '../content/references'
import { procedureSequence } from '../content/sequences'
import { TRACHEOSTOMY_NUMBERS } from '../content/teachingNumbers'
import { troubles } from '../content/troubles'

const root = path.join(__dirname, '..')
const referenceIds = new Set(tracheostomyReferences.map(({ id }) => id))

/** Every keyed decision outside the lesson text. */
const decisions = [
  ...assessmentQuestions.map((item) => ({ ...item, at: item.id })),
  ...practiceCases.flatMap(({ id, stages }) =>
    stages.map((item, i) => ({ ...item, at: `${id} ${i + 1}` })),
  ),
  ...emergencies.flatMap(({ id, stages }) =>
    stages.map((item, i) => ({ ...item, prompt: item.now, at: `${id} ${i + 1}` })),
  ),
]

describe('tracheostomy lessons', () => {
  it('has one view per lesson and unique ids', () => {
    const source = readFileSync(path.join(root, 'lessons/Lesson.tsx'), 'utf8')
    expect(new Set(lessons.map(({ id }) => id)).size).toBe(lessons.length)
    for (const [, name] of source.matchAll(/import\('\.\/(\w+)'\)/g))
      expect(existsSync(path.join(root, 'lessons', `${name}.tsx`))).toBe(true)
    expect(source.match(/import\('\.\/\w+'\)/g)).toHaveLength(lessons.length)
  })

  it('orders the steps of the procedure like the animation', () => {
    const steps = procedureSequence.steps.map(({ id }) => id)
    expect(new Set(steps).size).toBe(steps.length)
    expect(steps.indexOf('needle')).toBeLessThan(steps.indexOf('wire'))
    expect(steps.indexOf('confirm')).toBeLessThan(steps.indexOf('extubate'))
    expect(procedureSteps).toHaveLength(12)
  })
})

describe('tracheostomy decisions', () => {
  it.each(decisions.map((item) => [item.at, item] as const))('%s is well formed', (_, item) => {
    expect(item.options.length).toBeGreaterThanOrEqual(3)
    expect(item.options[item.answer]).toBeDefined()
    expect(new Set(item.options.map(({ text }) => text)).size).toBe(item.options.length)
    for (const { text, why } of item.options) {
      expect(why.length).toBeGreaterThan(20)
      expect(`${text} ${why}`).not.toMatch(/\b(in)?correct(ly)?\b|\bwrong\b/i)
    }
    expect(item.prompt).not.toMatch(/\b(in)?correct\b|\bwrong\b/i)
  })

  it('spreads the answers of the assessment evenly', () => {
    const counts = [0, 1, 2, 3].map(
      (i) => assessmentQuestions.filter(({ answer }) => answer === i).length,
    )
    expect(assessmentQuestions).toHaveLength(16)
    expect(counts).toEqual([4, 4, 4, 4])
  })

  it('does not key the longest option every time', () => {
    const longest = decisions.filter(({ options, answer }) =>
      options.every(({ text }) => text.length <= options[answer].text.length),
    )
    expect(longest.length / decisions.length).toBeLessThan(0.65)
  })

  it('links every case and question to a lesson and to listed sources', () => {
    for (const { lesson, referenceIds: cited } of [...practiceCases, ...assessmentQuestions]) {
      expect(isLessonId(lesson)).toBe(true)
      expect(cited.length).toBeGreaterThan(0)
      for (const id of cited) expect(referenceIds).toContain(id)
    }
  })
})

describe('tracheostomy sources and numbers', () => {
  it('has a complete, unsigned register that resolves', () => {
    expect(teachingNumberErrors(TRACHEOSTOMY_NUMBERS, referenceIds)).toEqual([])
    expect(TRACHEOSTOMY_NUMBERS.rows.every(({ signedBy }) => signedBy === null)).toBe(true)
  })

  it('lists each source once, with an https link and a topic', () => {
    expect(referenceIds.size).toBe(tracheostomyReferences.length)
    for (const { url, topic } of tracheostomyReferences) {
      expect(url).toMatch(/^https:\/\//)
      expect(tracheostomyTopics[topic]).toBeDefined()
    }
  })

  it('keeps builder words and British spellings out of the teaching text', () => {
    const text = JSON.stringify([
      lessons,
      procedureSteps,
      troubles,
      candidates,
      chartItems,
      roles,
      lateProblems,
      emergencies,
      practiceCases,
      assessmentQuestions,
      procedureSequence,
      tracheostomyReferences.map(({ use }) => use),
    ])
    expect(text).not.toMatch(
      /\b(simulated|modeled|schematic|authored|placeholder|the textbook|local policy)\b/i,
    )
    expect(text).not.toMatch(/haemo|\boesoph|anaesth|tumour|colour|litre|\bcentre|paralys(ed|ing)/i)
  })
})
