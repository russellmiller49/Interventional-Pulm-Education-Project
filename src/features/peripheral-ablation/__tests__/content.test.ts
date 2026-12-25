import { readdirSync, readFileSync } from 'node:fs'
import path from 'node:path'
import ts from 'typescript'

import type { DecisionOption } from '@/features/procedure-course/course'
import { courseContentErrors } from '@/features/procedure-course/testing'

import { practiceCases } from '../content/cases'
import { complications } from '../content/complications'
import { course } from '../content/course'
import { energyStories } from '../content/energies'
import { controlRows, headlines, sideBySide, trials } from '../content/evidence'
import { healingCourses } from '../content/followUp'
import { immuneStudies, immuneSteps } from '../content/immune'
import { marginCases } from '../content/marginCases'
import { energies, matrix, others } from '../content/matrix'
import { procedureSteps } from '../content/procedure'
import { assessmentQuestions } from '../content/quizItems'
import { sources } from '../content/references'
import { referrals } from '../content/referrals'
import { procedureSequence } from '../content/sequences'
import { siteNotes } from '../content/sites'
import { ABLATION_NUMBERS } from '../content/teachingNumbers'
import { terms } from '../content/terms'

const folder = path.join(__dirname, '../lessons')
const files = readdirSync(folder).filter((name) => /^\w+Lesson\.tsx$/.test(name))

/** The words between the tags of a lesson, and the questions asked in it. */
function readLesson(name: string) {
  const file = readFileSync(path.join(folder, name), 'utf8')
  const tree = ts.createSourceFile(name, file, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX)
  const words: string[] = []
  const checks: { prompt: string; options: DecisionOption[]; answer: number }[] = []
  // Questions are written out in the lesson, except those that come from the content files.
  const read = (node: ts.Expression) => new Function(`return ${node.getText()}`)()
  const visit = (node: ts.Node) => {
    if (ts.isJsxText(node)) words.push(node.text.replace(/\s+/g, ' ').trim())
    if (ts.isJsxSelfClosingElement(node) && node.tagName.getText() === 'Check') {
      const given: Record<string, unknown> = {}
      for (const property of node.attributes.properties) {
        if (!ts.isJsxAttribute(property) || !property.initializer) continue
        const { initializer } = property
        if (ts.isStringLiteral(initializer)) given[property.name.getText()] = initializer.text
        else if (
          ts.isJsxExpression(initializer) &&
          initializer.expression &&
          (ts.isArrayLiteralExpression(initializer.expression) ||
            ts.isNumericLiteral(initializer.expression))
        )
          given[property.name.getText()] = read(initializer.expression)
      }
      if (given.options) checks.push(given as unknown as (typeof checks)[number])
    }
    ts.forEachChild(node, visit)
  }
  visit(tree)
  return { words: words.filter(Boolean), checks }
}

const lessons = files.map((name) => ({ name, ...readLesson(name) }))
const decisions = [
  ...lessons.flatMap(({ name, checks }) => checks.map((check) => ({ ...check, at: name }))),
  ...complications.map((item) => ({ ...item, at: `complication ${item.id}` })),
]

describe('peripheral ablation content', () => {
  it('has well-formed decisions, links, numbers and plain wording', () => {
    expect(
      courseContentErrors({
        course,
        cases: practiceCases,
        questions: assessmentQuestions,
        decisions,
        sources,
        numbers: ABLATION_NUMBERS,
        text: [
          ...lessons.map(({ words }) => words),
          complications,
          energyStories,
          controlRows,
          headlines,
          sideBySide,
          trials,
          healingCourses,
          immuneStudies,
          immuneSteps,
          marginCases,
          matrix,
          others,
          procedureSteps,
          referrals,
          procedureSequence,
          siteNotes,
          terms,
          sources.references.map(({ use }) => use),
          ABLATION_NUMBERS.rows,
        ],
      }),
    ).toEqual([])
  })

  it('has a view, words and a question for every lesson', () => {
    expect(lessons).toHaveLength(course.lessons.length)
    for (const { name, words, checks } of lessons) {
      expect({ name, words: words.join(' ').length > 150 }).toEqual({ name, words: true })
      if (!name.startsWith('Complications'))
        expect({ name, n: checks.length }).toEqual({ name, n: 1 })
    }
  })

  it('leaves every number unsigned', () => {
    expect(ABLATION_NUMBERS.rows.filter(({ signedBy, signedOn }) => signedBy || signedOn)).toEqual(
      [],
    )
  })

  it('cites every source it lists', () => {
    const cited = new Set([
      // Behind lesson text rather than a number or a question: paralysis with saline radiofrequency,
      // the definition of technical success that lesson 1 asks about, growth in the first days.
      'rangamuwa-2025',
      'xu-mwa-2025',
      'kodama-2019',
      ...ABLATION_NUMBERS.rows.flatMap((row) => row.sources.map(({ sourceId }) => sourceId)),
      ...[...practiceCases, ...assessmentQuestions].flatMap(({ referenceIds }) => referenceIds),
    ])
    expect(sources.references.map(({ id }) => id).filter((id) => !cited.has(id))).toEqual([])
  })

  it('fills every cell of the comparison', () => {
    for (const { rows } of matrix)
      for (const { cells } of rows) for (const { id } of energies) expect(cells[id]).toBeTruthy()
  })

  it('scans before it treats and waits before it judges', () => {
    const order = procedureSequence.steps.map(({ id }) => id)
    expect(new Set(order).size).toBe(order.length)
    const animated = procedureSteps.map(({ id }) => id as string)
    for (const steps of [order, animated]) {
      const at = (id: string) => steps.indexOf(id)
      expect(at('baseline')).toBeLessThan(at('navigate'))
      expect(at('needle')).toBeLessThan(at('applicator'))
      expect(at('applicator')).toBeLessThan(at('energy'))
      expect(at('energy')).toBeLessThan(at('wait'))
      expect(at('wait')).toBeLessThan(at('check'))
    }
  })
})
