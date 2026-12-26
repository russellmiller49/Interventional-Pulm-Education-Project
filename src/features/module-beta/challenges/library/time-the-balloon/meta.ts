import type { ChallengeMeta } from '../../catalog'

const meta = {
  title: 'Time the balloon pump',
  question:
    'The arterial trace says the balloon is mistimed. Can you name the error and set inflation and deflation from the trace?',
  minutes: '3–5 min',
  screen: 'tablet',
  skills: [
    'Compare assisted and unassisted beats at 1:2',
    'Name the timing error from the trace',
    'Set inflation and deflation',
  ],
  lesson: '/mechanical-circulatory-support/learn?lesson=iabp-timing-triggering',
  // Neutral ids: the case rides in the address bar, so it must not name the error.
  variants: ['case-1', 'case-2', 'case-3'],
} as const satisfies ChallengeMeta

export default meta
