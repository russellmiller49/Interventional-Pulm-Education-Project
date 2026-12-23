import type { StepSequence } from '@/features/skill-lab/engine/types'

export const procedureSequence: StepSequence = {
  id: 'percutaneous-tracheostomy',
  title: 'Bronchoscopy-guided percutaneous tracheostomy',
  prompt: 'The patient is positioned, draped and on 100% oxygen. Put the steps in order.',
  steps: [
    {
      id: 'incise',
      label: 'Incise the skin and spread the tissue down to the trachea',
      detail: 'With the front of the trachea under your fingertip, the needle path is short.',
    },
    {
      id: 'withdraw',
      label: 'Pull the endotracheal tube back until its tip is at the cricoid',
      detail: 'The bronchoscope has to see the puncture site and the needle has to miss the tube.',
    },
    {
      id: 'press',
      label: 'Press on the trachea and have the level called from the bronchoscope',
      detail: 'A finger is moved more easily than a needle hole.',
    },
    {
      id: 'needle',
      label: 'Pass the needle at 12 o’clock until air comes back',
      detail: 'Between two rings, pointing slightly toward the feet.',
    },
    {
      id: 'wire',
      label: 'Take out the needle, pass the wire through the sheath, then take out the sheath',
      detail:
        'It has to run toward the carina. From here every instrument follows it, and somebody holds it until the tube is in.',
    },
    {
      id: 'short-dilator',
      label: 'Open the track with the short dilator',
      detail: 'It makes room for the guiding catheter.',
    },
    {
      id: 'dilate',
      label: 'Dilate over the wire and guiding catheter to the skin-level mark',
      detail: 'Wet the coating, follow the curve, and keep the tip in view.',
    },
    {
      id: 'tube',
      label: 'Pass the loaded tracheostomy tube and take out loader, catheter and wire',
      detail: 'The tube goes in over the same guide, down to its flange.',
    },
    {
      id: 'connect',
      label: 'Insert the inner cannula, inflate the cuff and connect the ventilator',
      detail: 'The endotracheal tube is still in the larynx in case you need it.',
    },
    {
      id: 'confirm',
      label: 'See a CO₂ waveform and see the carina through the new tube',
      detail: 'Both, before anyone lets go of the endotracheal tube.',
    },
    {
      id: 'extubate',
      label: 'Take out the endotracheal tube and secure the flange',
      detail: 'It is your rescue airway until the new one is proven.',
    },
  ],
  rationale:
    'Each step makes the next one safe: see the site before you puncture it, prove the needle before the wire, hold the wire until the tube is in, and prove the new airway before you give up the old one.',
}
