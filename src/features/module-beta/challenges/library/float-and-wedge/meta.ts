import type { ChallengeMeta } from '../../catalog'

const meta = {
  title: 'Float it, then wedge it',
  question:
    'The monitor will not name the chamber. Can you float a PA catheter, call each chamber from its tracing and store a true end-expiratory wedge?',
  minutes: '4–6 min',
  screen: 'tablet',
  skills: [
    'Advance the catheter',
    'Name each chamber from its tracing',
    'Place the wedge cursor at end expiration',
  ],
  lesson: '/icu-hemodynamics/learn?activity=pawp-capture',
  variants: ['ventilated', 'spontaneous', 'morning-round'],
} as const satisfies ChallengeMeta

export default meta
