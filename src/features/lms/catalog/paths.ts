import type { LearningPath } from './types'

/*
 * Learning paths: a recommended order through modules that belong together. A path gates nothing;
 * a learner can open any module at any time. The order is the editor's proposal and is the
 * owner's to change — each step says why it sits where it does.
 */
export const learningPaths: readonly LearningPath[] = [
  {
    id: 'first-bronchoscopies',
    title: 'Your first bronchoscopies',
    summary:
      'From the plan and the scope to a complete airway survey, with the segmental anatomy to name what you see.',
    audience: 'Fellows starting supervised flexible bronchoscopy.',
    focus: ['bronchoscopy-basics', 'airway-anatomy'],
    steps: [
      {
        moduleId: 'bronchoscopy-foundations',
        why: 'The whole procedure once, in order, before any one part in depth.',
      },
      {
        moduleId: 'anatomy-viewer',
        why: 'The airway tree in 3D, to place the segments the course names.',
      },
      {
        moduleId: 'synchronized-anatomy',
        why: 'The same anatomy from the scope tip, tied to the CT at every branch.',
      },
    ],
  },
  {
    id: 'ebus-staging',
    title: 'EBUS and mediastinal staging',
    summary:
      'The image controls, the stations, sampling and what the result means, then TNM-9, and the same scope in the esophagus.',
    audience: 'Pulmonary and interventional pulmonology fellows learning EBUS-TBNA.',
    focus: ['ebus-staging'],
    steps: [
      { moduleId: 'ebus-knobology', why: 'Get a readable image before reading it.' },
      { moduleId: 'ebus-stations', why: 'The station map the rest of the path relies on.' },
      {
        moduleId: 'ebus-guided',
        why: 'The systematic examination: image, station, sample, result.',
      },
      { moduleId: 'ebus-simulator', why: 'Free practice finding the stations with the scope.' },
      { moduleId: 'tnm-9-staging', why: 'Turn what was sampled into a stage.' },
      {
        moduleId: 'eus-b-guided',
        why: 'For operators comfortable with linear EBUS: the esophageal survey.',
      },
      { moduleId: 'eus-b-simulator', why: 'Free practice of the EUS-B views.' },
    ],
  },
  {
    id: 'peripheral-lesion',
    title: 'Reaching the peripheral lesion',
    summary:
      'Plan the route on the CT, drive it, then confirm the tool is in the lesion with the imaging in the room.',
    audience: 'Fellows and bronchoscopists building a peripheral and robotic practice.',
    focus: ['peripheral-navigation'],
    steps: [
      {
        moduleId: 'branch-tracing',
        why: 'Route planning from the lesion back to its segment, before any platform.',
      },
      {
        moduleId: 'bronch-navigation-trainer',
        why: 'Driving branch choices against the CT planes.',
      },
      {
        moduleId: 'peripheral-imaging',
        why: 'Fluoroscopy, tomosynthesis and cone-beam CT, in the order they are used.',
      },
      { moduleId: 'fluoroview', why: 'Free practice with the C-arm and the imaging modes.' },
      {
        moduleId: 'peripheral-ablation',
        why: 'What comes after diagnosis: the peripheral ablation modalities.',
      },
    ],
  },
  {
    id: 'central-airway',
    title: 'Central airway disease',
    summary:
      'Rigid bronchoscopy, opening a blocked airway, the thermal tools, stents and how they fail, and the tracheostomy patient.',
    audience: 'Interventional pulmonology fellows and bronchoscopists treating airway obstruction.',
    focus: ['therapeutic-airway'],
    steps: [
      { moduleId: 'rigid-bronchoscopy', why: 'The platform the other tools are used through.' },
      {
        moduleId: 'therapeutic-bronchoscopy',
        why: 'Reading an obstruction and choosing the tool to open it.',
      },
      { moduleId: 'thermal-ablation', why: 'How laser, electrocautery and APC act on tissue.' },
      {
        moduleId: 'airway-stent-mechanics',
        why: 'Stent choice, fit and the failure modes to anticipate.',
      },
      {
        moduleId: 'tracheostomy',
        why: 'Placing the tube, the fresh stoma, rescue and decannulation.',
      },
    ],
  },
  {
    id: 'icu-devices',
    title: 'ICU devices and support',
    summary:
      'The ventilator first, then the catheter that measures the circulation, then the devices that support it and the kidney.',
    audience: 'Fellows and clinicians in the adult ICU.',
    focus: ['critical-care-support'],
    steps: [
      {
        moduleId: 'mechanical-ventilation',
        why: 'The device every ICU patient in this path is on.',
      },
      {
        moduleId: 'icu-hemodynamics',
        why: 'Right-heart pressures and output, which the support modules assume.',
      },
      {
        moduleId: 'mechanical-circulatory-support',
        why: 'IABP, Impella and LVAD on the circulation just learned.',
      },
      { moduleId: 'cardiohelp-ecmo', why: 'VV and VA ECMO: the circuit and its problems.' },
      { moduleId: 'baxter-crrt', why: 'CRRT: the circuit, the dose and the alarms.' },
    ],
  },
  {
    id: 'board-review',
    title: 'IP board review',
    summary: 'Chapter review, staging practice and journal club audio.',
    audience: 'Anyone preparing for the interventional pulmonology boards.',
    focus: ['board-review'],
    steps: [
      { moduleId: 'board-prep', why: 'The chapters, by domain.' },
      { moduleId: 'tnm-9-staging', why: 'Staging is tested as cases; practice it as cases.' },
      { moduleId: 'journal-club-podcasts', why: 'The trials behind the chapters, as audio.' },
    ],
  },
]

export function learningPathById(id: string): LearningPath | undefined {
  return learningPaths.find((entry) => entry.id === id)
}

export function pathsContainingModule(moduleId: string): LearningPath[] {
  return learningPaths.filter((path) => path.steps.some((step) => step.moduleId === moduleId))
}
