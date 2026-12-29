import {
  teachingNumberErrors,
  type TeachingNumberRegister,
} from '@/features/learning-module/numbers/teachingNumbers'

import type {
  AssessmentQuestion,
  Course,
  CourseSources,
  DecisionOption,
  PracticeCase,
} from './course'

interface Decision {
  at: string
  prompt: string
  options: DecisionOption[]
  answer: number
}

export const caseDecisions = (cases: readonly PracticeCase[]): Decision[] =>
  cases.flatMap(({ id, stages }) => stages.map((stage, i) => ({ ...stage, at: `${id} ${i + 1}` })))

/** What is wrong with a course's keyed decisions, links and numbers. Empty when all is well. */
export function courseContentErrors({
  course,
  cases,
  questions,
  decisions = [],
  sources,
  numbers,
  text,
}: {
  course: Course
  cases: readonly PracticeCase[]
  questions: readonly AssessmentQuestion[]
  /** Keyed decisions inside the lessons. */
  decisions?: Decision[]
  sources: CourseSources
  numbers: Pick<TeachingNumberRegister, 'moduleId' | 'rows'>
  /** Everything else a learner reads. */
  text: unknown
}): string[] {
  const errors: string[] = []
  const lessonIds = new Set(course.lessons.map(({ id }) => id))
  const referenceIds = new Set(sources.references.map(({ id }) => id))
  const all = [
    ...questions.map((item) => ({ ...item, at: `question ${item.id}` })),
    ...caseDecisions(cases),
    ...decisions,
  ]
  for (const { at, prompt, options, answer } of all) {
    if (options.length < 3) errors.push(`${at}: fewer than three options`)
    if (!options[answer]) errors.push(`${at}: the key points at no option`)
    if (new Set(options.map((option) => option.text)).size !== options.length)
      errors.push(`${at}: two options are the same`)
    for (const { text: option, why } of options) {
      if (why.length <= 20) errors.push(`${at}: "${option}" has no reason`)
      if (/\b(in)?correct(ly)?\b|\bwrong\b/i.test(`${option} ${why} ${prompt}`))
        errors.push(`${at}: gives the key away in words`)
    }
  }
  const longest = all.filter(({ options, answer }) =>
    options.every((option) => option.text.length <= (options[answer]?.text.length ?? 0)),
  )
  if (longest.length / all.length >= 0.55)
    errors.push(`the key is the longest option in ${longest.length} of ${all.length} decisions`)
  const keys = [0, 1, 2, 3].map((i) => questions.filter(({ answer }) => answer === i).length)
  if (Math.max(...keys) - Math.min(...keys) > 1) errors.push(`assessment keys cluster: ${keys}`)
  for (const { id, lesson, referenceIds: cited } of [...cases, ...questions]) {
    if (!lessonIds.has(lesson)) errors.push(`${id}: no lesson "${lesson}"`)
    if (cited.length === 0) errors.push(`${id}: no source`)
    for (const source of cited) if (!referenceIds.has(source)) errors.push(`${id}: no "${source}"`)
  }
  const parts = new Set(course.parts.map(({ id }) => id))
  for (const { id, part } of course.lessons) if (!parts.has(part)) errors.push(`${id}: no part`)
  if (lessonIds.size !== course.lessons.length) errors.push('two lessons share an id')
  if (referenceIds.size !== sources.references.length) errors.push('two sources share an id')
  for (const { id, url, topic } of sources.references) {
    if (!url.startsWith('https://')) errors.push(`${id}: no https link`)
    if (!sources.topics[topic]) errors.push(`${id}: no topic "${topic}"`)
  }
  errors.push(...teachingNumberErrors(numbers, referenceIds))
  const words = JSON.stringify([course, cases, questions, decisions, text])
  const builder = words.match(
    /\b(simulated|modeled|schematic|authored|placeholder|the textbook|local policy)\b/i,
  )
  if (builder) errors.push(`builder word: ${builder[0]}`)
  const british = words.match(
    /haemo|\boesoph|anaesth|tumour|colour|litre|\bcentre|paralys(ed|ing)|oedema/i,
  )
  if (british) errors.push(`British spelling: ${british[0]}`)
  return errors
}
