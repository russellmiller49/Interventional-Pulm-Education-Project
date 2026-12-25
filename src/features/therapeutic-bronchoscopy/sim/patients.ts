import { sites } from '../airway/site'
import type { Framing, SceneSpec } from '../airway/Stage'
import type { StentSpec } from '../airway/Stents'
import type { TumorSpec } from '../tissue/tumor'

export type SimTool = 'forceps' | 'cryo' | 'apc' | 'barrel' | 'suction'

export interface SimPatient {
  id: string
  tab: string
  title: string
  story: string
  /** What this patient teaches, shown at the end. */
  point: string
  tumor: TumorSpec
  /** Half of the narrowed length, and wall pushed in from outside, mm. */
  half: number
  squeeze: number
  tools: SimTool[]
  /** Color laid over the tumor, for one that does not look like the rest. */
  tint?: string
  /** How freely it bleeds: 1 is an ordinary tumor. */
  vascular: number
  /** Saturation lost to lung disease on room air, points. */
  lung: number
  /** Oxygen at the start, %. */
  dial: number
  framing: Framing
  stent: StentSpec
  needsStent: boolean
}

const size = { width: 84, height: 84 }

export const simPatients: SimPatient[] = [
  {
    id: 'trachea',
    tab: 'Trachea',
    title: 'Tumor in the trachea',
    story:
      'A polyp grows from the right wall of the trachea and nearly closes it. The rigid barrel is in, and the patient is asleep.',
    point:
      'In a straight trachea the barrel opens the airway in one pass, and it presses on the base while you look.',
    tumor: { site: sites.trachea, kind: 'polyp', half: 15, seed: 7 },
    half: 19,
    squeeze: 0,
    tools: ['barrel', 'forceps', 'apc', 'suction'],
    vascular: 1,
    lung: 3,
    dial: 60,
    framing: { target: [0, 42, 0], ...size },
    stent: { kind: 'covered', length: 44, diameter: 18 },
    needsStent: false,
  },
  {
    id: 'oxygen',
    tab: 'High oxygen need',
    title: 'Tumor in the right main bronchus',
    story:
      'The patient has severe emphysema and needs 60% oxygen. A flexible bronchoscope is in place through a tracheal tube.',
    point:
      'When the oxygen cannot come down, heat is not an option. Cold and forceps do the work, and cold saline handles the oozing.',
    tumor: { site: sites['right-main'], kind: 'polyp', half: 12, seed: 17 },
    half: 15,
    squeeze: 0,
    tools: ['cryo', 'forceps', 'apc', 'suction'],
    vascular: 0.8,
    lung: 26,
    dial: 60,
    framing: { target: [-6, 4, 0], ...size },
    stent: { kind: 'covered', length: 30, diameter: 14 },
    needsStent: false,
  },
  {
    id: 'vascular',
    tab: 'Red and smooth',
    title: 'Tumor in the bronchus intermedius',
    story:
      'A smooth, cherry-red tumor with vessels on its surface, most likely a carcinoid. Lung function is good. The oxygen is at 60%.',
    point: 'Seal a vascular tumor before you cut it. Bites through coagulated tissue bleed little.',
    tumor: { site: sites.intermedius, kind: 'polyp', half: 10, seed: 23 },
    half: 13,
    squeeze: 0,
    tools: ['apc', 'forceps', 'cryo', 'suction'],
    tint: '#ff6d62',
    vascular: 2.6,
    lung: 3,
    dial: 60,
    framing: { target: [-16, -16, 0], ...size },
    stent: { kind: 'covered', length: 24, diameter: 12 },
    needsStent: false,
  },
  {
    id: 'mixed',
    tab: 'Mixed',
    title: 'Tumor in and around the left main bronchus',
    story:
      'Tumor fills part of the lumen, and a mass outside the wall pushes it in. The patient has had two lines of cancer treatment.',
    point:
      'Debulking treats only the part inside the lumen. Pressure from outside needs a stent, and it goes in after the lumen is clear.',
    tumor: { site: sites['left-main'], kind: 'mixed', half: 12, channel: 3, seed: 31 },
    half: 15,
    squeeze: 6,
    tools: ['cryo', 'forceps', 'apc', 'suction'],
    vascular: 1,
    lung: 5,
    dial: 50,
    framing: { target: [14, -2, 0], ...size },
    stent: { kind: 'covered', length: 34, diameter: 13 },
    needsStent: true,
  },
]

const kinds = {
  forceps: 'forceps',
  cryo: 'cryo',
  apc: 'apc',
  suction: 'suction',
  barrel: 'none',
} as const

export const sceneFor = (patient: SimPatient, tool: SimTool): SceneSpec => ({
  site: patient.tumor.site,
  half: patient.half,
  tool: kinds[tool],
  toolSize: 0.85,
  stent: patient.stent,
})
