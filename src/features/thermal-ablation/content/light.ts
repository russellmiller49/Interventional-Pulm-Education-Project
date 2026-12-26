import type { DecisionOption } from '@/features/procedure-course/course'

import type { LaserId } from '../engine/lasers'

/** What the picture shows, laser by laser. */
export const lightNotes: Record<LaserId, string> = {
  ktp: 'Green light. Water lets it pass, but blood takes it up at once, so it stops at the first vessels.',
  d980: 'Little is absorbed on the way, so the light scatters and spreads several millimeters.',
  ndyag:
    'The deepest of all. Water and blood both absorb little here, and a third of the light comes back out.',
  ndyap:
    'Water takes up about 20 times more than at 1,064 nm. The light still reaches a few millimeters, blood or no blood.',
  d1470:
    'Water stops the light within a fraction of a millimeter. Anything deeper is coagulated by heat that spreads, not by light.',
  thulium:
    'Near the peak of water. Nearly all of the light ends in the first fifth of a millimeter.',
  hoyag: 'Strong absorption by water, delivered in pulses: a shallow, precise effect.',
  co2: 'Water stops this light within about a hundredth of a millimeter. It vaporizes the surface and barely warms what lies below.',
}

export const lightCheck: { prompt: string; options: DecisionOption[]; answer: number } = {
  prompt:
    'You clear a thin rim of granulation tissue, 1 mm thick, that lies on the tracheal wall. Which light puts the cartilage at least risk?',
  options: [
    {
      text: 'Thulium, 1,940 nm',
      why: 'Water absorbs nearly all of it within a fifth of a millimeter, so the energy stays in the tissue you want to remove. Heat still spreads if you hold still.',
    },
    {
      text: 'Nd:YAG, 1,064 nm',
      why: 'Pale tissue lets this light pass. Several millimeters below a 1 mm rim lie cartilage and whatever is behind it.',
    },
    {
      text: 'Diode, 980 nm',
      why: 'It reaches 2 to 4 mm. That is more than the rim and the mucosa together.',
    },
    {
      text: 'Nd:YAG at low power, held for longer',
      why: 'Lower power does not change how deep the light goes, and a long exposure lets the heat spread farther still.',
    },
  ],
  answer: 0,
}
