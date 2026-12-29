import { isPublicPath, isPublicUnlistedPath } from '@/lib/site-auth/access'
import { isDraftModulePath, isUnlistedModulePath } from '@/lib/draft-modules'

/**
 * The modules that are not part of the public site yet, gathered for the admin index.
 *
 * This file records **what each module is**, not how it is gated. Access mode is derived
 * from the same predicates the proxy uses, so the admin page always shows what the gate
 * actually does — change the gate and this list follows, with no second place to update and
 * no chance of the page claiming an access level the site does not enforce.
 */

export type ModuleAccessMode =
  /** No account needed — share the link with a beta tester. Not indexed by search engines. */
  | 'direct-link'
  /** No account needed and search-indexable. Only expected for sign-in and utility pages. */
  | 'public'
  /** Requires a site account. */
  | 'sign-in'

export interface NonPublicModule {
  path: string
  title: string
  group: string
  summary: string
}

export const nonPublicModuleGroups = [
  'Board preparation',
  'IP tooling',
  'Pleural',
  'Bronchoscopy',
  'Critical care',
] as const

export const nonPublicModules: NonPublicModule[] = [
  {
    path: '/board-navigator',
    title: 'IP Board Navigator',
    group: 'Board preparation',
    summary:
      'A personalized learning layer over the board-prep library: a knowledge map of objective-level evidence on the AABIP blueprint, short repair labs (diagnose, explain, manipulate, apply, review), rules-first recommendations with a readable rationale, and spaced retention checks. Pilot of 24 objectives across mediastinal staging, pleural disease, airway obstruction and stents, and therapeutic modalities. Record stays on the device.',
  },
  {
    path: '/ebus-guided',
    title: 'EBUS: Guided Course',
    group: 'Bronchoscopy',
    summary:
      'A guided linear EBUS course with required acquisition labs, station correlation, sampling and specimen decisions, and formative case assessment.',
  },
  {
    path: '/eus-b-guided',
    title: 'EUS-B: Guided Course',
    group: 'Bronchoscopy',
    summary:
      'A guided course on the EBUS scope in the esophagus for operators who already perform linear EBUS: one six-landmark survey taught with predictions, find-the-view tasks on the EUS-B simulator case, and labeled debriefs. In the beta-testing hub; three of 13 planned lessons are open and the text awaits physician review.',
  },
  {
    path: '/eus-b-simulator',
    title: 'EUS-B Simulator',
    group: 'Bronchoscopy',
    summary:
      'Free-scan simulator of the esophageal approach with the EBUS endoscope: 3D anatomy with a cut plane, simulated ultrasound, and an endoscopic or CT view from one CT and its segmentation, with calibrated landmark views and find-a-target practice. In the beta-testing hub; teaching notes await physician review.',
  },
  {
    path: '/preference-cards',
    title: 'IP Preference Card Builder',
    group: 'IP tooling',
    summary:
      'Build a per-procedure equipment card from a 1,400-product catalog, then print it spatially or chronologically. Browsing and building work without an account; saving a card needs one.',
  },
  {
    path: '/devices',
    title: 'Device Atlas — Device Intelligence beta',
    group: 'IP tooling',
    summary:
      'Read-only device atlas over the inclusion-first verified-source cohort, browsed by a normalized device taxonomy (device class and subtype) with market-status and safety overlays. Public-unlisted and noindex.',
  },
  {
    // A representative role page: the area has no index route (only
    // /clinical-roles/[roleCode] exists), and the admin index links entry paths directly.
    path: '/clinical-roles/EBUS_SCOPE',
    title: 'Clinical Roles — Device Intelligence beta',
    group: 'IP tooling',
    summary:
      'Read-only clinical-role pages: authored selection guidance, atlas-cohort products by manufacturer, and the procedures that request each role. Linked here via a representative role; the area is addressed per role code.',
  },
  {
    path: '/procedures',
    title: 'Procedure Workspaces — Device Intelligence beta',
    group: 'IP tooling',
    summary:
      'Read-only procedure workspaces for the three exemplar procedures, with a demo-data-only readiness view. Draft-watermarked; no writes.',
  },
  {
    path: '/literature-atlas',
    title: 'Literature Atlas (tester preview)',
    group: 'IP tooling',
    summary:
      'Read-only evidence map of the interventional pulmonology literature: browse and filter about 37,000 included articles on a topic map, list and matrix; read machine-generated study briefs (about 5,300, labelled as not physician-reviewed unless reviewed) and compare up to six side by side or up to 50 in an evidence table. Nothing is saved. Served from the separate Atlas service through a same-origin relay; in the beta-testing hub.',
  },
  {
    path: '/literature',
    title: 'IP Literature Explorer',
    group: 'IP tooling',
    summary: 'Search and triage the interventional pulmonology literature set.',
  },
  {
    path: '/rapid-onsite-cytology',
    title: 'Rapid On-Site Cytology',
    group: 'IP tooling',
    summary: 'ROSE slide review and annotation practice.',
  },
  {
    path: '/socrates-demo',
    title: 'SOCRATES Demo',
    group: 'IP tooling',
    summary: 'Annotated whole-slide viewer demonstration.',
  },
  {
    path: '/pleural-procedures/pleural-ultrasound-simulator',
    title: 'Thoracic Ultrasound Simulator',
    group: 'Pleural',
    summary:
      'Six scanning lessons, eight cases and free scanning on nine patients with a live ultrasound image.',
  },
  {
    path: '/pleural-procedures/pleuroscopy',
    title: 'Pleuroscopy (Medical Thoracoscopy)',
    group: 'Pleural',
    summary: 'Learn / practice / assess module for medical thoracoscopy.',
  },
  {
    path: '/intro-bronchoscopy/airway-anatomy',
    title: 'Live Bronchoscopy Anatomy',
    group: 'Bronchoscopy',
    summary:
      'Airway anatomy teaching with a synchronized dendrogram, endoscopic survey, quiz, and clickable 3D tree.',
  },
  {
    path: '/admin/therapeutic-bronchoscopy',
    title: 'Therapeutic Bronchoscopy Simulator',
    group: 'Bronchoscopy',
    summary: 'Interactive therapeutic bronchoscopy simulator.',
  },
  {
    path: '/learn/anatomy/airway',
    title: 'Airway Anatomy — Synchronized Bronchoscopy',
    group: 'Bronchoscopy',
    summary: 'Virtual bronchoscopy with synchronized 3D airway and CT views.',
  },
  {
    path: '/learn/anatomy/dolphin-airway',
    title: 'Dolphin Airway — Synchronized Bronchoscopy',
    group: 'Bronchoscopy',
    summary:
      'Virtual bronchoscopy of a dolphin from the bony nasal passages through the laryngeal spout to the principal bronchi, with synchronized 3D and CT views. Sandbox used by the Dolphin Bronchoscopy module.',
  },
  {
    path: '/learn/anatomy/dolphin',
    title: 'Dolphin Anatomy in 3D',
    group: 'Bronchoscopy',
    summary:
      'A 3D model of a bottlenose dolphin from CT: skeleton, airway and lungs, heart and aorta, brain, sinuses and body wall. Sandbox used by the Dolphin Bronchoscopy module.',
  },
  {
    path: '/dolphin-bronchoscopy',
    title: 'Dolphin Bronchoscopy',
    group: 'Bronchoscopy',
    summary:
      'A self-paced module for veterinarians: the dolphin airway map and numbered branches, the NMMP procedure from planning and sedation to passing the laryngeal spout, the survey and record, lavage, brush and biopsy, complications and recovery, on the dolphin simulator.',
  },
  {
    path: '/learn/anatomy/branch-tracing',
    title: 'Bronchial Branch Tracing',
    group: 'Bronchoscopy',
    summary:
      'At each airway fork, match the CT to the bronchoscopic view, identify the openings and drive toward a lesion.',
  },
  {
    path: '/peripheral-imaging',
    title: 'Peripheral Bronchoscopy Imaging',
    group: 'Bronchoscopy',
    summary:
      'A guided course on one imaging suite, built around the chain from the X-ray tube to the decision: 2D fluoroscopy, digital tomosynthesis, fixed and mobile cone-beam CT, tool confirmation and radiation protection. Separate from the original FluoroView simulator, which keeps its own route.',
  },
  {
    path: '/bronchoscopy-foundations',
    title: 'Bronchoscopy Foundations',
    group: 'Bronchoscopy',
    summary:
      'The guided introduction to flexible bronchoscopy on the shared lesson stage: equipment and the five scope controls, orientation and view loss, right and left airway anatomy, a systematic survey with an honest record, sampling, deterioration and documentation. Separate from the earlier Intro Bronchoscopy course, which keeps its own route.',
  },
  {
    path: '/critical-care',
    title: 'Critical Care Hub',
    group: 'Critical care',
    summary: 'Entry point for the critical care cases, concepts, labs, and pathways.',
  },
  {
    path: '/cardiohelp-ecmo',
    title: 'Cardiohelp ECMO',
    group: 'Critical care',
    summary: 'ECMO circuit teaching with a bedside 3D circuit and clamp/air-embolism scenarios.',
  },
  {
    path: '/baxter-crrt',
    title: 'Baxter CRRT',
    group: 'Critical care',
    summary: 'Continuous renal replacement therapy console teaching.',
  },
  {
    path: '/icu-hemodynamics',
    title: 'ICU Hemodynamics',
    group: 'Critical care',
    summary: 'Hemodynamic waveform teaching atlas and live simulator.',
  },
  {
    path: '/mechanical-ventilation',
    title: 'Mechanical Ventilation',
    group: 'Critical care',
    summary: 'Ventilator console simulation with per-device display and control profiles.',
  },
  {
    path: '/mechanical-circulatory-support',
    title: 'Mechanical Circulatory Support',
    group: 'Critical care',
    summary: 'Mechanical circulatory support teaching module.',
  },
  {
    path: '/icu-simulation',
    title: 'ICU Simulation',
    group: 'Critical care',
    summary: 'Staged ICU case simulation.',
  },
]

/** What the site's own access gate does with this path right now. */
export function moduleAccessMode(path: string): ModuleAccessMode {
  if (isPublicUnlistedPath(path)) return 'direct-link'
  if (isPublicPath(path)) return 'public'
  return 'sign-in'
}

/** True when the module is kept out of site navigation. */
export function isHiddenFromNavigation(path: string): boolean {
  return isUnlistedModulePath(path) || isDraftModulePath(path)
}

export interface NonPublicModuleStatus extends NonPublicModule {
  accessMode: ModuleAccessMode
  hiddenFromNavigation: boolean
}

export function getNonPublicModuleStatuses(): NonPublicModuleStatus[] {
  return nonPublicModules.map((entry) => ({
    ...entry,
    accessMode: moduleAccessMode(entry.path),
    hiddenFromNavigation: isHiddenFromNavigation(entry.path),
  }))
}
