import { defineCourse } from '@/features/procedure-course/course'

export const course = defineCourse({
  id: 'peripheral-ablation',
  base: '/peripheral-ablation',
  name: 'Peripheral ablation',
  intro:
    'Treat a small peripheral lung tumor through the airway: decide who should have it, read what surrounds the target, choose an energy, prove the margin on a scan, and follow the zone for the next two years.',
  cover: {
    src: '/peripheral-ablation/cover.jpg',
    alt: 'Cut block of lung with a microwave antenna in a tumor and a pale ablation zone that is dented beside an artery',
  },
  parts: [
    {
      id: 'choose',
      title: 'Choose',
      summary:
        'Where ablation fits, who should have it, what the target allows and how each energy kills.',
    },
    {
      id: 'treat',
      title: 'Treat',
      summary: 'Zone size, a still lung, the procedure step by step, and a margin you can prove.',
    },
    {
      id: 'after',
      title: 'After',
      summary:
        'Complications, the scans that follow, immune effects and the state of the evidence.',
    },
  ],
  lessons: [
    {
      id: 'place',
      part: 'choose',
      title: 'Where bronchoscopic ablation fits',
      summary: 'Set it beside surgery, radiation and the percutaneous route, and fix the terms.',
    },
    {
      id: 'candidates',
      part: 'choose',
      title: 'Who to treat',
      summary: 'Sort six referrals at the tumor board.',
    },
    {
      id: 'target',
      part: 'choose',
      title: 'Read the target',
      summary: 'Size, vessels, pleura and airway decide what zone you need and what you may use.',
    },
    {
      id: 'energies',
      part: 'choose',
      title: 'How each energy kills',
      summary: 'Heat, ice and pulsed electric field among living cells.',
    },
    {
      id: 'zone-lab',
      part: 'treat',
      title: 'Zone lab',
      summary: 'Change energy, dose and blood flow, and watch the dead zone grow.',
    },
    {
      id: 'room',
      part: 'treat',
      title: 'Room, anesthesia and a still lung',
      summary: 'Hold the breath, open the lung and bring the plan back onto the tumor.',
    },
    {
      id: 'procedure',
      part: 'treat',
      title: 'The procedure, step by step',
      summary: 'From planning scan to the last look, with the spin that proves each step.',
    },
    {
      id: 'margin',
      part: 'treat',
      title: 'Check the margin and fix it',
      summary: 'Find the thin side on the check scan and choose the next move.',
    },
    {
      id: 'complications',
      part: 'after',
      title: 'Complications: first moves',
      summary: 'Bleeding, air, infection and the cavity that bleeds in the second week.',
    },
    {
      id: 'follow-up',
      part: 'after',
      title: 'Follow-up scans',
      summary: 'Know the normal course of each energy so that regrowth stands out.',
    },
    {
      id: 'immune',
      part: 'after',
      title: 'Immune effects',
      summary: 'What has been measured in tissue, in blood and in patients.',
    },
    {
      id: 'evidence',
      part: 'after',
      title: 'Evidence and readiness',
      summary: 'Read the trials by what they counted, and know what is still missing.',
    },
  ],
  after: { href: '/peripheral-ablation/practice', label: 'Cases' },
  next: [
    {
      href: '/peripheral-ablation/practice',
      icon: 'practice',
      title: 'Eight patients',
      text: 'From the tumor board to the scan a year later.',
    },
    {
      href: '/peripheral-ablation/assessment',
      icon: 'assessment',
      title: 'Assessment',
      text: 'Sixteen questions across all lessons.',
    },
  ],
  tabs: [
    { href: '/peripheral-ablation', label: 'Lessons' },
    { href: '/peripheral-ablation/compare', label: 'Compare energies' },
    { href: '/peripheral-ablation/practice', label: 'Cases' },
    { href: '/peripheral-ablation/assessment', label: 'Assessment' },
    { href: '/peripheral-ablation/references', label: 'Numbers and sources' },
  ],
  boundary:
    'For education. Bronchoscopic ablation of lung tumors is investigational. The zones here are calculated for teaching: they do not replace the maker’s tables, a treatment plan, your tumor board or your own judgment at the bedside.',
})

export type LessonId = (typeof course.lessons)[number]['id']
export const isLessonId = (id: string): id is LessonId =>
  course.lessons.some((lesson) => lesson.id === id)
