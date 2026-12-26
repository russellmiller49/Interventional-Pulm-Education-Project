import type { ChallengeMeta } from '../../catalog'

const meta = {
  title: 'Read the circuit',
  question:
    'ECMO flow has fallen. Can you place the problem from the circuit pressures and make the right first move?',
  minutes: '3–5 min',
  screen: 'tablet',
  skills: [
    'Read pVen, pInt and pArt as one pattern',
    'Place the problem on the circuit',
    'Make the first move with your hands',
  ],
  lesson: '/cardiohelp-ecmo/learn?lesson=pump-and-pressure-zones&track=vv',
  // case-1 venovenous drainage, case-2 venoarterial return limb, case-3 venovenous membrane.
  variants: ['case-1', 'case-2', 'case-3'],
} as const satisfies ChallengeMeta

export default meta
