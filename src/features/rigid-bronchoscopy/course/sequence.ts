import type { StepSequence } from '@/features/skill-lab/engine/types'

export const intubationSequence: StepSequence = {
  id: 'rigid-intubation',
  title: 'From the mouth to the lower trachea',
  prompt:
    'The patient is asleep and pre-oxygenated, and the barrel is in your hand. Put the steps in order.',
  rationale:
    'Line first, then the midline, then the lip in front of the cords. The tube is an airway only once the side holes are below the cords and the chest has been seen to fall.',
  steps: [
    {
      id: 'extend',
      label: 'Extend the neck with the head supported',
      detail: 'A straight barrel needs mouth, pharynx and trachea on one line.',
    },
    {
      id: 'guard',
      label: 'Guard the upper teeth and lay your thumb across them',
      detail: 'The thumb is the fulcrum. Steel never rests on a tooth.',
    },
    {
      id: 'enter',
      label: 'Enter upright in the midline, lip at 12 o’clock',
      detail: 'The lip has to face forward to pick up the epiglottis later.',
    },
    {
      id: 'uvula',
      label: 'Find the uvula',
      detail: 'It proves the midline. A plain red wall means that you have slid to one side.',
    },
    {
      id: 'epiglottis',
      label: 'Lower the handle and follow the tongue to the epiglottis',
      detail: 'A pale edge drops into the top of the picture.',
    },
    {
      id: 'lift',
      label: 'Pass the lip under the epiglottis and lift forward',
      detail: 'The whole barrel goes toward the ceiling. The teeth carry nothing.',
    },
    {
      id: 'turn',
      label: 'Turn the barrel 90° at the cords',
      detail: 'The lip lines up with the slit and lies along the right cord.',
    },
    {
      id: 'pass',
      label: 'Pass the cords with small turning movements',
      detail: 'If it is tight, take a smaller barrel.',
    },
    {
      id: 'connect',
      label: 'Advance until the side holes are below the cords, then connect',
      detail: 'Holes above the cords let the breath into the pharynx.',
    },
    {
      id: 'watch',
      label: 'Watch both sides of the chest rise and fall',
      detail: 'Only now is this an airway.',
    },
  ],
}
