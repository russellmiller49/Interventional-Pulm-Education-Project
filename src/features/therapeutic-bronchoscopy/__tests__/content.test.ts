import { existsSync, readdirSync, readFileSync } from 'node:fs'
import path from 'node:path'

import { courseContentErrors } from '@/features/procedure-course/testing'

import { afterCheck, events, followUp } from '../content/aftercare'
import { balloonCheck, complexScene, webSteps } from '../content/balloon'
import { bleedCheck, bleedSteps } from '../content/bleeding'
import { cases } from '../content/cases'
import { coldCheck, coldUses, cryoSteps } from '../content/cold'
import { delayedCheck, judgeDwell, pdtDays, pdtSteps } from '../content/delayed'
import { fireActions, fireCheck } from '../content/fire'
import { heatCheck, heatTools } from '../content/heat'
import { coringSteps, mechanicalCheck } from '../content/mechanical'
import { obstructionCheck, patterns } from '../content/obstruction'
import { outlook, planCheck, toolMap } from '../content/plan'
import { questions } from '../content/questions'
import { sources } from '../content/sources'
import { metalSteps, siliconeSteps, stentCheck, ySteps } from '../content/stents'
import { THERAPEUTIC_NUMBERS } from '../content/teachingNumbers'
import { course } from '../course'
import { simPatients } from '../sim/patients'

const root = path.join(__dirname, '..')
const read = (folder: string) =>
  readdirSync(path.join(root, folder))
    .filter((name) => /\.tsx?$/.test(name))
    .map((name) => ({ name, text: readFileSync(path.join(root, folder, name), 'utf8') }))
const lessonFiles = read('lessons')
const checks = {
  obstructionCheck,
  planCheck,
  fireCheck,
  mechanicalCheck,
  heatCheck,
  coldCheck,
  balloonCheck,
  stentCheck,
  delayedCheck,
  bleedCheck,
  afterCheck,
}

describe('therapeutic bronchoscopy content', () => {
  it('has sound decisions, sources, numbers and wording', () => {
    expect(
      courseContentErrors({
        course,
        cases,
        questions,
        decisions: [
          ...Object.entries(checks).map(([at, check]) => ({ ...check, at })),
          ...events.flatMap(({ id, story, causes, cause, moves, move }) => [
            { at: `${id} cause`, prompt: story, options: causes, answer: cause },
            { at: `${id} move`, prompt: story, options: moves, answer: move },
          ]),
        ],
        sources,
        numbers: THERAPEUTIC_NUMBERS,
        text: [
          patterns,
          toolMap,
          [true, false].map((open) => outlook({ open, weeks: 1, perfused: true })),
          fireActions,
          coringSteps,
          heatTools,
          cryoSteps,
          coldUses,
          webSteps,
          complexScene,
          metalSteps,
          siliconeSteps,
          ySteps,
          judgeDwell(40),
          pdtSteps,
          pdtDays,
          bleedSteps,
          events,
          followUp,
          simPatients,
          [...lessonFiles, ...read('sim')].map(({ text }) => text),
        ],
      }),
    ).toEqual([])
  })

  it('keeps what the module page promises: eight patients, sixteen questions, a view per lesson', () => {
    expect(cases).toHaveLength(8)
    expect(questions).toHaveLength(16)
    const map = lessonFiles.find(({ name }) => name === 'Lesson.tsx')?.text ?? ''
    for (const { id } of course.lessons) expect(map).toContain(id)
    for (const [, name] of map.matchAll(/import\('\.\/(\w+)'\)/g))
      expect(existsSync(path.join(root, 'lessons', `${name}.tsx`))).toBe(true)
    const { cover } = course
    expect(existsSync(path.join(process.cwd(), 'public', cover.src))).toBe(true)
  })

  it('asks about every lesson, and moves the key around within the cases', () => {
    const asked = new Set(questions.map(({ lesson }) => lesson))
    expect(course.lessons.filter(({ id }) => !asked.has(id))).toEqual([])
    const keys = cases.flatMap(({ stages }) => stages.map(({ answer }) => answer))
    for (const place of [0, 1, 2])
      expect(keys.filter((key) => key === place).length).toBeLessThan(keys.length / 2)
  })

  // The browser tests import these files. One type from a 3D file breaks a clean type check.
  it('reaches no 3D file from the content or the patients', () => {
    const seen = new Set<string>()
    const visit = (file: string) => {
      if (seen.has(file)) return
      seen.add(file)
      const text = readFileSync(file, 'utf8')
      for (const [, from] of text.matchAll(/from '([^']+)'/g)) {
        const base = from.startsWith('@/')
          ? path.join(process.cwd(), 'src', from.slice(2))
          : from.startsWith('.')
            ? path.join(path.dirname(file), from)
            : null
        const found = base && ['.ts', '.tsx'].map((end) => base + end).find(existsSync)
        if (found) visit(found)
        else if (!base)
          expect({ file, from }).not.toEqual({ file, from: expect.stringMatching(/three/) })
      }
    }
    for (const { name } of read('content')) visit(path.join(root, 'content', name))
    for (const file of ['course.ts', 'sim/patients.ts']) visit(path.join(root, file))
    expect([...seen].filter((file) => file.endsWith('.tsx'))).toEqual([])
  })

  it('cites every source somewhere', () => {
    const cited = new Set([
      ...[...cases, ...questions].flatMap(({ referenceIds }) => referenceIds),
      ...THERAPEUTIC_NUMBERS.rows.flatMap((row) => row.sources.map(({ sourceId }) => sourceId)),
    ])
    expect(sources.references.filter(({ id }) => !cited.has(id)).map(({ id }) => id)).toEqual([])
  })
})
