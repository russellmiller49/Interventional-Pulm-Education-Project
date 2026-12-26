import {
  defineTeachingNumbers,
  type TeachingNumberCitation,
} from '../../learning-module/numbers/teachingNumbers'

/**
 * Every clinical number the thermal ablation module teaches, with its source. Where sources differ,
 * the note says how. `npm run numbers:signoff -- thermal-ablation` lists unsigned rows.
 */
const CHECKED = { checkedOn: '2026-12-25', signedBy: null, signedOn: null } as const
/**
 * Russell Miller signed these rows one at a time on the sign-off worksheet of 2026-12-25. Spread it
 * into a row they signed, never into `CHECKED`. `numbersSignoff.test.ts` pins the values they signed.
 */
const SIGNED_2026_12_25 = {
  signedBy: 'Russell Miller, written decision of 2026-12-25 (sources checked by Claude)',
  signedOn: '2026-12-25',
} as const
const FULL = 'Claude, against the chapter or article text'
const ABSTRACT = 'Claude, against the PubMed abstract'
const PRODUCT = 'Claude, against the product document'
const WEB = 'Claude, against the web page'
const MATH = 'Claude, by calculation'

const cite = (sourceId: string, year: number, locator: string): TeachingNumberCitation => ({
  sourceId,
  year,
  grade: null,
  locator,
})

export const THERMAL_NUMBERS = defineTeachingNumbers('thermal-ablation', {
  // What heat does to tissue
  'temperature-ladder': {
    label: 'What tissue does as it warms',
    value: 'coagulates from about 60 °C, boils at 100 °C, chars above about 200 °C',
    class: 'physiology',
    sources: [
      cite('zenker-2008', 2008, 'Section 2.1'),
      cite('ppip-laser', 2026, 'Laser and tissue: about 60 °C'),
      cite('colt-murgu-2012', 2012, 'p. 37: carbonization above 200 °C'),
    ],
    note: 'Books give 60 to 80 °C, or about 70 °C, for coagulation.',
    checkedBy: FULL,
    ...CHECKED,
    ...SIGNED_2026_12_25,
  },

  // Where light goes
  'laser-depths': {
    label: 'Depth of coagulation, by laser',
    value:
      'Nd:YAG 5 to 15 mm, Nd:YAP 3 to 10, diode 980 2 to 4, diode 1470 2 to 3; KTP, Ho:YAG and CO₂ under 1 mm',
    class: 'expert-reference',
    sources: [cite('ppip-laser', 2026, 'Table 1, p. 427')],
    note: 'One pulse reaches less: 1.8 mm in dog trachea at 20 W for 1 second.',
    checkedBy: FULL,
    ...CHECKED,
    ...SIGNED_2026_12_25,
  },
  'laser-watts': {
    label: 'Usual power, by laser',
    value:
      'Nd:YAG 20 to 40 W, Nd:YAP and diode 980 about 20, KTP 15 to 35, diode 1470 and Ho:YAG about 10, CO₂ 4 to 8 W',
    class: 'expert-reference',
    sources: [cite('ppip-laser', 2026, 'Table 1, p. 427')],
    checkedBy: FULL,
    ...CHECKED,
    ...SIGNED_2026_12_25,
  },
  'thulium-depth': {
    label: 'Thulium laser, depth of coagulation',
    value: '0.15 mm at 10 W, 0.32 mm at 30 W',
    appliesTo: 'Pig lung outside the body, 0.6 mm fiber',
    class: 'physiology',
    sources: [cite('kirschbaum-2016', 2016, 'Abstract')],
    checkedBy: ABSTRACT,
    ...CHECKED,
    ...SIGNED_2026_12_25,
  },
  'thulium-watts': {
    label: 'Thulium laser, power in the airway',
    value: '5 to 20 W',
    appliesTo: '187 bronchoscopies in 132 patients',
    class: 'consensus',
    sources: [cite('gesierich-2014', 2014, 'Abstract, Results')],
    checkedBy: ABSTRACT,
    ...CHECKED,
    ...SIGNED_2026_12_25,
  },
  'water-absorption': {
    label: 'Water, 1,340 against 1,064 nm',
    value: 'takes up about 20 times more light',
    class: 'physiology',
    sources: [cite('kou-1993', 1993, 'Absorption table')],
    note: 'At 1,470 nm it is about 200 times more, and at 1,940 nm about 1,000 times.',
    checkedBy: WEB,
    ...CHECKED,
    ...SIGNED_2026_12_25,
  },

  // Power density
  'beam-angle': {
    label: 'Spread of the beam from a bare fiber',
    value: '5.5° to each side: a spot of 2.5 mm at 1 cm, 1.2 mm at 3 mm',
    appliesTo: 'Fiber of 0.6 mm',
    class: 'device',
    sources: [cite('colt-murgu-2012', 2012, 'p. 33')],
    checkedBy: FULL,
    ...CHECKED,
    ...SIGNED_2026_12_25,
  },
  'density-30w': {
    label: 'Power density at 30 W',
    value: 'about 600 W/cm² at 1 cm, 2,750 W/cm² at 3 mm',
    class: 'teaching-convention',
    sources: [cite('colt-murgu-2012', 2012, 'p. 33: angle of the beam')],
    note: 'Power divided by the area of the spot.',
    checkedBy: MATH,
    ...CHECKED,
    ...SIGNED_2026_12_25,
  },
  'coagulate-or-vaporize': {
    label: 'Distance and effect, Nd:YAG at 30 to 45 W for 1 second',
    value: 'about 1 cm coagulates, about 3 mm chars and vaporizes',
    class: 'expert-reference',
    sources: [cite('cavaliere-2000', 2000, 'p. 112')],
    checkedBy: FULL,
    ...CHECKED,
    ...SIGNED_2026_12_25,
  },
  'dog-trachea': {
    label: 'Depth of injury in trachea, 20 W of near infrared light',
    value: '1.8 mm after 1 second, 2.6 mm after 2, through the wall after 3',
    appliesTo: 'Living dogs, fiber 4 to 10 mm away',
    class: 'physiology',
    sources: [cite('tong-2017', 2017, 'Table I')],
    note: 'After 2 seconds more than two thirds of the cartilage was destroyed.',
    checkedBy: FULL,
    ...CHECKED,
    ...SIGNED_2026_12_25,
  },
  'wall-thickness': {
    label: 'Thickness of the tracheal wall',
    value: '1 to 3 mm',
    appliesTo: 'Adults',
    class: 'expert-reference',
    sources: [
      cite('ppip-laser', 2026, 'p. 434: back wall'),
      cite('shih-1997', 1997, 'Abstract: front wall 1.5 mm in men, 1.2 mm in women'),
    ],
    checkedBy: FULL,
    ...CHECKED,
    ...SIGNED_2026_12_25,
  },
  popcorn: {
    label: 'Popcorn effect',
    value: 'after 10 to 15 seconds on one spot',
    appliesTo: 'Nd:YAG',
    class: 'expert-reference',
    sources: [cite('bezzi-2023', 2023, 'Laser and tissue')],
    note: 'Sooner at high power density. Move the beam after one or two pulses.',
    checkedBy: FULL,
    ...CHECKED,
    ...SIGNED_2026_12_25,
  },

  // A laser in the airway
  'laser-settings': {
    label: 'Nd:YAG on a tumor',
    value: '30 to 40 W, pulses of 1 second or less, about 1 cm away',
    class: 'expert-reference',
    sources: [
      cite('cavaliere-2000', 2000, 'p. 112-115'),
      cite('bezzi-2023', 2023, 'Pulses up to 1 s'),
      cite('ppip-laser', 2026, 'p. 429: move after 1 or 2 applications'),
    ],
    note: 'Some experts go to 45 W, or to 60 W to vaporize. One chapter allows pulses of 1 to 3 seconds.',
    checkedBy: FULL,
    ...CHECKED,
    ...SIGNED_2026_12_25,
  },
  'fiber-out': {
    label: 'Laser fiber beyond a flexible bronchoscope',
    value: 'at least 4 mm',
    class: 'expert-reference',
    sources: [cite('khemasuwan-2015', 2015, 'Technique')],
    checkedBy: FULL,
    ...CHECKED,
    ...SIGNED_2026_12_25,
  },
  'laser-series': {
    label: 'Complications of 5,049 laser procedures',
    value: 'bleeding over 250 mL in 34, pneumothorax in 25, mortality 0.3%',
    appliesTo: 'Rigid bronchoscope in 91%',
    class: 'consensus',
    sources: [cite('cavaliere-2000', 2000, 'p. 114-115, table 4')],
    checkedBy: FULL,
    ...CHECKED,
    ...SIGNED_2026_12_25,
  },

  // The circuit
  'density-square': {
    label: 'Half the width of the contact',
    value: '4 times the current density, 16 times the heat',
    appliesTo: 'Same current',
    class: 'physiology',
    sources: [cite('zenker-2008', 2008, 'Section 2.2: heat rises with the square of density')],
    checkedBy: FULL,
    ...CHECKED,
    ...SIGNED_2026_12_25,
  },
  'probe-and-pad': {
    label: 'Current density at a 2 mm probe against the pad',
    value: 'about 6,000 times higher',
    class: 'teaching-convention',
    sources: [],
    note: 'The pad in the picture measures 16 by 12 cm.',
    checkedBy: MATH,
    ...CHECKED,
    ...SIGNED_2026_12_25,
  },
  'rigid-probe': {
    label: 'Cautery probe beyond a rigid barrel',
    value: 'at least 1 to 2 cm',
    class: 'expert-reference',
    sources: [cite('practical-guide', 2022, 'p. 82')],
    checkedBy: FULL,
    ...CHECKED,
    ...SIGNED_2026_12_25,
  },
  frequency: {
    label: 'Frequency of the current',
    value: 'about 350,000 cycles per second',
    appliesTo: 'Erbe VIO 3',
    class: 'device',
    sources: [
      cite('vio3-manual', 2025, 'p. 81-119'),
      cite('zenker-2008', 2008, 'Above 300,000, nerve and muscle do not respond'),
    ],
    checkedBy: PRODUCT,
    ...CHECKED,
    ...SIGNED_2026_12_25,
  },

  // Cut and coagulate
  'spark-voltage': {
    label: 'Voltage at which sparks form',
    value: 'about 200 V peak',
    class: 'physiology',
    sources: [
      cite('marin-gabriel-2019', 2019, 'Cutting current'),
      cite('bezzi-2013', 2013, 'p. 115'),
      cite('colt-murgu-2012', 2012, 'p. 37'),
    ],
    checkedBy: FULL,
    ...CHECKED,
    ...SIGNED_2026_12_25,
  },
  'crest-factor': {
    label: 'Crest factor',
    value: 'about 1.6 for a cutting wave, about 6 to 8 for coagulation with sparks',
    class: 'device',
    sources: [
      cite('vio3-manual', 2025, 'p. 81-97: autoCUT 1.62, forcedCOAG 5.8, sprayCOAG 7.7'),
      cite('marin-gabriel-2019', 2019, 'Crest factor'),
    ],
    checkedBy: PRODUCT,
    ...CHECKED,
    ...SIGNED_2026_12_25,
  },
  'vio-modes': {
    label: 'Highest peak voltage at the top effect',
    value:
      'softCOAG 200 V, autoCUT 750, dryCUT 1,400, forcedCOAG 1,800, swiftCOAG 2,500, sprayCOAG and forcedAPC 4,300, preciseAPC and pulsedAPC 4,950 V',
    appliesTo: 'Erbe VIO 3',
    class: 'device',
    sources: [cite('vio3-manual', 2025, 'p. 81-119, technical data of each mode')],
    checkedBy: PRODUCT,
    ...CHECKED,
    ...SIGNED_2026_12_25,
  },
  'cautery-watts': {
    label: 'Contact cautery, power to start',
    value: '20 to 40 W',
    appliesTo: 'Generators set in watts',
    class: 'expert-reference',
    sources: [
      cite('ppip-cautery', 2026, 'p. 407: 20 to 60 W'),
      cite('practical-guide', 2022, 'p. 82: 20 to 60 W, lower to coagulate'),
    ],
    note: 'No source converts these watts to the effect scale of a VIO 3.',
    checkedBy: FULL,
    ...CHECKED,
    ...SIGNED_2026_12_25,
  },

  // Electrodes
  'probe-depth': {
    label: 'Contact probe at 30 W, depth of necrosis',
    value: '0.2 mm at 1 s, 0.4 at 2 s, 0.9 at 3 s, 1.9 mm at 5 s',
    appliesTo: 'Human bronchus, contact of 2 mm²',
    class: 'physiology',
    sources: [cite('van-boxem-2000', 2000, 'Abstract, Results')],
    note: 'Cartilage was damaged from 3 seconds on.',
    checkedBy: ABSTRACT,
    ...CHECKED,
    ...SIGNED_2026_12_25,
  },
  'soft-depth': {
    label: 'Low-voltage coagulation, depth of dead tissue',
    value: '1.8 mm at 1 s, 3.4 mm at 5 s',
    appliesTo: 'Living pig liver, ball tip, 60 W',
    class: 'physiology',
    sources: [cite('oyama-2021', 2021, 'Results: 1.76 and 3.37 mm')],
    note: 'Another generator than the VIO 3, and liver rather than bronchus.',
    checkedBy: FULL,
    ...CHECKED,
    ...SIGNED_2026_12_25,
  },
  'probe-time': {
    label: 'Contact probe, length of one touch',
    value: '1 to 2 seconds',
    class: 'expert-reference',
    sources: [cite('practical-guide', 2022, 'p. 82')],
    checkedBy: FULL,
    ...CHECKED,
    ...SIGNED_2026_12_25,
  },
  'knife-cuts': {
    label: 'Knife cuts in a web',
    value: 'at 9, 12 and 3 o’clock, each under 1 second, not at 6',
    class: 'expert-reference',
    sources: [cite('practical-guide', 2022, 'p. 83'), cite('ppip-cautery', 2026, 'p. 407')],
    note: 'One textbook figure shows a KTP laser cut at 6 o’clock (PPIP, lasers, p. 435).',
    checkedBy: FULL,
    ...CHECKED,
    ...SIGNED_2026_12_25,
  },

  // Argon plasma
  'argon-distance': {
    label: 'Argon tip to tissue',
    value: '1 to 5 mm',
    class: 'expert-reference',
    sources: [
      cite('ppip-cautery', 2026, 'p. 408: 1 to 3 mm'),
      cite('practical-guide', 2022, 'p. 86: about 4 mm'),
    ],
    note: 'Other books allow up to 1 cm.',
    checkedBy: FULL,
    ...CHECKED,
    ...SIGNED_2026_12_25,
  },
  'argon-out': {
    label: 'Argon tip beyond the bronchoscope',
    value: 'at least 1 cm',
    class: 'expert-reference',
    sources: [
      cite('practical-guide', 2022, 'p. 85: at least 5 to 10 mm, one ring every 10 mm'),
      cite('ppip-cautery', 2026, 'p. 408: about 2 cm'),
    ],
    checkedBy: FULL,
    ...CHECKED,
    ...SIGNED_2026_12_25,
  },
  'argon-power': {
    label: 'Argon plasma, power and burst',
    value: '20 to 40 W, 30 to start, in bursts of 1 to 3 seconds',
    class: 'expert-reference',
    sources: [
      cite('ppip-cautery', 2026, 'p. 408'),
      cite('practical-guide', 2022, 'p. 85-86'),
      cite('bezzi-2013', 2013, 'Argon plasma: 30 W to start'),
    ],
    checkedBy: FULL,
    ...CHECKED,
    ...SIGNED_2026_12_25,
  },
  'argon-flow': {
    label: 'Argon flow',
    value: 'below 1 L/min, as low as still lights',
    class: 'expert-reference',
    sources: [
      cite('ppip-cautery', 2026, 'p. 408'),
      cite('apc3-manual', 2021, 'p. 23-24: lowest flow that works, no limit printed'),
    ],
    note: 'Not a safe level: gas embolism has happened at 0.8 to 1 L/min.',
    checkedBy: FULL,
    ...CHECKED,
    ...SIGNED_2026_12_25,
  },
  'argon-reach': {
    label: 'Argon plasma, depth of coagulation',
    value: '1 to 3 mm',
    class: 'expert-reference',
    sources: [
      cite('ppip-cautery', 2026, 'Argon plasma: 1 to 2 mm'),
      cite('practical-guide', 2022, 'p. 85: 2 to 3 mm'),
    ],
    checkedBy: FULL,
    ...CHECKED,
    ...SIGNED_2026_12_25,
  },
  'argon-cartilage': {
    label: 'Argon plasma at 30 W on healthy trachea',
    value: 'reached the cartilage and killed cells in it',
    appliesTo: 'Living dogs',
    class: 'physiology',
    sources: [cite('zhang-2014', 2014, 'Abstract, Results, group C')],
    note: 'At 60 W it reached the outer coat.',
    checkedBy: ABSTRACT,
    ...CHECKED,
    ...SIGNED_2026_12_25,
  },
  'argon-contact': {
    label: 'Gas in the wall when the argon probe touches it',
    value: 'at every flow and every pulse length; without contact, never',
    appliesTo: 'Pig airway outside the body',
    class: 'physiology',
    sources: [cite('oberg-2021', 2021, 'Abstract, Results')],
    checkedBy: ABSTRACT,
    ...CHECKED,
    ...SIGNED_2026_12_25,
  },

  // Before the pedal
  'oxygen-limit': {
    label: 'Oxygen before any heat',
    value: '40% or less, breathed in and breathed out',
    class: 'expert-reference',
    sources: [cite('ppip-laser', 2026, 'p. 432'), cite('ppip-cautery', 2026, 'p. 406')],
    note: 'Remz calls a limit below 30% generally accepted. The ASA advisory prints no number. It says to lower the oxygen as far as the patient allows, and to wait.',
    checkedBy: FULL,
    ...CHECKED,
    ...SIGNED_2026_12_25,
  },
  'oxygen-washout': {
    label: 'Time for exhaled oxygen to fall from 60 to 30%',
    value: '104 seconds at 5 L/min of fresh gas, 255 seconds at 2 L/min',
    appliesTo: 'Anesthesia circuit with a test lung, dial turned to 21%',
    class: 'physiology',
    sources: [cite('remz-2013', 2013, 'Abstract, Results: medians')],
    checkedBy: ABSTRACT,
    ...CHECKED,
    ...SIGNED_2026_12_25,
  },
  'argon-and-stents': {
    label: 'Stents under argon plasma',
    value:
      'covered metal stents damaged at 40 W in 21% oxygen; silicone and bare nitinol stents undamaged at 40 W in 21 to 40% oxygen; every stent burned in 100% oxygen',
    appliesTo: 'Heart-lung block of a pig, argon 0.8 L/min',
    class: 'physiology',
    sources: [cite('colt-2006', 2006, 'Abstract, Results')],
    note: 'Bare nitinol was damaged at 80 W. A bare Wallstent was damaged at 40 W.',
    checkedBy: ABSTRACT,
    ...CHECKED,
    ...SIGNED_2026_12_25,
  },
  'laser-and-stents': {
    label: 'Covered metal stents under an Nd:YAG laser',
    value: 'damaged at every setting tested, down to 10 W from 2 cm',
    appliesTo: 'Dog airway on the bench, 40% oxygen, pulses of 1 second',
    class: 'physiology',
    sources: [cite('dalupang-2001', 2001, 'Abstract, Results')],
    note: 'Bare metal and silicone stents stayed intact at 10 W and were damaged at 30 W from 2 cm.',
    checkedBy: ABSTRACT,
    ...CHECKED,
    ...SIGNED_2026_12_25,
  },
  'eye-wavelengths': {
    label: 'Wavelengths that reach the retina',
    value: '400 to 1,400 nm',
    class: 'consensus',
    sources: [cite('osha-laser', 2017, 'Table III:6-3')],
    note: 'Longer waves injure the cornea.',
    checkedBy: WEB,
    ...CHECKED,
    ...SIGNED_2026_12_25,
  },

  // Pacemakers and defibrillators
  'burst-length': {
    label: 'Longest burst in a patient with a cardiac device',
    value: '5 seconds',
    class: 'consensus',
    sources: [cite('crossley-2011', 2011, 'p. 1117')],
    note: 'The European statement of 2022 asks for short bursts and gives no number.',
    checkedBy: FULL,
    ...CHECKED,
    ...SIGNED_2026_12_25,
  },
  'pad-distance': {
    label: 'Current path to the generator of a cardiac device',
    value: 'more than 15 cm',
    class: 'consensus',
    sources: [
      cite('stuhlinger-2022', 2022, 'Electrosurgery'),
      cite('crossley-2011', 2011, 'p. 1118-1119: 6 inches'),
    ],
    checkedBy: FULL,
    ...CHECKED,
    ...SIGNED_2026_12_25,
  },
  'magnet-beats': {
    label: 'Magnet on a pacemaker',
    value: 'paces at a fixed rate; some models for only ten beats',
    class: 'consensus',
    sources: [
      cite('crossley-2011', 2011, 'p. 1125'),
      cite('fernando-2026', 2026, 'Magnet response'),
    ],
    note: 'On a defibrillator it suspends shocks and leaves pacing unchanged.',
    checkedBy: FULL,
    ...CHECKED,
    ...SIGNED_2026_12_25,
  },
  'device-interference': {
    label: 'Interference with a cardiac device during monopolar surgery',
    value: '45% in thoracic surgery; 20% above the umbilicus with a planned pad position',
    class: 'consensus',
    sources: [
      cite('gifford-2017', 2017, 'Abstract, Results: 331 patients'),
      cite('schulman-2019', 2019, 'Abstract, Results: 14 of 70'),
    ],
    checkedBy: ABSTRACT,
    ...CHECKED,
    ...SIGNED_2026_12_25,
  },

  // Gas embolism
  'stroke-settings': {
    label: 'Settings before a stroke from argon plasma',
    value: '30 W, 0.8 to 1 L/min',
    appliesTo: 'One patient',
    class: 'consensus',
    sources: [cite('kanchustambham-2017', 2017, 'Case report')],
    note: 'The first CT of the head was normal.',
    checkedBy: FULL,
    ...CHECKED,
    ...SIGNED_2026_12_25,
  },
})
