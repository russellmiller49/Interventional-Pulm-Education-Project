import type { ChallengeMeta } from '../../catalog'

const meta = {
  title: 'Set the PEEP',
  question:
    'Everyone wants more PEEP. Can you measure what it does for this patient, then leave the ventilator on settings you would defend?',
  minutes: '4–6 min',
  screen: 'tablet',
  skills: [
    'Step PEEP on the console',
    'Hold for a plateau and a total PEEP',
    'Weigh driving pressure, oxygen and blood pressure',
  ],
  lesson: '/mechanical-ventilation/learn?activity=oxygenation-response',
  variantLessons: {
    'case-3': '/mechanical-ventilation/learn?activity=expiration-and-air-trapping',
  },
  variants: ['case-1', 'case-2', 'case-3'],
} as const satisfies ChallengeMeta

export default meta
