/**
 * The labs of the EUS-B guided course, listed once.
 *
 * The Next lesson host and the Vite lab both read this file, so a lesson can name a lab by id and
 * the two sides cannot disagree about where it starts, which controls it offers or what it asks
 * for. Relative imports only, no React and no storage: the Vite app resolves `@/` differently.
 */

/** Raise when a lab's meaning changes, so a lab build from before the change says so. */
export const EUSB_CONTRACT_REVISION = 7 as const

export const EUSB_CONTROLS = ['advance', 'rotate', 'flex', 'depth', 'gain'] as const
export type EusbControl = (typeof EUSB_CONTROLS)[number]

export const EUSB_PANES = ['ultrasound', 'endoscope', 'ct', 'anatomy'] as const
export type EusbPane = (typeof EUSB_PANES)[number]

/**
 * Help a find-the-view task can offer a learner who is stuck.
 * anatomy: the 3D model with the scope in it and the target marked.
 * show: the lab drives the scope to the target's view. A view reached this way was shown, not found.
 */
export const EUSB_HELP = ['anatomy', 'show'] as const
export type EusbHelp = (typeof EUSB_HELP)[number]

export const EUSB_LAB_KINDS = ['explore', 'reach', 'rotate', 'identify', 'survey'] as const
export type EusbLabKind = (typeof EUSB_LAB_KINDS)[number]

/** Scope position: distance along the path, shaft rotation (clockwise positive), tip angulation. */
export interface EusbPose {
  sMm: number
  rollDeg: number
  flexDeg: number
}

export const EUSB_POSE_LIMITS = {
  sMm: [0, 400],
  rollDeg: [-180, 180],
  flexDeg: [-45, 45],
  depthMm: [20, 80],
  gainDb: [-15, 15],
} as const

/** Landmarks asked for as one area, because the image shows no border between them. */
export interface EusbTogether {
  with: readonly string[]
  name: string
}

/** A named view of the case, optionally moved from it, or a fixed position. */
export type EusbStart = { view: string; offset?: Partial<EusbPose> } | { pose: EusbPose }

export interface EusbLabSpec {
  /**
   * explore: look, with whatever controls are listed (none for a still image).
   * reach: bring the target into the image and hold it.
   * rotate: the same, with rotation as the only movement.
   * identify: click each landmark on a still image, one at a time, with nothing named.
   * survey: reach each stop in order.
   */
  kind: EusbLabKind
  start: EusbStart
  controls: readonly EusbControl[]
  /** View key of the structure to bring into the image (reach, rotate). */
  target?: string
  /**
   * The structures that identify this view, in teaching order. On a labeled image they are
   * numbered in this order; an identify lab asks for them in this order. Every one of them is in
   * the image of the lab's reference view (the target's view for a reach or a rotate, the start
   * for the rest), where the beam reaches it.
   *
   * An identify lab may ask for only the first few of its view's landmarks, so each keeps its
   * number. A node drawn in the first millimetres under the transducer has the texture of the wall
   * and no visible edge there; it is not asked for, and the labeled image after the task shows it.
   */
  landmarks?: readonly string[]
  /**
   * identify: a landmark the image does not separate from a structure beside it, asked for as one
   * area. A click on either counts for the landmark, and `name` is how the ask reads in a sentence.
   */
  together?: Readonly<Record<string, EusbTogether>>
  /** View keys in survey order (survey). */
  stops?: readonly string[]
  /** Help offered while the learner looks for the target (reach, rotate). None when left out. */
  help?: readonly EusbHelp[]
}

/**
 * The course's view of a structure, where it differs from the case's own view of that name: moved
 * from it by this much. Every lab that names the view, and every reach for the structure, uses the
 * moved view.
 *
 * station_7: 6 mm further down than the case's view, where the left atrium is a chamber below the
 * node instead of a strip at the edge of the image, and station 7 keeps nearly all of its area
 * (physician review of 2026-11-19).
 *
 * celiac_trunk: 4 mm further in, where the aorta, the celiac trunk and the superior mesenteric
 * artery are in one image (the view the physician chose on 2026-11-19).
 *
 * left_adrenal: turned 24° further clockwise, where the left kidney fills the middle of the image
 * beyond the gland. Nearer the gland's own view the kidney is a corner of the image with no edge
 * a learner could click.
 */
export const EUSB_VIEW_OFFSETS: Readonly<Record<string, Partial<EusbPose>>> = {
  station_7: { sMm: 6 },
  celiac_trunk: { sMm: 4 },
  left_adrenal: { rollDeg: 24 },
}

/**
 * Views the course adds where the case has none, by structure key. A case view of the same name
 * comes first; every lab that names one of these views, and every reach for the structure, uses it.
 *
 * station_4r: from the level of station 7, withdrawn slightly, turned a little toward the front and
 * with the tip angled up toward the lower trachea. With the tip neutral the air in the trachea
 * hides the station (the view the physician chose on 2026-11-19).
 */
export const EUSB_COURSE_VIEWS: Readonly<Record<string, EusbPose>> = {
  station_4r: { sMm: 124, rollDeg: 14, flexDeg: 20 },
}

/*
 * The landmarks of the two views below the diaphragm after the liver, the structure a task looks
 * for last. Stop 2 reads from the deepest vessel to the nearest: the aorta, the superior mesenteric
 * artery, the celiac trunk. Stop 3: the left kidney, then the gland.
 */
const STOP_2_LANDMARKS = ['aorta', 'superior_mesenteric_artery', 'celiac_trunk']
const STOP_3_LANDMARKS = ['left_kidney', 'left_adrenal']

/*
 * The landmarks of each station view, landmarks first and the node last. The still and the
 * find-the-view task of a station share one list, so the numbers on a labeled image always mean
 * the same structures. A mark-the-landmarks task asks for the first few of the same list.
 */
const STATION_8_LANDMARKS = ['left_atrium', 'right_atrium', 'inferior_vena_cava', 'station_8']
/** The right atrium and the inferior vena cava entering it are one echo-free area in the image. */
const STATION_8_ASKED = ['left_atrium', 'right_atrium']
const STATION_9_LANDMARKS = ['pulmonary_veins', 'station_9']
const STATION_9_ASKED = ['pulmonary_veins']
const STATION_7_LANDMARKS = ['left_atrium', 'pulmonary_artery', 'station_7']
const STATION_4L_LANDMARKS = ['aorta', 'pulmonary_artery', 'station_4l']
const STATION_2L_LANDMARKS = [
  'aorta',
  'left_subclavian_artery',
  'left_common_carotid_artery',
  'station_2l',
]
const STATION_2L_ASKED = ['aorta', 'left_subclavian_artery', 'left_common_carotid_artery']
const STATION_4R_LANDMARKS = ['pulmonary_artery', 'station_7', 'station_10r', 'station_4r']

export const EUSB_LABS = {
  /** The first image below the diaphragm, as a still. */
  'liver-view': { kind: 'explore', start: { view: 'liver' }, controls: [] },
  /** From the left atrium: down through the junction and round to the liver. */
  'liver-reach': {
    kind: 'reach',
    start: { view: 'left_atrium' },
    controls: ['advance', 'rotate'],
    target: 'liver',
    help: EUSB_HELP,
  },

  /** Stop 2: the abdominal aorta with the celiac trunk and the superior mesenteric artery. */
  'celiac-view': {
    kind: 'explore',
    start: { view: 'celiac_trunk' },
    controls: [],
    landmarks: STOP_2_LANDMARKS,
  },
  /** From the left lobe of the liver at the same level, by rotation alone. */
  'celiac-rotate': {
    kind: 'rotate',
    start: { view: 'celiac_trunk', offset: { rollDeg: -66 } },
    controls: ['rotate'],
    target: 'celiac_trunk',
    landmarks: STOP_2_LANDMARKS,
    help: EUSB_HELP,
  },
  'celiac-landmarks': {
    kind: 'identify',
    start: { view: 'celiac_trunk' },
    controls: [],
    landmarks: STOP_2_LANDMARKS,
  },

  /** Stop 3: the left adrenal gland, with the left kidney beyond it. */
  'adrenal-view': {
    kind: 'explore',
    start: { view: 'left_adrenal' },
    controls: [],
    landmarks: STOP_3_LANDMARKS,
  },
  /** From the celiac trunk: a little further in, and turned on past the aorta. */
  'adrenal-reach': {
    kind: 'reach',
    start: { view: 'celiac_trunk' },
    controls: ['advance', 'rotate'],
    target: 'left_adrenal',
    landmarks: STOP_3_LANDMARKS,
    help: EUSB_HELP,
  },
  'adrenal-landmarks': {
    kind: 'identify',
    start: { view: 'left_adrenal' },
    controls: [],
    landmarks: STOP_3_LANDMARKS,
  },
  /**
   * Before sampling the gland: from the left lobe of the liver, turned clockwise past the aorta
   * and a little further in, as the survey reaches it.
   */
  'adrenal-sample-reach': {
    kind: 'reach',
    start: { view: 'liver' },
    controls: ['advance', 'rotate'],
    target: 'left_adrenal',
    landmarks: STOP_3_LANDMARKS,
    help: EUSB_HELP,
  },

  /** Station 8: beside the lower esophagus, between the left atrium and the right atrium. */
  'station-8-view': {
    kind: 'explore',
    start: { view: 'station_8' },
    controls: [],
    landmarks: STATION_8_LANDMARKS,
  },
  /** Withdrawing from the stomach to the lower esophagus. */
  'station-8-reach': {
    kind: 'reach',
    start: { view: 'liver' },
    controls: ['advance', 'rotate'],
    target: 'station_8',
    landmarks: STATION_8_LANDMARKS,
    help: EUSB_HELP,
  },
  'station-8-landmarks': {
    kind: 'identify',
    start: { view: 'station_8' },
    controls: [],
    landmarks: STATION_8_ASKED,
    together: {
      right_atrium: {
        with: ['inferior_vena_cava'],
        name: 'the right atrium, with the inferior vena cava entering it',
      },
    },
  },

  /** Station 9: in the pulmonary ligament, below the inferior pulmonary vein. */
  'station-9-view': {
    kind: 'explore',
    start: { view: 'station_9' },
    controls: [],
    landmarks: STATION_9_LANDMARKS,
  },
  'station-9-reach': {
    kind: 'reach',
    start: { view: 'station_8' },
    controls: ['advance', 'rotate'],
    target: 'station_9',
    landmarks: STATION_9_LANDMARKS,
    help: EUSB_HELP,
  },
  'station-9-landmarks': {
    kind: 'identify',
    start: { view: 'station_9' },
    controls: [],
    landmarks: STATION_9_ASKED,
  },

  /** The subcarinal view from the esophagus, as a still. */
  'station-7-view': {
    kind: 'explore',
    start: { view: 'station_7' },
    controls: [],
    landmarks: STATION_7_LANDMARKS,
  },
  /** Withdrawing from the left atrium to the subcarinal space. */
  'station-7-reach': {
    kind: 'reach',
    start: { view: 'left_atrium' },
    controls: ['advance', 'rotate'],
    target: 'station_7',
    landmarks: STATION_7_LANDMARKS,
    help: EUSB_HELP,
  },
  'station-7-landmarks': {
    kind: 'identify',
    start: { view: 'station_7' },
    controls: [],
    landmarks: STATION_7_LANDMARKS,
  },

  /** Station 4L: between the aortic arch and the left pulmonary artery. */
  'station-4l-view': {
    kind: 'explore',
    start: { view: 'station_4l' },
    controls: [],
    landmarks: STATION_4L_LANDMARKS,
  },
  /** Withdrawing from the subcarinal view and turning toward the patient's left. */
  'station-4l-reach': {
    kind: 'reach',
    start: { view: 'station_7' },
    controls: ['advance', 'rotate'],
    target: 'station_4l',
    landmarks: STATION_4L_LANDMARKS,
    help: EUSB_HELP,
  },
  'station-4l-landmarks': {
    kind: 'identify',
    start: { view: 'station_4l' },
    controls: [],
    landmarks: STATION_4L_LANDMARKS,
  },
  /** Stations 5 and 6, seen beyond 4L and beyond the arch. Stills: they are not routine targets. */
  'station-5-view': {
    kind: 'explore',
    // A few millimetres above the case's own view, which sits on the border of the next level.
    start: { view: 'station_5', offset: { sMm: -4 } },
    controls: [],
    landmarks: ['station_4l', 'pulmonary_artery', 'aorta', 'station_5'],
  },
  'station-6-view': {
    kind: 'explore',
    start: { view: 'station_6' },
    controls: [],
    landmarks: ['aorta', 'station_6'],
  },

  /** Station 4R: beside the lower trachea, seen with the tip angled up from the level of station 7. */
  'station-4r-view': {
    kind: 'explore',
    start: { view: 'station_4r' },
    controls: [],
    landmarks: STATION_4R_LANDMARKS,
  },
  /** From the subcarinal view: withdraw a little, turn and angle the tip. */
  'station-4r-reach': {
    kind: 'reach',
    start: { view: 'station_7' },
    controls: ['advance', 'rotate', 'flex'],
    target: 'station_4r',
    landmarks: STATION_4R_LANDMARKS,
    help: EUSB_HELP,
  },
  'station-4r-landmarks': {
    kind: 'identify',
    start: { view: 'station_4r' },
    controls: [],
    landmarks: STATION_4R_LANDMARKS,
  },

  /** Station 2L: above the arch, beside the left subclavian and left common carotid arteries. */
  'station-2l-view': {
    kind: 'explore',
    start: { view: 'station_2l' },
    controls: [],
    landmarks: STATION_2L_LANDMARKS,
  },
  'station-2l-reach': {
    kind: 'reach',
    start: { view: 'station_4l' },
    controls: ['advance', 'rotate'],
    target: 'station_2l',
    landmarks: STATION_2L_LANDMARKS,
    help: EUSB_HELP,
  },
  'station-2l-landmarks': {
    kind: 'identify',
    start: { view: 'station_2l' },
    controls: [],
    landmarks: STATION_2L_ASKED,
  },
} as const satisfies Record<string, EusbLabSpec>

export type EusbLabId = keyof typeof EUSB_LABS

export const EUSB_LAB_IDS = Object.keys(EUSB_LABS) as EusbLabId[]

export function isEusbLabId(value: unknown): value is EusbLabId {
  return typeof value === 'string' && Object.prototype.hasOwnProperty.call(EUSB_LABS, value)
}

export function eusbLab(id: EusbLabId): EusbLabSpec {
  return EUSB_LABS[id]
}

/** Share of the reference view's target area that counts as holding the target in the image. */
export const EUSB_HOLD_AREA_FRACTION = 0.4
/** How long the target must stay in the image. */
export const EUSB_HOLD_MS = 1000
