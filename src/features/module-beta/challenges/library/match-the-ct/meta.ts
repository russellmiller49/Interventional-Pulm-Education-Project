import type { ChallengeMeta } from '../../catalog'

const meta = {
  title: 'Match the CT',
  question:
    'A crosshair marks one segmental bronchus on the CT. The airway names are off. Can you find where the scope is, then bring it to the crosshair?',
  minutes: '4–6 min',
  screen: 'desktop',
  skills: [
    'Find the scope tip on the CT from what the scope sees',
    'Choose each opening from the way the branch runs on CT',
    'Name the segment from its position, with no labels',
  ],
  lesson: '/learn/anatomy/airway',
  // Neutral ids: the case rides in the address bar, so it must not name the segment.
  variants: ['case-1', 'case-2', 'case-3'],
} as const satisfies ChallengeMeta

export default meta
