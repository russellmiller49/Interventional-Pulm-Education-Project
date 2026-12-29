import type { ChallengeMeta } from '../../catalog'

const meta = {
  title: 'Which pressure moved?',
  question:
    'A CRRT circuit is alarming minutes after the patient was turned. Can you find the resistance from the pressures and clear it?',
  minutes: '3–5 min',
  screen: 'tablet',
  skills: [
    'Read every circuit pressure against its starting value',
    'Mark the resistance on the circuit',
    'Clear it, restart, and prove the pressures came back',
  ],
  lesson: '/baxter-crrt/learn?lesson=crrt-alarms-troubleshooting',
  // case-1 access side, case-2 filter, case-3 return side.
  variants: ['case-1', 'case-2', 'case-3'],
} as const satisfies ChallengeMeta

export default meta
