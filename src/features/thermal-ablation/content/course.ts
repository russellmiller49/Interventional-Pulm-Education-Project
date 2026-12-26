import { defineCourse } from '@/features/procedure-course/course'

export const course = defineCourse({
  id: 'thermal-ablation',
  base: '/thermal-ablation',
  name: 'Thermal ablation',
  intro:
    'Laser, electrosurgery and argon plasma in the central airway. Learn what each one does to tissue and why, run them in two labs, and set up a room in which nothing burns except the tumor.',
  cover: {
    src: '/thermal-ablation/cover.jpg',
    alt: 'Block of airway wall cut open under a laser fiber, with a pale coagulated zone and a crater in the tumor above the cartilage',
  },
  parts: [
    {
      id: 'light',
      title: 'Heat and light',
      summary: 'What temperature does to tissue, where light goes, and how to use a laser.',
    },
    {
      id: 'current',
      title: 'Current',
      summary: 'The circuit, the waveforms, the electrodes and the argon beam.',
    },
    {
      id: 'safely',
      title: 'Safely',
      summary: 'Fire, eyes, cardiac devices, gas embolism, and the choice between tools.',
    },
  ],
  lessons: [
    {
      id: 'heat',
      part: 'light',
      title: 'What heat does to tissue',
      summary: 'Warm it, coagulate it, boil it, char it, and see why speed matters.',
    },
    {
      id: 'light',
      part: 'light',
      title: 'Where light goes',
      summary: 'Follow photons of eight wavelengths into tissue.',
    },
    {
      id: 'power',
      part: 'light',
      title: 'Power density',
      summary: 'One laser, one power, and a result that depends on your hand.',
    },
    {
      id: 'airway-laser',
      part: 'light',
      title: 'A laser in the airway',
      summary: 'Treat a tracheal tumor step by step without touching the wall.',
    },
    {
      id: 'circuit',
      part: 'current',
      title: 'The circuit through the patient',
      summary: 'Trace current from the bronchus to the pad, and see what a loose pad does.',
    },
    {
      id: 'waveforms',
      part: 'current',
      title: 'Cut and coagulate',
      summary: 'Read a waveform and predict what it leaves in the tissue.',
    },
    {
      id: 'electrodes',
      part: 'current',
      title: 'Snare, probe, knife and forceps',
      summary: 'Take a tumor off its stalk, and match the electrode to the lesion.',
    },
    {
      id: 'argon',
      part: 'current',
      title: 'Argon plasma',
      summary: 'Paint a bleeding surface without touching it, and keep the gas out of the wall.',
    },
    {
      id: 'time-out',
      part: 'safely',
      title: 'Before the pedal',
      summary: 'Find what is unsafe in the room before anyone fires.',
    },
    {
      id: 'devices',
      part: 'safely',
      title: 'Pacemakers and defibrillators',
      summary: 'Place the pad, plan the magnet, and keep current off the lead.',
    },
    {
      id: 'gas',
      part: 'safely',
      title: 'Gas embolism',
      summary: 'How argon reaches the brain, and the first minute after it does.',
    },
    {
      id: 'choose',
      part: 'safely',
      title: 'Choose the energy',
      summary: 'Eight lesions, five tools, and the reasons to put heat away.',
    },
  ],
  after: { href: '/thermal-ablation/laser-lab', label: 'Laser lab' },
  next: [
    {
      href: '/thermal-ablation/laser-lab',
      icon: 'lab',
      title: 'Laser lab',
      text: 'Eight lasers, any distance, three kinds of tissue and four goals.',
    },
    {
      href: '/thermal-ablation/electrosurgery-lab',
      icon: 'lab',
      title: 'Electrosurgery lab',
      text: 'A generator, its waveform and the tissue under your electrode.',
    },
    {
      href: '/thermal-ablation/practice',
      icon: 'practice',
      title: 'Eight patients',
      text: 'From the first look to the complication you hoped to avoid.',
    },
    {
      href: '/thermal-ablation/assessment',
      icon: 'assessment',
      title: 'Assessment',
      text: 'Sixteen questions across all lessons.',
    },
  ],
  tabs: [
    { href: '/thermal-ablation', label: 'Lessons' },
    { href: '/thermal-ablation/laser-lab', label: 'Laser lab' },
    { href: '/thermal-ablation/electrosurgery-lab', label: 'Electrosurgery lab' },
    { href: '/thermal-ablation/practice', label: 'Cases' },
    { href: '/thermal-ablation/assessment', label: 'Assessment' },
    { href: '/thermal-ablation/references', label: 'Numbers and sources' },
  ],
  boundary:
    'For education. The depths, currents and temperatures here are calculated for teaching. They do not replace the manufacturer’s instructions for your laser or generator, your hospital’s safety rules, supervised training or your own judgment at the bedside.',
})

export type LessonId = (typeof course.lessons)[number]['id']
export const isLessonId = (id: string): id is LessonId =>
  course.lessons.some((lesson) => lesson.id === id)
