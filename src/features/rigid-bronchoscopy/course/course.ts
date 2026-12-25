import { defineCourse } from '@/features/procedure-course/course'

export const rigidCourse = defineCourse({
  id: 'rigid-bronchoscopy',
  base: '/rigid-bronchoscopy',
  name: 'Rigid Bronchoscopy',
  intro:
    'Pass a rigid bronchoscope from the teeth to the trachea, ventilate through it, and work beyond it. Every step is shown twice at once: from outside, in a cutaway of the head and neck, and through the telescope.',
  cover: {
    src: '/rigid-bronchoscopy/cover-v1.webp',
    alt: 'Cutaway of a patient lying face up. A rigid bronchoscope passes over a gloved thumb and lifts the epiglottis; the telescope shows the vocal cords.',
  },
  parts: [
    {
      id: 'before',
      title: 'Before the room',
      summary: 'The instrument, the patient, and the straight line that joins them.',
    },
    {
      id: 'in',
      title: 'Into the airway',
      summary: 'Share the airway, pass the barrel, and ventilate through it.',
    },
    {
      id: 'work',
      title: 'Working through the barrel',
      summary: 'Main bronchi, tumor, stenosis, foreign bodies, trouble, and the way out.',
    },
  ],
  lessons: [
    {
      id: 'instrument',
      part: 'before',
      title: 'The instrument',
      summary: 'Take the set apart and see what each opening is for.',
    },
    {
      id: 'candidates',
      part: 'before',
      title: 'Who needs a rigid barrel',
      summary: 'Six patients: through the mouth, through a stoma, flexible, or not at all.',
    },
    {
      id: 'straight-line',
      part: 'before',
      title: 'One straight line',
      summary: 'Extend the neck, open the mouth, and learn the landmarks in order.',
    },
    {
      id: 'shared-airway',
      part: 'in',
      title: 'Anesthesia and the shared airway',
      summary: 'Decide what must be settled before the first drug goes in.',
    },
    {
      id: 'intubation',
      part: 'in',
      title: 'Intubation, step by step',
      summary: 'Nine steps, from the pillow to the lower trachea.',
    },
    {
      id: 'your-hands',
      part: 'in',
      title: 'Pass the barrel yourself',
      summary: 'Depth, angle, rotation and lift are in your hands.',
    },
    {
      id: 'other-ways',
      part: 'in',
      title: 'Three other ways in',
      summary: 'With a laryngoscope, beside a tracheal tube, and through a stoma.',
    },
    {
      id: 'ventilation',
      part: 'in',
      title: 'Ventilating through the barrel',
      summary: 'Closed circuit, manual jet, high-frequency jet: change one thing and watch.',
    },
    {
      id: 'main-bronchus',
      part: 'work',
      title: 'Into a main bronchus',
      summary: 'Turn the head, not the wrist, and keep the other lung ventilated.',
    },
    {
      id: 'tumor-and-stenosis',
      part: 'work',
      title: 'Core, compress, dilate',
      summary: 'What the barrel itself does to tumor, bleeding and stenosis.',
    },
    {
      id: 'foreign-body',
      part: 'work',
      title: 'Foreign bodies and hemoptysis',
      summary: 'Bring a peanut out whole, and choose the barrel for a bleeding airway.',
    },
    {
      id: 'trouble',
      part: 'work',
      title: 'When a step goes wrong',
      summary: 'Eight problems as you would meet them. Commit to a first move.',
    },
    {
      id: 'finish',
      part: 'work',
      title: 'Coming off the barrel',
      summary: 'The bridge, the next 24 hours, and what to tell the family.',
    },
  ],
  after: { href: '/rigid-bronchoscopy/practice', label: 'Practice cases' },
  next: [
    {
      href: '/rigid-bronchoscopy/practice',
      icon: 'practice',
      title: 'Ten patients',
      text: 'One decision after another, from the first look to the recovery room.',
    },
    {
      href: '/rigid-bronchoscopy/assessment',
      icon: 'assessment',
      title: 'Check yourself',
      text: 'Seventeen questions across the whole module, with the reasoning for every option.',
    },
  ],
  tabs: [
    { href: '/rigid-bronchoscopy', label: 'Overview' },
    { href: '/rigid-bronchoscopy/practice', label: 'Practice' },
    { href: '/rigid-bronchoscopy/assessment', label: 'Assessment' },
    { href: '/rigid-bronchoscopy/references', label: 'Sources' },
  ],
  boundary:
    'This module teaches the principles of rigid bronchoscopy. It does not replace supervised training with the instrument, or the judgment of the team in the room.',
})

export type RigidLessonId = (typeof rigidCourse.lessons)[number]['id']
