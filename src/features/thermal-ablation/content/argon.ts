import type { DecisionOption } from '@/features/procedure-course/course'

export const argonCheck: { prompt: string; options: DecisionOption[]; answer: number } = {
  prompt:
    'Tumor oozes across the left main bronchus, and blood keeps covering your view. Argon runs at 0.8 L/min and 30 W. What lowers the risk of gas embolism most?',
  options: [
    {
      text: 'Lowering the flow to 0.5 L/min',
      why: 'Less gas is better, and it is worth doing. But in animal airways gas entered the wall at every flow once the probe touched.',
    },
    {
      text: 'Raising the power, so that the plasma lights sooner',
      why: 'The beam lights in moist tissue already. More power gives you depth, not safety from gas.',
    },
    {
      text: 'Clearing the blood first, so that you always see a gap at the tip',
      why: 'Contact is what drives argon into the wall, and blood hides contact. Suction, iced saline or pressure come before the pedal.',
    },
    {
      text: 'Longer bursts, to finish with fewer activations',
      why: 'Each burst delivers gas for its whole length. Keep them to 1 to 3 seconds and look in between.',
    },
  ],
  answer: 2,
}
