import type { StepSequence } from '@/features/skill-lab/engine/types'

export const procedureSequence: StepSequence = {
  id: 'medical-thoracoscopy',
  title: 'Medical thoracoscopy for a recurrent malignant effusion',
  prompt:
    'Consent, team briefing and monitoring are done. The patient lies on the good side and is not yet sedated. Put the steps in order.',
  steps: [
    {
      id: 'scan',
      label: 'Scan and mark the site',
      detail: 'In this position, because fluid, lung and diaphragm have moved with the patient.',
    },
    {
      id: 'numb',
      label: 'Numb skin, muscle, rib and pleura until fluid comes back in the syringe',
      detail: 'Fluid in the syringe confirms the space before you cut.',
    },
    {
      id: 'cut',
      label: 'Incise and open the track with blunt forceps, over the top of the lower rib',
      detail: 'An open track is what lets the trocar in without force.',
    },
    {
      id: 'trocar',
      label: 'Turn the trocar in and take out its core',
      detail: 'Air enters and the lung starts to fall.',
    },
    {
      id: 'drain',
      label: 'Suction the fluid to dryness',
      detail:
        'The low posterior pleura is under the fluid, and it is the part you most need to see.',
    },
    {
      id: 'survey',
      label: 'Survey all seven regions',
      detail: 'Before the first biopsy: blood runs down and hides what lies below.',
    },
    {
      id: 'biopsy',
      label: 'Take 5 to 10 biopsies, over ribs',
      detail: 'Watch each site until it is dry.',
    },
    {
      id: 'expand',
      label: 'Check that the lung comes up',
      detail: 'It decides between talc and a catheter.',
    },
    {
      id: 'talc',
      label: 'Spray talc over every surface',
      detail: 'After the biopsies, because talc hides the pleura and spoils the samples.',
    },
    {
      id: 'tube',
      label: 'Take out the port and put in the chest tube',
      detail: 'Look at the port site as it comes out: a cut artery may show itself only then.',
    },
  ],
  rationale:
    'Each step makes the next one safe: see the space, make the space, empty it, look, sample, and only then treat.',
}
