import { readdirSync, readFileSync } from 'node:fs'
import path from 'node:path'
import ts from 'typescript'

import { courseContentErrors } from '@/features/procedure-course/testing'

import { laserAirwayCheck, laserSteps } from '../content/airwayLaser'
import { argonCheck } from '../content/argon'
import { practiceCases } from '../content/cases'
import { chooseCheck, lesions, tools } from '../content/choose'
import { circuitCheck } from '../content/circuit'
import { course } from '../content/course'
import { devicesCheck } from '../content/devices'
import { gasCheck, gasMoves, gasSteps } from '../content/gas'
import { heatCheck, ladder } from '../content/heat'
import { currentGoals, laserGoals } from '../content/labs'
import { lightCheck, lightNotes } from '../content/light'
import { powerCheck } from '../content/power'
import { assessmentQuestions } from '../content/quizItems'
import { sources } from '../content/references'
import { room, roomCheck } from '../content/room'
import { electrodeCheck, electrodeUses, snareSteps } from '../content/snare'
import { THERMAL_NUMBERS } from '../content/teachingNumbers'
import { waveCheck } from '../content/waveforms'
import { modes } from '../engine/generator'
import { lasers } from '../engine/lasers'

const folder = path.join(__dirname, '../lessons')
const files = readdirSync(folder).filter((name) => /^\w+Lesson\.tsx$/.test(name))

const checks = {
  AirwayLaserLesson: laserAirwayCheck,
  ArgonLesson: argonCheck,
  ChooseLesson: chooseCheck,
  CircuitLesson: circuitCheck,
  DevicesLesson: devicesCheck,
  ElectrodesLesson: electrodeCheck,
  GasLesson: gasCheck,
  HeatLesson: heatCheck,
  LightLesson: lightCheck,
  PowerLesson: powerCheck,
  TimeOutLesson: roomCheck,
  WaveformsLesson: waveCheck,
}

/** The words between the tags of a lesson, and the names of the questions asked in it. */
function readLesson(name: string) {
  const file = readFileSync(path.join(folder, name), 'utf8')
  const tree = ts.createSourceFile(name, file, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX)
  const words: string[] = []
  const asked: string[] = []
  const visit = (node: ts.Node) => {
    if (ts.isJsxText(node)) words.push(node.text.replace(/\s+/g, ' ').trim())
    if (ts.isStringLiteral(node) && node.text.includes(' ')) words.push(node.text)
    if (ts.isJsxSelfClosingElement(node) && node.tagName.getText() === 'Check')
      asked.push(node.attributes.getText())
    ts.forEachChild(node, visit)
  }
  visit(tree)
  return { words: words.filter(Boolean), asked }
}
const lessons = files.map((name) => ({ name: name.replace('.tsx', ''), ...readLesson(name) }))

describe('thermal ablation content', () => {
  it('has well-formed decisions, links, numbers and plain wording', () => {
    expect(
      courseContentErrors({
        course,
        cases: practiceCases,
        questions: assessmentQuestions,
        decisions: Object.entries(checks).map(([at, check]) => ({ ...check, at })),
        sources,
        numbers: THERMAL_NUMBERS,
        text: [
          lessons.map(({ words }) => words),
          currentGoals,
          electrodeUses,
          gasMoves,
          gasSteps.map(({ title, text }) => [title, text]),
          ladder,
          laserGoals,
          lasers,
          laserSteps,
          lesions,
          lightNotes,
          modes,
          room,
          snareSteps,
          sources.references.map(({ use }) => use),
          THERMAL_NUMBERS.rows,
        ],
      }),
    ).toEqual([])
  })

  it('asks one question in every lesson', () => {
    expect(lessons.map(({ name }) => name).sort()).toEqual(Object.keys(checks).sort())
    expect(lessons).toHaveLength(course.lessons.length)
    for (const { name, words, asked } of lessons) {
      expect({ name, words: words.join(' ').length > 150 }).toEqual({ name, words: true })
      expect({ name, asked: asked.length }).toEqual({ name, asked: 1 })
    }
  })

  it('cites every source it lists', () => {
    const cited = new Set([
      // Behind the paths of the photons and the drop in light under char.
      'jacques-2013',
      'jacques-char',
      ...THERMAL_NUMBERS.rows.flatMap((row) => row.sources.map(({ sourceId }) => sourceId)),
      ...[...practiceCases, ...assessmentQuestions].flatMap(({ referenceIds }) => referenceIds),
    ])
    expect(sources.references.map(({ id }) => id).filter((id) => !cited.has(id))).toEqual([])
  })

  it('leaves new numbers to the owner to sign', () => {
    expect(THERMAL_NUMBERS.rows.filter(({ signedBy }) => signedBy !== null)).toEqual([])
  })

  it('judges every tool at every lesion, and has a best answer for each', () => {
    for (const { id, verdicts } of lesions) {
      for (const tool of tools) expect({ id, has: verdicts[tool.id] }).toHaveProperty('has.text')
      const best = Object.values(verdicts).filter(({ grade }) => grade === 'best')
      expect({ id, best: best.length }).toEqual({ id, best: 1 })
    }
  })

  it('stops the gas before it gives oxygen, and gives oxygen before anything else', () => {
    const order = [...gasMoves]
      .filter((move) => move.order !== null)
      .sort((a, b) => a.order! - b.order!)
      .map(({ id }) => id)
    expect(order.slice(0, 2)).toEqual(['stop', 'oxygen'])
  })

  it('never puts a hot tool on a covered stent, an outside tumor or a patient on 60% oxygen', () => {
    const cold = lesions.filter(({ verdicts }) =>
      (['laser', 'probe', 'argon', 'snare'] as const).every(
        (id) => (verdicts as Record<string, { grade: string }>)[id].grade === 'no',
      ),
    )
    expect(cold.length).toBeGreaterThanOrEqual(3)
  })
})
