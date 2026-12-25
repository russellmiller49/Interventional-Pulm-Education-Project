import { defineCourse } from '@/features/procedure-course/course'

const base = '/therapeutic-bronchoscopy'

export const course = defineCourse({
  id: 'therapeutic-bronchoscopy',
  base,
  name: 'Therapeutic bronchoscopy',
  intro:
    'A blocked central airway can be opened in minutes, and it can be made worse in seconds. Learn to read the obstruction, choose the tool, use heat and cold safely, place a stent only when it helps, and act first when the airway bleeds or burns. Every technique is shown twice: in a cutaway of the airway and through the bronchoscope.',
  cover: {
    src: `${base}/airway/v1/cover.webp`,
    alt: 'Cutaway of the trachea and main bronchi with a rigid barrel coring a tumor above the carina',
  },
  parts: [
    {
      id: 'before',
      title: 'Before you treat',
      summary: 'What is blocking the airway, whether opening it will help, and how to stay safe.',
    },
    {
      id: 'open',
      title: 'Open the airway',
      summary: 'Mechanical tools, heat, cold and balloons: what each one does to tissue.',
    },
    {
      id: 'keep',
      title: 'Keep it open and safe',
      summary: 'Stents, slower treatments, bleeding, complications and follow-up.',
    },
  ],
  lessons: [
    {
      id: 'obstruction',
      part: 'before',
      title: 'Read the obstruction',
      summary: 'Tell endoluminal, extrinsic and mixed disease apart, and see what narrowing costs.',
    },
    {
      id: 'plan',
      part: 'before',
      title: 'Plan the treatment',
      summary: 'Decide whether there is lung to save, then match the tool to the lesion.',
    },
    {
      id: 'fire',
      part: 'before',
      title: 'Prevent an airway fire',
      summary: 'Lower the oxygen, wait for it to wash out, and rehearse the first seconds.',
    },
    {
      id: 'mechanical',
      part: 'open',
      title: 'Core and clear',
      summary:
        'Core a tracheal tumor with the rigid barrel, control the base, finish with forceps.',
    },
    {
      id: 'heat',
      part: 'open',
      title: 'Use heat',
      summary: 'Compare cautery, argon plasma and laser on the airway wall, layer by layer.',
    },
    {
      id: 'cold',
      part: 'open',
      title: 'Use cold',
      summary: 'Pull tumor out frozen to the probe, freeze and thaw, and vent spray safely.',
    },
    {
      id: 'balloon',
      part: 'open',
      title: 'Dilate a stenosis',
      summary: 'Tell a web from a complex scar, cut in three places, size and inflate the balloon.',
    },
    {
      id: 'stents',
      part: 'keep',
      title: 'Place a stent',
      summary: 'Decide who needs one, size it, deploy it and look after it.',
    },
    {
      id: 'delayed',
      part: 'keep',
      title: 'Treatments that work later',
      summary: 'Brachytherapy and photodynamic therapy: who, when, and what happens next.',
    },
    {
      id: 'bleeding',
      part: 'keep',
      title: 'Stop airway bleeding',
      summary: 'Protect the good lung, isolate the bleeding side and get to definitive control.',
    },
    {
      id: 'aftercare',
      part: 'keep',
      title: 'Complications and follow-up',
      summary: 'Recognize what went wrong on the monitor and act in the right order.',
    },
  ],
  after: { href: `${base}/simulator`, label: 'Debulking simulator' },
  next: [
    {
      href: `${base}/simulator`,
      icon: 'lab',
      title: 'Debulking simulator',
      text: 'Open an airway yourself: choose tools, manage oxygen and bleeding, and stop in time.',
    },
    {
      href: `${base}/practice`,
      icon: 'practice',
      title: 'Cases',
      text: 'Eight patients who change as you decide.',
    },
    {
      href: `${base}/assessment`,
      icon: 'assessment',
      title: 'Assessment',
      text: '16 questions across the module, with explanations.',
    },
  ],
  tabs: [
    { href: base, label: 'Lessons' },
    { href: `${base}/simulator`, label: 'Simulator' },
    { href: `${base}/practice`, label: 'Cases' },
    { href: `${base}/assessment`, label: 'Assessment' },
    { href: `${base}/references`, label: 'Sources' },
  ],
  boundary:
    'This module teaches concepts and decisions. It does not replace supervised training, and patient care follows the clinical team, the device labels and the patient in front of you.',
})

export type LessonId = (typeof course.lessons)[number]['id']
export const isLessonId = (id: string): id is LessonId =>
  course.lessons.some((lesson) => lesson.id === id)
