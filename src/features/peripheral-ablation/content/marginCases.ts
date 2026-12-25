import type { SiteId } from '../engine/block'
import type { LesionShape } from '../engine/lesion'
import type { Side } from '../engine/margin'
import type { Shot } from '../lessons/useAblation'

export interface Move {
  id: string
  label: string
  /** The application this move adds; none to stop here. */
  shot?: Shot
  /** Said after the new zone has been worked out. */
  why: string
}

export interface MarginCase {
  id: string
  tab: string
  story: string
  site: SiteId
  radius?: number
  shape?: LesionShape
  first: Shot
  /** The side with the least cover. */
  thin: Side
  /** Said once the learner has looked for the thin side. */
  reading: string
  moves: Move[]
  best: string
}

const mwa = (rest: Partial<Shot> = {}): Shot => ({ energy: 'mwa', dose: 1 / 6, ...rest })

export const marginCases: MarginCase[] = [
  {
    id: 'low',
    tab: 'Patient 1',
    story:
      '14 mm tumor. Microwave, 5 minutes. The lung settled a little between the needle and the antenna.',
    site: 'clear',
    first: mwa({ offset: [0, -7, 0] }),
    thin: 'cranial',
    reading:
      'The antenna lies 7 mm below the center. The zone is a good size and in the wrong place.',
    best: 'bracket',
    moves: [
      {
        id: 'same',
        label: '5 more minutes, same place',
        shot: mwa({ offset: [0, -7, 0] }),
        why: 'The zone grows by a millimeter or so on every side, most of it where the tumor is already covered.',
      },
      {
        id: 'back',
        label: 'Pull back 8 mm, treat again',
        shot: mwa({ offset: [0, -7, 0], along: -8 }),
        why: 'This makes the zone longer toward the hilum. The gap is above.',
      },
      {
        id: 'bracket',
        label: 'Re-place 4 mm above center',
        shot: mwa({ offset: [0, 4, 0] }),
        why: 'Moving the center of the zone is what closes a gap to one side. It costs a new pass with the needle and a spin to prove it.',
      },
      {
        id: 'stop',
        label: 'Stop and record',
        why: 'Too early. Nothing stands above the tumor to stop you, and the patient will not be easier to treat next month.',
      },
    ],
  },
  {
    id: 'short',
    tab: 'Patient 2',
    story:
      '14 mm tumor. Microwave, 5 minutes. The antenna met resistance at the edge of the tumor.',
    site: 'clear',
    first: mwa({ along: -11 }),
    thin: 'right',
    reading: 'The antenna stopped short. The far edge of the tumor, the lateral side, is alive.',
    best: 'advance',
    moves: [
      {
        id: 'same',
        label: '5 more minutes, same place',
        shot: mwa({ along: -11 }),
        why: 'The far edge gains about a millimeter. Heat stays centered on a tip that is too short.',
      },
      {
        id: 'back',
        label: 'Pull back 8 mm, treat again',
        shot: mwa({ along: -19 }),
        why: 'Pulling back lengthens the zone toward the hilum, away from the gap.',
      },
      {
        id: 'advance',
        label: 'Advance into the center',
        shot: mwa({ along: 1 }),
        why: 'The new zone overlaps the first and covers the far edge. Check the pleura on the spin before you advance.',
      },
      {
        id: 'stop',
        label: 'Stop and record',
        why: 'Living tumor remains and there is a safe way to reach it.',
      },
    ],
  },
  {
    id: 'artery',
    tab: 'Patient 3',
    story:
      '15 mm tumor. Microwave, 7 minutes, well centered. A 4 mm branch artery runs behind; the tumor board accepted it.',
    site: 'vessel',
    first: mwa({ dose: 0.5 }),
    thin: 'posterior',
    reading:
      'The zone is large and centered, but it is scalloped where the artery runs. The wall of the artery is alive, about 2 mm from the tumor.',
    best: 'stop',
    moves: [
      {
        id: 'same',
        label: '7 more minutes, same place',
        shot: mwa({ dose: 0.5 }),
        why: 'The zone grows everywhere except where flow protects the vessel. The thin side does not change.',
      },
      {
        id: 'back',
        label: 'Pull back 8 mm, treat again',
        shot: mwa({ dose: 0.5, along: -8 }),
        why: 'The gap is behind the tumor, not along the track.',
      },
      {
        id: 'bracket',
        label: 'Re-place 4 mm behind center',
        shot: mwa({ offset: [0, 0, -4] }),
        why: 'The margin does not improve: living artery is still 2 mm from the tumor. You have brought more heat to the wall of the artery, which can bleed days later.',
      },
      {
        id: 'stop',
        label: 'Stop and record',
        why: 'A margin above 0 and under 5 mm, posterior, beside the artery. Tell the radiologist which side to watch, plan a PET at 3 months whatever the CT shows, and take it back to the tumor board for radiation or another rescue.',
      },
    ],
  },
  {
    id: 'two',
    tab: 'Patient 4',
    story: 'Tumor with a second lobe above. Microwave, 5 minutes, centered in the larger lobe.',
    site: 'clear',
    radius: 6.5,
    shape: 'dumbbell',
    first: mwa(),
    thin: 'cranial',
    reading: 'The large lobe has its margin. The upper lobe has about 1 mm.',
    best: 'second',
    moves: [
      {
        id: 'same',
        label: '5 more minutes, same place',
        shot: mwa(),
        why: 'One round zone does not fit a long tumor. The upper lobe gains about a millimeter.',
      },
      {
        id: 'second',
        label: 'Second zone in the upper lobe',
        shot: mwa({ offset: [-2, 9, -2] }),
        why: 'Two overlapping zones follow the shape. Prove the second tip with a spin, as you did the first.',
      },
      {
        id: 'back',
        label: 'Pull back 8 mm, treat again',
        shot: mwa({ along: -8 }),
        why: 'The zone lengthens along the track. The upper lobe is off the track.',
      },
      {
        id: 'stop',
        label: 'Stop and record',
        why: 'The thin side can be reached safely. Finish the treatment.',
      },
    ],
  },
]
