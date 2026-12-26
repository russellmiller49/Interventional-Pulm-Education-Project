import type { ChallengeMeta } from '../../catalog'

const meta = {
  title: 'Low flow on support',
  question:
    'The Impella has a low-flow alarm and the team wants the level turned up. Can you find what is holding the flow down, treat it, and get back to P-6?',
  minutes: '4–6 min',
  screen: 'tablet',
  skills: [
    'Read pump flow with the filling pressures and an echo',
    'Place the limit on the circulation',
    'Treat the cause, then raise the level',
  ],
  lesson: '/mechanical-circulatory-support/learn?lesson=impella-suction-purge-rv',
  // case-2 turns on the pump's position, which has its own section.
  variantLessons: {
    'case-2': '/mechanical-circulatory-support/learn?lesson=impella-unloading-placement',
  },
  // Neutral ids: the case rides in the address bar, so it must not name the cause.
  variants: ['case-1', 'case-2', 'case-3'],
} as const satisfies ChallengeMeta

export default meta
