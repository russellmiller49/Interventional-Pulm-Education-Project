import type { ChallengeMeta } from '../../catalog'

const meta = {
  title: 'Where is the nodule?',
  question:
    'The catheter tip has stopped short of the nodule, in a bronchus fluoroscopy cannot show. Can you turn the C-arm and tell where the nodule lies from the tip?',
  minutes: '3–5 min',
  screen: 'desktop',
  skills: [
    'Turn the C-arm to each oblique',
    'Read the parallax against the tip',
    'Place the nodule from the tip',
  ],
  lesson: '/peripheral-imaging/learn?section=projection',
  // Neutral names: the address must not say which positions, or which answers, a set holds.
  variants: ['set-a', 'set-b', 'set-c'],
} as const satisfies ChallengeMeta

export default meta
