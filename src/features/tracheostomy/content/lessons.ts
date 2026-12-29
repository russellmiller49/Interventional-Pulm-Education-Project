export type LessonId =
  | 'neck-anatomy'
  | 'tube'
  | 'airflow'
  | 'why-and-when'
  | 'prepare'
  | 'ultrasound'
  | 'procedure'
  | 'needle'
  | 'trouble'
  | 'first-week'
  | 'emergencies'
  | 'later'

export type PartId = 'basics' | 'procedure' | 'aftercare'

export interface Lesson {
  id: LessonId
  part: PartId
  title: string
  /** One line on the module page: what the learner does. */
  summary: string
}

export const parts: Record<PartId, { title: string; summary: string }> = {
  basics: {
    title: 'The neck and the tube',
    summary: 'What lies between skin and trachea, how the tube works, and who needs one.',
  },
  procedure: {
    title: 'Percutaneous tracheostomy',
    summary: 'Prepare, scan, puncture, dilate and confirm, with the bronchoscope view alongside.',
  },
  aftercare: {
    title: 'After the tube is in',
    summary: 'The fresh stoma, the blocked or displaced tube, bleeding, and getting the tube out.',
  },
}

export const lessons: Lesson[] = [
  {
    id: 'neck-anatomy',
    part: 'basics',
    title: 'Anatomy from skin to trachea',
    summary: 'Dissect a 3D neck layer by layer and find the puncture site.',
  },
  {
    id: 'tube',
    part: 'basics',
    title: 'The tracheostomy tube',
    summary: 'Take the tube apart and see how it sits between two rings.',
  },
  {
    id: 'airflow',
    part: 'basics',
    title: 'Airflow, cuff and speaking valve',
    summary: 'Watch where each breath goes when the cuff, valve or cap changes.',
  },
  {
    id: 'why-and-when',
    part: 'basics',
    title: 'Who, when and which route',
    summary: 'Decide for five ventilated patients: wait, percutaneous, surgical or not yet.',
  },
  {
    id: 'prepare',
    part: 'procedure',
    title: 'Prepare the patient and the room',
    summary: 'Review the chart and decide what must be fixed before the first cut.',
  },
  {
    id: 'ultrasound',
    part: 'procedure',
    title: 'Scan the neck first',
    summary: 'Move the probe, count rings, and find the vessel that changes the plan.',
  },
  {
    id: 'procedure',
    part: 'procedure',
    title: 'The procedure, step by step',
    summary: 'Twelve animated steps in cutaway, with the bronchoscope picture beside each one.',
  },
  {
    id: 'needle',
    part: 'procedure',
    title: 'Place the needle yourself',
    summary: 'Choose level, midline, angle and depth, then see where the needle went.',
  },
  {
    id: 'trouble',
    part: 'procedure',
    title: 'When a step goes wrong',
    summary: 'Six problems as they look on the bronchoscope, and the first move for each.',
  },
  {
    id: 'first-week',
    part: 'aftercare',
    title: 'The first week',
    summary: 'Compare a fresh tract with a mature one when the tube comes out.',
  },
  {
    id: 'emergencies',
    part: 'aftercare',
    title: 'Blocked, displaced or bleeding',
    summary: 'Work the emergency sequence, then hold a bleeding innominate artery.',
  },
  {
    id: 'later',
    part: 'aftercare',
    title: 'Late problems and decannulation',
    summary: 'Link each late complication to its place on the tube, then plan removal.',
  },
]

export const lessonIndex = (id: LessonId) => lessons.findIndex((lesson) => lesson.id === id)
export const isLessonId = (id: string): id is LessonId => lessons.some((lesson) => lesson.id === id)
export const lessonHref = (id: LessonId) => `/tracheostomy/learn/${id}`
