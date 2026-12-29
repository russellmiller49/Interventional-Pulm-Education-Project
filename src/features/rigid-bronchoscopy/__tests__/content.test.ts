import { existsSync, readdirSync, readFileSync } from 'node:fs'
import path from 'node:path'

import { courseContentErrors } from '@/features/procedure-course/testing'

import { candidates, plans } from '../course/candidates'
import { cases } from '../course/cases'
import { rigidCourse } from '../course/course'
import { beforeOut, bridges, leavers, rates } from '../course/finish'
import { intubationSteps } from '../course/intubation'
import { kitParts } from '../course/kit'
import { ways } from '../course/otherWays'
import { landmarks } from '../course/path'
import { readyItems, roles, schools } from '../course/preparation'
import { questions } from '../course/questions'
import { intubationSequence } from '../course/sequence'
import { sources } from '../course/sources'
import { connections, faults, hints } from '../course/trainer'
import { troubles } from '../course/troubles'
import { findings, modes, ventilationTasks } from '../course/ventilation'
import { coring, dilation, retrieval } from '../course/work'
import { RIGID_NUMBERS } from '../content/teachingNumbers'

const root = path.join(__dirname, '..')
const lessonFiles = readdirSync(path.join(root, 'lessons')).map((name) => ({
  name,
  text: readFileSync(path.join(root, 'lessons', name), 'utf8'),
}))

describe('rigid bronchoscopy content', () => {
  it('has sound decisions, sources, numbers and wording', () => {
    expect(
      courseContentErrors({
        course: rigidCourse,
        cases,
        questions,
        decisions: troubles.map((trouble) => ({ ...trouble, at: trouble.id })),
        sources,
        numbers: RIGID_NUMBERS,
        text: [
          candidates,
          plans,
          beforeOut,
          bridges,
          leavers,
          rates,
          intubationSteps,
          kitParts,
          landmarks,
          ways,
          readyItems,
          roles,
          schools,
          intubationSequence,
          connections,
          faults,
          hints,
          troubles,
          findings,
          modes,
          ventilationTasks,
          coring,
          dilation,
          retrieval,
          lessonFiles.map(({ text }) => text),
        ],
      }),
    ).toEqual([])
  })

  it('has seventeen questions, ten cases and a view for each lesson', () => {
    expect(questions).toHaveLength(17)
    expect(cases).toHaveLength(10)
    const map = lessonFiles.find(({ name }) => name === 'Lesson.tsx')?.text ?? ''
    for (const { id } of rigidCourse.lessons) expect(map).toContain(id)
    for (const [, name] of map.matchAll(/import\('\.\/(\w+)'\)/g))
      expect(existsSync(path.join(root, 'lessons', `${name}.tsx`))).toBe(true)
    expect(map.match(/import\('\.\//g)).toHaveLength(rigidCourse.lessons.length)
  })

  it('asks at least one question about every lesson', () => {
    const asked = new Set(questions.map(({ lesson }) => lesson))
    expect(rigidCourse.lessons.filter(({ id }) => !asked.has(id))).toEqual([])
  })

  it('cites every source somewhere', () => {
    const cited = new Set([
      ...[...cases, ...questions].flatMap(({ referenceIds }) => referenceIds),
      ...RIGID_NUMBERS.rows.flatMap((row) => row.sources.map(({ sourceId }) => sourceId)),
    ])
    expect(sources.references.filter(({ id }) => !cited.has(id)).map(({ id }) => id)).toEqual([])
  })

  it('keeps the first-look patients, one plan each', () => {
    const ids = new Set(plans.map(({ id }) => id))
    for (const { plan } of candidates) expect(ids.has(plan)).toBe(true)
  })
})
