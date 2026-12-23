import type { ChallengeMeta } from '../../catalog'

const meta = {
  title: 'Two arterial lines',
  question:
    'The oximeter is falling on VA ECMO. Can you sample the right places, find which blood is the problem and prove the fix?',
  minutes: '4–6 min',
  screen: 'tablet',
  skills: [
    'Choose where to sample on femoral VA ECMO',
    'Read the right radial against the femoral line and the oxygenator',
    'Match the change to the lungs, the gas supply or the sweep',
  ],
  lesson: '/cardiohelp-ecmo/learn?lesson=va-differential-hypoxemia&track=va',
  variantLessons: {
    'case-2': '/cardiohelp-ecmo/learn?lesson=va-gas-source-interruption&track=va',
    'case-3': '/cardiohelp-ecmo/learn?lesson=va-acute-hypercapnia&track=va',
  },
  variants: ['case-1', 'case-2', 'case-3'],
} as const satisfies ChallengeMeta

export default meta
