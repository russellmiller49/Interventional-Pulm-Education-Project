export type LessonId =
  | 'purpose'
  | 'inside'
  | 'port'
  | 'driving'
  | 'entry'
  | 'survey'
  | 'appearances'
  | 'biopsy'
  | 'talc'
  | 'trouble'

export type PartId = 'before' | 'inside' | 'treat'

export interface Lesson {
  id: LessonId
  part: PartId
  title: string
  /** One line on the module page: what the learner does. */
  summary: string
}

export const parts: Record<PartId, { title: string; summary: string }> = {
  before: {
    title: 'Before you go in',
    summary: 'Who gains from thoracoscopy, what the chest looks like inside, and where to enter.',
  },
  inside: {
    title: 'Inside the chest',
    summary: 'Make the space, drive the scope, see every region and biopsy safely.',
  },
  treat: {
    title: 'Treat and look after',
    summary: 'Talc, the chest tube, and what to do when something goes wrong.',
  },
}

export const lessons: Lesson[] = [
  {
    id: 'purpose',
    part: 'before',
    title: 'What thoracoscopy is for',
    summary: 'See what the needle cannot, and choose the patients who gain from it.',
  },
  {
    id: 'inside',
    part: 'before',
    title: 'The chest from the inside',
    summary: 'Fly to each landmark of the right pleural space, then find them yourself.',
  },
  {
    id: 'port',
    part: 'before',
    title: 'Position, ultrasound and port',
    summary: 'Scan three patients and choose where the trocar goes.',
  },
  {
    id: 'entry',
    part: 'inside',
    title: 'Through the chest wall',
    summary: 'Numb each layer, stay on top of the rib, let the air in and drain the fluid.',
  },
  {
    id: 'driving',
    part: 'inside',
    title: 'Scopes and how to drive them',
    summary: 'Reach four targets with a 0°, a 30° and a flex-rigid scope.',
  },
  {
    id: 'survey',
    part: 'inside',
    title: 'The complete survey',
    summary: 'Cover all seven regions of the parietal pleura without missing one.',
  },
  {
    id: 'appearances',
    part: 'inside',
    title: 'What the pleura is telling you',
    summary: 'Compare six chests, and learn how far to trust your eye.',
  },
  {
    id: 'biopsy',
    part: 'inside',
    title: 'Biopsy of the parietal pleura',
    summary: 'Take five samples from good sites and see what each bite was over.',
  },
  {
    id: 'talc',
    part: 'treat',
    title: 'Talc and the chest tube',
    summary:
      'Test whether the lung comes up, spray 4 g of talc over every surface, and plan the tube.',
  },
  {
    id: 'trouble',
    part: 'treat',
    title: 'When something goes wrong',
    summary: 'Bleeding, a falling pressure, a falling saturation and a leak that will not stop.',
  },
]

export const MODULE = '/medical-thoracoscopy'
export const BOUNDARY =
  'A teaching simulator for clinicians caring for adults. The chest is a model of a right side and the instruments are generic. Do your first procedures under supervision.'
export const lessonHref = (id: LessonId) => `${MODULE}/learn/${id}`
export const lessonIndex = (id: LessonId) => lessons.findIndex((lesson) => lesson.id === id)
export const isLessonId = (id: string): id is LessonId => lessons.some((lesson) => lesson.id === id)
