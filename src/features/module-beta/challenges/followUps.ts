import type { Challenge } from './catalog'

/*
 * Where each quick challenge leads: the modules to go on to, with the reason, and the challenge to
 * try next. The lesson the challenge comes from is always offered as well (`challengeLesson`), so
 * it is not repeated here. Module ids are the site catalog's; `followUps.test.ts` checks them.
 */
export interface ChallengeFollowUp {
  readonly modules: readonly { readonly id: string; readonly why: string }[]
  readonly next: Challenge['slug']
}

export const challengeFollowUps: Readonly<Record<Challenge['slug'], ChallengeFollowUp>> = {
  'float-and-wedge': {
    modules: [
      {
        id: 'mechanical-circulatory-support',
        why: 'The same filling pressures, read on a patient whose circulation is supported by a device.',
      },
    ],
    next: 'low-flow-alarm',
  },
  'stage-the-mediastinum': {
    modules: [
      { id: 'ebus-stations', why: 'Each nodal station on the map, on CT and on ultrasound.' },
      { id: 'tnm-9-staging', why: 'Take the N category on to a stage, with more cases.' },
    ],
    next: 'left-paratracheal',
  },
  'peak-pressure-alarm': {
    modules: [
      {
        id: 'tracheostomy',
        why: 'The blocked or displaced tracheostomy tube, and the order to work through it.',
      },
      {
        id: 'cardiohelp-ecmo',
        why: 'Gas exchange on VV ECMO, for the patient the ventilator cannot support alone.',
      },
    ],
    next: 'breath-out-of-step',
  },
  'drive-without-labels': {
    modules: [
      {
        id: 'synchronized-anatomy',
        why: 'The scope view, the 3D airway and the CT move together, branch by branch.',
      },
      { id: 'anatomy-viewer', why: 'The segmental tree in 3D, to fix the names in space.' },
    ],
    next: 'where-am-i',
  },
  'read-the-circuit': {
    modules: [
      {
        id: 'mechanical-circulatory-support',
        why: 'Preload and afterload again, now on devices that support the left ventricle.',
      },
      { id: 'icu-hemodynamics', why: 'The right-heart pressures behind a falling drainage flow.' },
    ],
    next: 'two-arterial-lines',
  },
  'nodule-from-the-tip': {
    modules: [
      { id: 'fluoroview', why: 'Free practice with the C-arm, tomosynthesis and cone-beam CT.' },
      { id: 'branch-tracing', why: 'Plan the route on CT before the catheter goes in.' },
    ],
    next: 'tool-in-lesion',
  },
  'breath-out-of-step': {
    modules: [
      {
        id: 'icu-hemodynamics',
        why: 'What the breath does to the right-heart tracings, and when to read them.',
      },
    ],
    next: 'set-the-peep',
  },
  'left-paratracheal': {
    modules: [
      { id: 'ebus-simulator', why: 'Free practice finding the stations with the scope.' },
      { id: 'ebus-knobology', why: 'Depth, gain and Doppler, to get a readable image first.' },
    ],
    next: 'landmarks-from-the-esophagus',
  },
  'time-the-balloon': {
    modules: [
      {
        id: 'icu-hemodynamics',
        why: 'The arterial and right-heart waveforms you time the balloon against.',
      },
    ],
    next: 'low-flow-alarm',
  },
  'crrt-pressure-alarm': {
    modules: [
      {
        id: 'cardiohelp-ecmo',
        why: 'The same way of placing a resistance from the pressures, on an ECMO circuit.',
      },
    ],
    next: 'write-the-prescription',
  },
  'write-the-prescription': {
    modules: [
      {
        id: 'icu-hemodynamics',
        why: 'Filling pressures and output, for deciding how much fluid can come off.',
      },
    ],
    next: 'crrt-pressure-alarm',
  },
  'trace-the-route': {
    modules: [
      { id: 'peripheral-imaging', why: 'Confirm the tool is in the lesion once you arrive.' },
      { id: 'bronch-navigation-trainer', why: 'More routes to drive against the CT planes.' },
    ],
    next: 'nodule-from-the-tip',
  },
  'landmarks-from-the-esophagus': {
    modules: [
      { id: 'eus-b-simulator', why: 'Free practice of the EUS-B views on one CT case.' },
      { id: 'ebus-guided', why: 'The airway half of the same staging examination.' },
    ],
    next: 'stage-the-mediastinum',
  },
  'match-the-ct': {
    modules: [
      { id: 'branch-tracing', why: 'From one segment to a planned route to a lesion.' },
      { id: 'bronchoscopy-foundations', why: 'The complete airway survey, segment by segment.' },
    ],
    next: 'trace-the-route',
  },
  'where-am-i': {
    modules: [
      {
        id: 'synchronized-anatomy',
        why: 'See the scope tip on the airway tree and the CT as you drive.',
      },
    ],
    next: 'drive-without-labels',
  },
  'two-arterial-lines': {
    modules: [
      {
        id: 'mechanical-ventilation',
        why: 'The lungs still set the oxygen content of blood the heart ejects. Work on the ventilator settings.',
      },
      { id: 'icu-hemodynamics', why: 'Recognize recovering native output on the tracings.' },
    ],
    next: 'read-the-circuit',
  },
  'low-flow-alarm': {
    modules: [
      {
        id: 'icu-hemodynamics',
        why: 'The filling pressures that separate low preload from right-heart failure.',
      },
      { id: 'cardiohelp-ecmo', why: 'When support for one ventricle is not enough: VA ECMO.' },
    ],
    next: 'float-and-wedge',
  },
  'set-the-peep': {
    modules: [
      {
        id: 'icu-hemodynamics',
        why: 'What PEEP does to filling pressures and cardiac output.',
      },
      { id: 'cardiohelp-ecmo', why: 'The next step when protective settings do not hold.' },
    ],
    next: 'peak-pressure-alarm',
  },
  'tool-in-lesion': {
    modules: [
      { id: 'fluoroview', why: 'Free practice with the C-arm, tomosynthesis and cone-beam CT.' },
      { id: 'peripheral-ablation', why: 'What confirmed position makes possible: ablation.' },
    ],
    next: 'nodule-from-the-tip',
  },
}

/** Whether to send the learner over the ground again first, or straight on. */
export type FollowUpEmphasis = 'review' | 'advance'

export function followUpEmphasis(rows: readonly { readonly met: boolean }[]): FollowUpEmphasis {
  return rows.length > 0 && rows.every((row) => row.met) ? 'advance' : 'review'
}
