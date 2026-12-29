import type { DecisionOption } from '@/features/procedure-course/course'

import type { Contact } from '../engine/currents'
import type { Said } from './verdicts'

export type PadType = 'split' | 'single'

/** What the generator makes of the pad, and whether it lets current out. */
export function padState(type: PadType, contact: Contact): Said & { allowed: boolean } {
  if (contact === '1.0')
    return {
      text: 'Even contact. The same current that cuts in the bronchus only warms the skin here.',
      tone: 'good',
      allowed: true,
    }
  if (type === 'split')
    return {
      text: 'Red: the two halves of the pad no longer match. The generator blocks monopolar output until you fix the pad.',
      tone: 'plain',
      allowed: false,
    }
  return {
    text: 'Still green. With a single-plate pad the generator checks the connection only, so nothing warns you while the skin burns.',
    tone: 'bad',
    allowed: true,
  }
}

export const circuitCheck: { prompt: string; options: DecisionOption[]; answer: number } = {
  prompt:
    'The patient was turned during the case. The pad light goes red and the pedal does nothing. What do you do?',
  options: [
    {
      text: 'Raise the effect until current flows again',
      why: 'The generator is blocking output because contact is poor. More drive through a loose pad is how skin burns.',
    },
    {
      text: 'Change to a coagulation mode with a higher voltage',
      why: 'Every monopolar mode returns through the same pad. A higher voltage only adds stray current.',
    },
    {
      text: 'Exchange the split pad for a single-plate pad, which stays green',
      why: 'It stays green because it cannot sense contact. You would have silenced the warning and kept the fault.',
    },
    {
      text: 'Lift the drape and check pad, cable and plug',
      why: 'Look for a lifted edge, a crease, fluid, a pulled cable or a pad whose long edge does not face the chest. Replace a pad that has come off; do not press it back on.',
    },
  ],
  answer: 3,
}
