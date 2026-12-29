import type { CatalogEntry, FocusId, ModuleFormat, ModuleLevel, TrackId } from './types'

/*
 * Every module the rebuilt interface lists. See `types.ts` for the rule on what may be here, and
 * `catalog.test.ts` for the check that holds this file to it.
 *
 * This file is safe to bundle into the browser and holds nothing that drifts as modules are
 * edited: no durations and no lesson counts for the beta-hub modules. Those are read where they
 * are kept — the hub's own estimate (`resolve.ts`, on the server) and each module's own outline
 * (`progress/adapters`, in the browser) — so a module lane never has to edit this file.
 *
 * Where a module states no duration — a simulator, a reference — `planMinutes` is an allowance a
 * study plan can schedule. It is shown as a session length, never as the module's duration.
 */

/** Scheduling allowances for modules that state no duration of their own. */
const SESSION = { simulator: 30, reference: 20, lab: 45, course: 60 } as const

interface ModuleInput {
  id: string
  title: string
  shortTitle?: string
  path: string
  track: TrackId
  format: ModuleFormat
  level: ModuleLevel
  summary: string
  audience?: string
  minutes?: number
  minutesBasis?: string
  planMinutes?: number
  units?: { noun: string; count: number }
  parts?: readonly { label: string; href: string }[]
  focus: readonly FocusId[]
  betaId?: string
  progress?: 'tracked' | 'visit'
  stepPolicy?: boolean
  requirement?: string
  keywords?: readonly string[]
}

function entry(input: ModuleInput): CatalogEntry {
  return {
    id: input.id,
    title: input.title,
    shortTitle: input.shortTitle ?? input.title,
    path: input.path,
    track: input.track,
    format: input.format,
    level: input.level,
    summary: input.summary,
    audience: input.audience,
    minutes: input.minutes,
    minutesBasis: input.minutesBasis,
    planMinutes: input.planMinutes ?? input.minutes,
    units: input.units,
    parts: input.parts ?? [],
    focus: input.focus,
    source: input.betaId ? 'beta' : 'established',
    betaId: input.betaId,
    progress: input.progress ?? 'visit',
    stepPolicy: input.stepPolicy ?? false,
    requirement: input.requirement,
    keywords: input.keywords ?? [],
  }
}

/** The parts every procedure module has after its lessons, with anything it has before them. */
function procedureParts(base: string, ...own: readonly { label: string; href: string }[]) {
  return [
    ...own,
    { label: 'Cases', href: `${base}/practice` },
    { label: 'Assessment', href: `${base}/assessment` },
  ]
}

function learnPracticeCases(base: string, casesLabel: string) {
  return [
    { label: 'Learn', href: `${base}/learn` },
    { label: 'Practice', href: `${base}/practice` },
    { label: casesLabel, href: `${base}/assess` },
  ] as const
}

export const catalogEntries: readonly CatalogEntry[] = [
  // ── Bronchoscopy and airway anatomy ────────────────────────────────────────────────────────
  entry({
    id: 'bronchoscopy-foundations',
    betaId: 'bronchoscopy-foundations',
    title: 'Bronchoscopy Foundations',
    path: '/bronchoscopy-foundations',
    track: 'bronchoscopy',
    format: 'course',
    level: 'foundation',
    summary:
      'One adult flexible bronchoscopy in short sections: plan it, prepare the scope and the patient, drive to the carina, survey both lungs, sample, and respond when something goes wrong.',
    audience:
      'Trainees preparing for supervised flexible bronchoscopy; general clinical knowledge is assumed, scope experience is not.',
    parts: [
      { label: 'Learn', href: '/bronchoscopy-foundations/learn' },
      { label: 'Practice', href: '/bronchoscopy-foundations/practice' },
      { label: 'Integrated cases', href: '/bronchoscopy-foundations/assess' },
      { label: 'Reference', href: '/bronchoscopy-foundations/reference' },
    ],
    focus: ['bronchoscopy-basics'],
    progress: 'tracked',
    stepPolicy: true,
    keywords: ['flexible bronchoscopy', 'sedation', 'lidocaine', 'BAL', 'biopsy', 'airway survey'],
  }),
  entry({
    id: 'anatomy-viewer',
    title: '3D Anatomy Viewer',
    shortTitle: '3D Anatomy',
    path: '/learn/anatomy',
    track: 'bronchoscopy',
    format: 'reference',
    level: 'foundation',
    summary:
      'Airway, mediastinal, pleural and intervention-focused 3D anatomy with CT planes and segment controls.',
    planMinutes: SESSION.reference,
    focus: ['airway-anatomy'],
    keywords: ['3D', 'anatomy', 'CT', 'segments', 'mediastinum'],
  }),
  entry({
    id: 'synchronized-anatomy',
    betaId: 'synchronized-anatomy',
    title: 'Airway Anatomy: Synchronized Bronchoscopy',
    shortTitle: 'Synchronized Bronchoscopy',
    path: '/learn/anatomy/airway',
    track: 'bronchoscopy',
    format: 'simulator',
    level: 'foundation',
    summary:
      'One scope-tip position drives the virtual bronchoscopy, a transparent 3D airway tree and axial, coronal and sagittal CT, so each branch choice ties a segmental name to the CT.',
    audience: 'Fellows learning segmental airway anatomy and its CT correlation.',
    planMinutes: SESSION.simulator,
    focus: ['airway-anatomy', 'bronchoscopy-basics'],
    keywords: ['virtual bronchoscopy', 'segmental anatomy', 'CT correlation', 'Bronch Quest'],
  }),

  // ── EBUS and mediastinal staging ───────────────────────────────────────────────────────────
  entry({
    id: 'ebus-guided',
    betaId: 'ebus-guided',
    title: 'EBUS: Guided Course',
    shortTitle: 'EBUS Guided Course',
    path: '/ebus-guided',
    track: 'ebus-staging',
    format: 'course',
    level: 'core',
    summary:
      'A systematic approach to EBUS-TBNA: get the image, find the station, plan the sample, and read what the result can and cannot tell you.',
    audience: 'Early pulmonary fellows learning EBUS-TBNA.',
    parts: [
      { label: 'Learn', href: '/ebus-guided/learn' },
      { label: 'Practice', href: '/ebus-guided/practice' },
      { label: 'Cases', href: '/ebus-guided/assess' },
    ],
    focus: ['ebus-staging'],
    progress: 'tracked',
    stepPolicy: true,
    requirement: 'The labs need a desktop or tablet.',
    keywords: ['EBUS', 'TBNA', 'stations', 'sampling', 'mediastinum', 'staging'],
  }),
  entry({
    id: 'ebus-knobology',
    title: 'EBUS Knobology',
    path: '/ebus-training/knobology',
    track: 'ebus-staging',
    format: 'simulator',
    level: 'foundation',
    summary:
      'EBUS ultrasound controls, image optimization, Doppler safety checks and troubleshooting, with fix-the-image exercises.',
    planMinutes: SESSION.simulator,
    focus: ['ebus-staging'],
    keywords: ['EBUS', 'knobology', 'ultrasound', 'Doppler', 'gain', 'depth'],
  }),
  entry({
    id: 'ebus-stations',
    title: 'Mediastinal Stations',
    path: '/ebus-training/stations',
    track: 'ebus-staging',
    format: 'reference',
    level: 'foundation',
    summary:
      'The mediastinal lymph node stations with station maps, CT correlation, bronchoscopy views and EBUS images, plus flashcards and a station quiz.',
    planMinutes: SESSION.simulator,
    focus: ['ebus-staging'],
    keywords: ['EBUS', 'stations', 'lymph nodes', 'IASLC', 'mediastinum'],
  }),
  entry({
    id: 'ebus-simulator',
    title: 'EBUS Simulator with Virtual Bronchoscopy',
    shortTitle: 'EBUS Simulator',
    path: '/ebus-training/simulator',
    track: 'ebus-staging',
    format: 'simulator',
    level: 'core',
    summary:
      'Drive the scope through a synchronized external airway, a first-person endoluminal view and station-specific EBUS sector imaging.',
    planMinutes: SESSION.simulator,
    focus: ['ebus-staging'],
    requirement: 'Best on a desktop or tablet.',
    keywords: ['EBUS', 'simulator', 'virtual bronchoscopy', 'stations'],
  }),
  entry({
    id: 'eus-b-guided',
    betaId: 'eus-b-guided',
    title: 'EUS-B: Guided Course',
    shortTitle: 'EUS-B Guided Course',
    path: '/eus-b-guided',
    track: 'ebus-staging',
    format: 'course',
    level: 'advanced',
    summary:
      'One systematic survey with the EBUS scope in the esophagus and stomach, taught landmark by landmark: predict, find the view yourself on a simulated image, mark the landmarks that identify it, then read it labeled.',
    audience:
      'Pulmonologists and interventional pulmonologists who already perform linear EBUS and are learning EUS-B.',
    parts: [{ label: 'Learn', href: '/eus-b-guided/learn' }],
    focus: ['ebus-staging'],
    progress: 'tracked',
    stepPolicy: true,
    requirement: 'The scope tasks need a desktop or tablet.',
    keywords: ['EUS-B', 'esophagus', 'EBUS scope', 'stations 8 and 9', 'left adrenal'],
  }),
  entry({
    id: 'eus-b-simulator',
    betaId: 'eus-b-simulator',
    title: 'EUS-B Simulator',
    path: '/eus-b-simulator',
    track: 'ebus-staging',
    format: 'simulator',
    level: 'advanced',
    summary:
      'The EBUS scope passed down the esophagus on one CT case: find the views, the lymph node stations, the mediastinal vessels and chambers, and the structures below the diaphragm, by exploring freely or on a find-the-target task.',
    audience:
      'Pulmonary and interventional pulmonology fellows and bronchoscopists who already perform airway EBUS-TBNA.',
    planMinutes: SESSION.simulator,
    focus: ['ebus-staging'],
    requirement: 'Best on a desktop.',
    keywords: ['EUS-B', 'simulator', 'esophagus', 'stations'],
  }),
  entry({
    id: 'tnm-9-staging',
    title: 'TNM-9 Staging',
    path: '/tnm-9-staging',
    track: 'ebus-staging',
    format: 'reference',
    level: 'core',
    summary:
      'Lung cancer staging practice with the descriptor reference, stage grouping, the N map and cases.',
    planMinutes: SESSION.reference,
    focus: ['ebus-staging', 'board-review'],
    keywords: ['TNM', 'staging', 'lung cancer', 'N descriptor', 'stage grouping'],
  }),

  // ── Peripheral bronchoscopy and imaging ────────────────────────────────────────────────────
  entry({
    id: 'branch-tracing',
    betaId: 'branch-tracing',
    title: 'Bronchial Branch Tracing',
    path: '/learn/anatomy/branch-tracing',
    track: 'peripheral',
    format: 'course',
    level: 'core',
    summary:
      'Reaching a peripheral lesion by simplified branch tracing: plan the route on the CT from the lesion back to its segment, map each division as nested arcs, then drive the scope with the map beside it.',
    audience: 'PCCM and interventional pulmonology fellows and practicing bronchoscopists.',
    parts: [
      { label: 'Learn', href: '/learn/anatomy/branch-tracing/learn' },
      { label: 'Practice', href: '/learn/anatomy/branch-tracing/practice' },
      { label: 'Closing set', href: '/learn/anatomy/branch-tracing/assess' },
    ],
    focus: ['peripheral-navigation', 'airway-anatomy'],
    progress: 'tracked',
    stepPolicy: true,
    keywords: ['branch tracing', 'peripheral lesion', 'route planning', 'CT', 'navigation'],
  }),
  entry({
    id: 'bronch-navigation-trainer',
    title: 'Bronch Navigation Trainer',
    path: '/bronch-navigation-trainer',
    track: 'peripheral',
    format: 'simulator',
    level: 'core',
    summary:
      'Drive a virtual bronchoscope through branch choices while correlating CT planes, airway views and targets.',
    planMinutes: SESSION.simulator,
    focus: ['peripheral-navigation', 'airway-anatomy'],
    requirement: 'Best on a desktop.',
    keywords: ['navigation', 'CT to body', 'virtual bronchoscope', 'targets'],
  }),
  entry({
    id: 'peripheral-imaging',
    betaId: 'peripheral-imaging',
    title: 'Peripheral Bronchoscopy Imaging',
    shortTitle: 'Peripheral Imaging',
    path: '/peripheral-imaging',
    track: 'peripheral',
    format: 'course',
    level: 'core',
    summary:
      'Imaging for peripheral bronchoscopy in one order: decide whether the lesion can be seen before the first frame, then fluoroscopy, tomosynthesis, cone-beam CT, confirmation and dose.',
    audience:
      'Pulmonary and interventional pulmonology fellows, bronchoscopists, and the radiologic technologists and imaging team who support them.',
    parts: learnPracticeCases('/peripheral-imaging', 'Integrated cases'),
    focus: ['peripheral-navigation'],
    progress: 'tracked',
    stepPolicy: true,
    keywords: ['fluoroscopy', 'tomosynthesis', 'cone-beam CT', 'radial EBUS', 'radiation dose'],
  }),
  entry({
    id: 'fluoroview',
    title: 'FluoroView Imaging Simulator',
    shortTitle: 'FluoroView',
    path: '/fluoroview',
    track: 'peripheral',
    format: 'simulator',
    level: 'core',
    summary:
      'Interactive 2D fluoroscopy, digital tomosynthesis, fixed and mobile cone-beam CT, and radiation protection.',
    planMinutes: SESSION.simulator,
    focus: ['peripheral-navigation'],
    keywords: ['fluoroscopy', 'C-arm', 'cone-beam CT', 'tomosynthesis', 'radiation'],
  }),
  entry({
    id: 'peripheral-ablation',
    title: 'Peripheral Ablation',
    path: '/peripheral-ablation',
    track: 'peripheral',
    format: 'course',
    level: 'advanced',
    summary:
      'Treat a small peripheral lung tumor through the airway: who should have it, which energy, proving the margin on a scan, and following the zone afterward.',
    planMinutes: SESSION.course,
    parts: procedureParts('/peripheral-ablation', {
      label: 'Compare energies',
      href: '/peripheral-ablation/compare',
    }),
    focus: ['peripheral-navigation', 'therapeutic-airway'],
    progress: 'tracked',
    keywords: ['ablation', 'RFA', 'microwave', 'cryoablation', 'pulsed field'],
  }),

  // ── Therapeutic and rigid bronchoscopy ─────────────────────────────────────────────────────
  entry({
    id: 'rigid-bronchoscopy',
    title: 'Rigid Bronchoscopy',
    path: '/rigid-bronchoscopy',
    track: 'therapeutic-airway',
    format: 'course',
    level: 'core',
    summary:
      'Pass a rigid bronchoscope from the teeth to the trachea, ventilate through it and work beyond it, seen in a cutaway and through the telescope at once.',
    planMinutes: SESSION.course,
    parts: procedureParts('/rigid-bronchoscopy'),
    focus: ['therapeutic-airway'],
    progress: 'tracked',
    keywords: ['rigid bronchoscopy', 'intubation', 'jet ventilation', 'barrel', 'telescope'],
  }),
  entry({
    id: 'therapeutic-bronchoscopy',
    title: 'Therapeutic Bronchoscopy',
    path: '/therapeutic-bronchoscopy',
    track: 'therapeutic-airway',
    format: 'course',
    level: 'core',
    summary:
      'Open a blocked central airway: read the obstruction, choose the tool, use heat and cold safely, decide on a stent, and act first when the airway bleeds or burns.',
    planMinutes: SESSION.course,
    parts: procedureParts('/therapeutic-bronchoscopy', {
      label: 'Simulator',
      href: '/therapeutic-bronchoscopy/simulator',
    }),
    focus: ['therapeutic-airway'],
    progress: 'tracked',
    keywords: [
      'central airway obstruction',
      'debulking',
      'coring',
      'cryotherapy',
      'balloon dilation',
      'airway stent',
      'hemoptysis',
      'airway fire',
    ],
  }),
  entry({
    id: 'thermal-ablation',
    title: 'Thermal Ablation',
    path: '/thermal-ablation',
    track: 'therapeutic-airway',
    format: 'course',
    level: 'core',
    summary:
      'Laser, electrosurgery and argon plasma in the central airway: what each does to tissue, two labs to run them in, and how to prevent an airway fire.',
    planMinutes: SESSION.course,
    parts: procedureParts(
      '/thermal-ablation',
      { label: 'Laser lab', href: '/thermal-ablation/laser-lab' },
      { label: 'Electrosurgery lab', href: '/thermal-ablation/electrosurgery-lab' },
    ),
    focus: ['therapeutic-airway'],
    progress: 'tracked',
    keywords: ['laser', 'electrocautery', 'electrosurgery', 'APC', 'argon plasma', 'airway fire'],
  }),
  entry({
    id: 'airway-stent-mechanics',
    title: 'Airway Stent Mechanics and Failure Explorer',
    shortTitle: 'Airway Stent Explorer',
    path: '/airway-stent-mechanics',
    track: 'therapeutic-airway',
    format: 'simulator',
    level: 'advanced',
    summary:
      'Stent architecture, lumen, motion and fit, the ways stents fail, and rescue concepts, station by station.',
    planMinutes: SESSION.lab,
    focus: ['therapeutic-airway'],
    keywords: ['airway stent', 'silicone', 'SEMS', 'migration', 'granulation'],
  }),
  entry({
    id: 'tracheostomy',
    title: 'Tracheostomy',
    path: '/tracheostomy',
    track: 'therapeutic-airway',
    format: 'course',
    level: 'foundation',
    summary:
      'Percutaneous tracheostomy step by step on a 3D neck with the bronchoscope view beside it, then the fresh stoma, emergencies and decannulation.',
    planMinutes: SESSION.course,
    parts: procedureParts('/tracheostomy'),
    focus: ['therapeutic-airway', 'critical-care-support'],
    progress: 'tracked',
    keywords: ['percutaneous tracheostomy', 'decannulation', 'cuff', 'speaking valve', 'emergency'],
  }),
  entry({
    id: 'medical-thoracoscopy',
    title: 'Medical Thoracoscopy',
    path: '/medical-thoracoscopy',
    track: 'therapeutic-airway',
    format: 'course',
    level: 'core',
    summary:
      'Choose the port, enter the pleural space, survey every region, biopsy the parietal pleura and give talc, on simulated patients.',
    planMinutes: SESSION.course,
    parts: procedureParts('/medical-thoracoscopy', {
      label: 'Simulator',
      href: '/medical-thoracoscopy/simulator',
    }),
    focus: ['therapeutic-airway'],
    progress: 'tracked',
    keywords: ['pleuroscopy', 'thoracoscopy', 'pleural biopsy', 'talc', 'pleurodesis', 'effusion'],
  }),

  // ── Critical care ──────────────────────────────────────────────────────────────────────────
  entry({
    id: 'mechanical-ventilation',
    betaId: 'mechanical-ventilation',
    title: 'Mechanical Ventilation',
    path: '/mechanical-ventilation',
    track: 'critical-care',
    format: 'course',
    level: 'foundation',
    summary:
      'Short sections on a running ventilator: one breath from start to finish, the five main settings, then one mechanism at a time on a live patient: predict, change, watch, explain.',
    audience: 'Fellows learning to set and troubleshoot the ventilator in the ICU.',
    parts: learnPracticeCases('/mechanical-ventilation', 'Applications'),
    focus: ['critical-care-support'],
    progress: 'tracked',
    stepPolicy: true,
    keywords: ['ventilator', 'PEEP', 'driving pressure', 'auto-PEEP', 'dyssynchrony'],
  }),
  entry({
    id: 'icu-hemodynamics',
    betaId: 'icu-hemodynamics',
    title: 'ICU Hemodynamics',
    path: '/icu-hemodynamics',
    track: 'critical-care',
    format: 'course',
    level: 'core',
    summary:
      'The pulmonary-artery catheter on a live simulated patient: whether a number can be trusted, the waveform of each chamber, where the tip sits, the wedge, cardiac output and derived values.',
    audience:
      'First-year fellows in the adult ICU; no earlier pulmonary-artery catheter experience is assumed.',
    parts: learnPracticeCases('/icu-hemodynamics', 'Applied case'),
    focus: ['critical-care-support'],
    progress: 'tracked',
    stepPolicy: true,
    keywords: ['pulmonary artery catheter', 'wedge', 'thermodilution', 'waveforms', 'shock'],
  }),
  entry({
    id: 'mechanical-circulatory-support',
    betaId: 'mechanical-circulatory-support',
    title: 'Mechanical Circulatory Support',
    shortTitle: 'MCS',
    path: '/mechanical-circulatory-support',
    track: 'critical-care',
    format: 'course',
    level: 'advanced',
    summary:
      'IABP, Impella and durable LVAD support on one simulated circulation: why a normal pressure can mislead, balloon timing, inlet position and suction on an Impella, then speed, resistance and alarms on an LVAD.',
    audience:
      'Adult-ICU clinicians and trainees starting to look after patients on an IABP, an Impella or a durable LVAD; reading an arterial line and right-heart pressures is assumed.',
    parts: learnPracticeCases('/mechanical-circulatory-support', 'Integrated cases'),
    focus: ['critical-care-support'],
    progress: 'tracked',
    stepPolicy: true,
    keywords: ['IABP', 'Impella', 'LVAD', 'balloon pump', 'suction', 'cardiogenic shock'],
  }),
  entry({
    id: 'cardiohelp-ecmo',
    betaId: 'cardiohelp-ecmo',
    title: 'Cardiohelp ECMO',
    shortTitle: 'ECMO',
    path: '/cardiohelp-ecmo',
    track: 'critical-care',
    format: 'course',
    level: 'advanced',
    summary:
      'Adult VV and peripheral VA ECMO on a simulated circuit: the console and its pressures first, then one problem at a time (a falling flow, the two pressures, the flow against the patient, CO₂, a stopped pump or lost power) and an integrated case on each track.',
    audience: 'Fellows and ICU clinicians learning to run adult VV and peripheral VA ECMO.',
    parts: learnPracticeCases('/cardiohelp-ecmo', 'Integrated cases'),
    focus: ['critical-care-support'],
    progress: 'tracked',
    stepPolicy: true,
    keywords: ['ECMO', 'VV', 'VA', 'sweep', 'drainage pressure', 'differential hypoxemia'],
  }),
  entry({
    id: 'baxter-crrt',
    betaId: 'baxter-crrt',
    title: 'Baxter CRRT',
    shortTitle: 'CRRT',
    path: '/baxter-crrt',
    track: 'critical-care',
    format: 'course',
    level: 'core',
    summary:
      'Continuous renal replacement therapy on a simulated PrisMax: from indications and circuit anatomy through dose, alarms, citrate anticoagulation and fluid removal, then core cases and cause-first safety drills.',
    audience:
      'Clinicians and trainees who know acute kidney injury and can read a basic acid–base and electrolyte picture; no earlier CRRT machine, circuit or prescription experience is assumed.',
    parts: learnPracticeCases('/baxter-crrt', 'Challenge'),
    focus: ['critical-care-support'],
    progress: 'tracked',
    stepPolicy: true,
    keywords: ['CRRT', 'PrisMax', 'citrate', 'effluent dose', 'filtration fraction', 'alarms'],
  }),

  // ── Board review and evidence ──────────────────────────────────────────────────────────────
  entry({
    id: 'board-prep',
    title: 'IP Board Prep',
    shortTitle: 'Board Prep',
    path: '/board-prep',
    track: 'boards-evidence',
    format: 'review',
    level: 'core',
    summary:
      'Case-based board review chapters across the malignant, benign and procedural domains of interventional pulmonology.',
    planMinutes: 30,
    units: { noun: 'chapters', count: 25 },
    focus: ['board-review'],
    progress: 'tracked',
    keywords: ['board review', 'AABIP', 'chapters', 'questions'],
  }),
  entry({
    id: 'journal-club-podcasts',
    title: 'Journal Club Podcasts',
    shortTitle: 'Podcasts',
    path: '/journal-club-podcasts',
    requirement: 'Free account to listen',
    track: 'boards-evidence',
    format: 'audio',
    level: 'core',
    summary:
      'Article-focused interventional pulmonology journal club discussions in English, Spanish, Mandarin, Arabic and Korean.',
    planMinutes: SESSION.reference,
    focus: ['board-review'],
    keywords: ['podcast', 'journal club', 'audio', 'articles'],
  }),
  entry({
    id: 'creative-commons-library',
    title: 'Creative Commons Image Library',
    shortTitle: 'Image Library',
    path: '/resources/creative-commons',
    track: 'boards-evidence',
    format: 'reference',
    level: 'foundation',
    summary: 'Creative Commons medical images for teaching, with license details for each.',
    planMinutes: SESSION.reference,
    focus: [],
    keywords: ['images', 'creative commons', 'teaching', 'slides'],
  }),
]

const entriesById = new Map(catalogEntries.map((entry) => [entry.id, entry]))

export function catalogEntryById(id: string): CatalogEntry | undefined {
  return entriesById.get(id)
}

export function entriesInTrack(track: TrackId): CatalogEntry[] {
  return catalogEntries.filter((entry) => entry.track === track)
}

/**
 * Modules whose address is also the parent of pages that are not theirs: `/learn/anatomy` is the
 * 3D viewer, and the pages beneath it are other modules, some of them not in the catalog.
 */
const exactPathModuleIds = new Set(['anatomy-viewer'])

/** The catalog module a page belongs to, by the longest matching path. */
export function catalogEntryForPath(pathname: string): CatalogEntry | undefined {
  let best: CatalogEntry | undefined
  for (const entry of catalogEntries) {
    const within = !exactPathModuleIds.has(entry.id) && pathname.startsWith(`${entry.path}/`)
    if (pathname === entry.path || within) {
      if (!best || entry.path.length > best.path.length) best = entry
    }
  }
  return best
}
