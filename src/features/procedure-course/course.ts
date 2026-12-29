/**
 * One course definition drives the module page, tabs, lesson frame, practice, assessment and
 * sources of a procedure module, so that modules built on it look and work alike.
 */
export interface CourseLesson<L extends string = string> {
  id: L
  part: string
  title: string
  /** One line on the module page: what the learner does. */
  summary: string
}

export interface CoursePart {
  id: string
  title: string
  summary: string
}

export interface CourseTab {
  href: string
  label: string
}

export interface Course<L extends string = string> {
  /** Key for progress on this device and in the shared module record. */
  id: string
  /** Route without locale, for example `/rigid-bronchoscopy`. */
  base: string
  name: string
  /** Opening paragraph on the module page. */
  intro: string
  cover: { src: string; alt: string }
  parts: readonly CoursePart[]
  lessons: readonly CourseLesson<L>[]
  /** Where the last lesson leads. */
  after: { href: string; label: string }
  /** Cards under the lessons. */
  next: readonly {
    href: string
    icon: 'practice' | 'assessment' | 'lab'
    title: string
    text: string
  }[]
  tabs: readonly CourseTab[]
  /** The module's one boundary statement: on the module page and the result of the assessment. */
  boundary: string
}

export const defineCourse = <const L extends string>(course: Course<L>): Course<L> => course

export const lessonHref = (course: Course, id: string) => `${course.base}/learn/${id}`
export const lessonIndex = (course: Course, id: string) =>
  course.lessons.findIndex((lesson) => lesson.id === id)
export const findLesson = (course: Course, id: string) =>
  course.lessons.find((lesson) => lesson.id === id)

export interface DecisionOption {
  text: string
  /** Why this choice holds or fails, shown after the learner commits. */
  why: string
}

export interface CaseStage {
  /** What happens now. */
  scene: string
  prompt: string
  options: DecisionOption[]
  answer: number
}

export interface PracticeCase<L extends string = string> {
  id: string
  tab: string
  title: string
  facts: { label: string; value: string; alarm?: boolean }[]
  stages: CaseStage[]
  outcome: string
  lesson: L
  referenceIds: string[]
}

export interface AssessmentQuestion<L extends string = string> {
  id: string
  lesson: L
  prompt: string
  options: DecisionOption[]
  answer: number
  referenceIds: string[]
}

export interface CourseReference {
  id: string
  /** Short form for the numbers table. */
  short: string
  topic: string
  title: string
  citation: string
  url: string
  /** What this module takes from it. */
  use: string
}

export interface CourseSources {
  topics: Record<string, string>
  references: readonly CourseReference[]
}
