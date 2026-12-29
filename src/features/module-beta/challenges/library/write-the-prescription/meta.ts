import type { ChallengeMeta } from '../../catalog'

const meta = {
  title: 'Write the CRRT prescription',
  question:
    'Can you set one CRRT prescription that delivers the dose, protects the filter and lands the day’s fluid balance?',
  minutes: '4–6 min',
  screen: 'tablet',
  skills: [
    'Set blood flow, replacement, dialysate and fluid removal together',
    'Count intake and downtime before you set removal and dose',
    'Keep the filtration fraction under its ceiling',
  ],
  lesson: '/baxter-crrt/learn?lesson=crrt-prescription-dosing',
  // The fluid-balance patient (case-2) belongs to the fluid lesson.
  variantLessons: { 'case-2': '/baxter-crrt/learn?lesson=crrt-fluid-liberation' },
  variants: ['case-1', 'case-2', 'case-3'],
} as const satisfies ChallengeMeta

export default meta
