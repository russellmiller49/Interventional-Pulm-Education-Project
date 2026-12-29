import type { ChallengeMeta } from '../../catalog'

const meta = {
  title: 'Tool in lesion?',
  question:
    'On the frontal image the needle lies over the nodule. Is the part that takes the tissue really in it? Turn the C-arm, read the planes, and move the needle only if it needs it.',
  minutes: '4–6 min',
  screen: 'desktop',
  skills: [
    'Turn the C-arm to test the overlap',
    'Follow the sampling window on thin planes',
    'Adjust the needle, or leave it, and confirm',
  ],
  lesson: '/peripheral-imaging/learn?section=tool-confirmation',
  // Neutral names: where the needle lies is the answer.
  variants: ['case-1', 'case-2', 'case-3'],
} as const satisfies ChallengeMeta

export default meta
