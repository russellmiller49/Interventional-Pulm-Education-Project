import type { StepSequence } from '@/features/skill-lab/engine/types'

export const procedureSequence: StepSequence = {
  id: 'bronchoscopic-ablation',
  title: 'Bronchoscopic microwave ablation of a peripheral tumor',
  prompt: 'The patient is asleep and intubated. Put the steps in order.',
  steps: [
    {
      id: 'recruit',
      label: 'Clear secretions, recruit the lung and hold PEEP',
      detail: 'Dependent lung collapses within minutes. Open it before you look.',
    },
    {
      id: 'baseline',
      label: 'Baseline spin in the agreed breath-hold, and correct the target',
      detail: 'The plan is a median of 12 mm off. Work from where the tumor is today.',
    },
    {
      id: 'navigate',
      label: 'Drive the catheter to the airway that points at the center',
      detail: 'The applicator goes straight on from here.',
    },
    {
      id: 'needle',
      label: 'Puncture the airway wall with the needle and prove it in the tumor',
      detail: 'Second spin: tool in lesion on three planes. Biopsy now if tissue is missing.',
    },
    {
      id: 'applicator',
      label: 'Exchange for the antenna and draw the predicted zone from its real tip',
      detail: 'Third spin. The thinnest predicted side should have 5 mm or more.',
    },
    {
      id: 'energy',
      label: 'Deliver the planned dose with the tip in view',
      detail: 'Stop if the view is lost, if blood fills the airway or if the tip moves.',
    },
    {
      id: 'wait',
      label: 'Leave the antenna in place for 10 minutes',
      detail: 'Ground glass is still forming, and you may need the way in.',
    },
    {
      id: 'check',
      label: 'Check spin: lay the first outline over the zone and find the thinnest side',
      detail: 'Look for air at the pleura on the same scan.',
    },
    {
      id: 'withdraw',
      label: 'Withdraw and watch the airway for bleeding',
      detail: 'Several minutes, with a blocker within reach.',
    },
    {
      id: 'record',
      label: 'Record dose, thinnest margin and its side, and tell the radiologist',
      detail: 'The next scan is read against this note.',
    },
  ],
  rationale:
    'Look before you place, place before you treat, and wait before you judge. Each scan answers one question: where is the tumor, is the needle in it, is the tip right, and is the margin there.',
}
