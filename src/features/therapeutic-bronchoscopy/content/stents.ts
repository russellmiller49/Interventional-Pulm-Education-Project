import type { DecisionOption } from '@/features/procedure-course/course'

import { HIDDEN, type Pose, restPose } from '../airway/pose'
import type { LabStep } from './steps'

export const metalRest: Pose = { ...restPose, cam: -34, camLeft: 2, squeeze: 9 }

export const metalSteps: LabStep[] = [
  {
    id: 'measure',
    title: 'Measure the narrowing',
    short: 'Measure',
    seconds: 5,
    scope: 'The left main bronchus is a slit under normal mucosa. Beyond it the bronchi are open.',
    keys: [
      { at: 0, pose: { cam: -52 } },
      { at: 0.5, pose: { cam: -18 } },
      { at: 1, pose: { cam: -26 } },
    ],
    teach: [
      'Debulk and dilate first. A stent is the last step, not the first.',
      'Measure the length of the narrowing, the width of healthy airway on both sides, and the distance to the carina and the upper lobe.',
    ],
  },
  {
    id: 'wire',
    title: 'Wire, then sheath',
    short: 'Wire and sheath',
    seconds: 6,
    scope: 'A soft wire runs well past the tumor. The closed stent follows over it.',
    keys: [
      { at: 0, pose: { wire: -20 } },
      { at: 0.4, pose: { wire: 58 } },
      { at: 0.42, pose: { sheath: -26, stent: 0 } },
      { at: 1, pose: { sheath: 23 } },
    ],
    teach: [
      'Pass the wire under vision, well beyond the lesion.',
      'Line up the far marker so that the stent will end at least 5 mm past the tumor.',
    ],
  },
  {
    id: 'release',
    title: 'Release from the far end',
    short: 'Release',
    seconds: 9,
    scope: 'The far end opens first. Keep watching the near edge while the sheath comes back.',
    keys: [
      { at: 0, pose: { stent: 1 } },
      { at: 0.5, pose: { sheath: 0, squeeze: 7 } },
      { at: 0.92, pose: { sheath: -34, squeeze: 2.6 } },
      { at: 1, pose: { cam: -34 } },
    ],
    teach: [
      'Draw the sheath back slowly. The stent opens from the far end toward you.',
      'You can still pull it toward you with forceps on the loop. You cannot push it deeper.',
    ],
  },
  {
    id: 'check',
    title: 'Check both ends',
    short: 'Check',
    seconds: 6,
    scope: 'Round lumen, covered mesh, near edge just below the carina, upper lobe still open.',
    keys: [
      { at: 0, pose: { sheath: HIDDEN, wire: 58 } },
      { at: 0.2, pose: { wire: HIDDEN } },
      { at: 0.6, pose: { cam: 14, squeeze: 1.6 } },
      { at: 1, pose: { cam: -30 } },
    ],
    teach: [
      'Both ends must lie beyond the lesion, and no open lobe may sit behind the cover.',
      'Dilate with a balloon only if the stent stays narrow.',
    ],
  },
]

export const siliconeRest: Pose = {
  ...restPose,
  cam: -48,
  camLeft: 2.4,
  barrel: -40,
  squeeze: 9,
  grow: 0.9,
}

export const siliconeSteps: LabStep[] = [
  {
    id: 'dilate',
    title: 'Dilate with the barrel',
    short: 'Dilate',
    seconds: 6,
    scope: 'The barrel itself opens the narrowing and measures it.',
    keys: [
      { at: 0.1, pose: { barrel: -34 } },
      { at: 0.85, pose: { barrel: 27, squeeze: 2.6, cam: -4 } },
      { at: 1, pose: { barrel: 27 } },
    ],
    teach: [
      'A silicone stent needs a rigid bronchoscope.',
      'Choose the diameter from the largest barrel that passed after dilation.',
    ],
  },
  {
    id: 'push',
    title: 'Push it slightly too far',
    short: 'Push out',
    seconds: 7,
    scope: 'The folded stent leaves the barrel and springs open just past the narrowing.',
    keys: [
      { at: 0, pose: { stent: 1, slip: -62, cam: -120 } },
      { at: 0.4, pose: { slip: 9 } },
      { at: 0.9, pose: { barrel: -34, cam: -46, squeeze: 1.6 } },
    ],
    teach: [
      'Load the folded stent, put the tip of the barrel at the far end of the lesion and push.',
      'Aim a little deep. Pulling a silicone stent back is easy; pushing it deeper seldom works.',
    ],
  },
  {
    id: 'seat',
    title: 'Pull it into place',
    short: 'Seat',
    seconds: 7,
    scope: 'Forceps hold the near rim and turn it as the stent is drawn back.',
    keys: [
      { at: 0, pose: { tool: -44, jaws: 1, reach: 2 } },
      { at: 0.3, pose: { tool: -20, reach: 6 } },
      { at: 0.4, pose: { jaws: 0 } },
      { at: 0.85, pose: { tool: -29, slip: 0 } },
      { at: 0.9, pose: { jaws: 1 } },
      { at: 1, pose: { tool: -46, reach: 0 } },
    ],
    teach: [
      'Grasp the near rim and bring the stent up until it bridges the lesion.',
      'Open any fold by turning it, with the forceps, a balloon or the barrel.',
    ],
  },
  {
    id: 'look',
    title: 'Look through it',
    short: 'Look',
    seconds: 5,
    scope: 'A smooth pale tube. The studs on the outside grip the wall between the rings.',
    keys: [
      { at: 0, pose: { tool: HIDDEN } },
      { at: 0.7, pose: { cam: -28, camLeft: 0, barrel: -44 } },
      { at: 1, pose: { cam: -17 } },
    ],
    teach: [
      'Check both ends and clear the bronchi beyond.',
      'If the stent would cover an open lobe, cut a side hole before you load it.',
    ],
  },
]

export const yRest: Pose = { ...restPose, cam: -50, camLeft: 2.4, barrel: -34, squeeze: 7 }

export const ySteps: LabStep[] = [
  {
    id: 'reach',
    title: 'Barrel to just above the carina',
    short: 'Barrel down',
    seconds: 5,
    scope: 'Tumor beside the carina narrows the lower trachea and the left main bronchus.',
    keys: [
      { at: 0, pose: { barrel: -44 } },
      { at: 0.9, pose: { barrel: -14, squeeze: 3.5, cam: -26 } },
    ],
    teach: [
      'A tube stent cannot sit on the carina. When disease crosses it, use a Y stent.',
      'Measure the trachea and both main bronchi, and trim the limbs so that no open lobe is covered.',
    ],
  },
  {
    id: 'lower',
    title: 'Push the limbs over the carina',
    short: 'Seat the Y',
    seconds: 8,
    scope: 'The limbs leave the barrel, spread, and straddle the carina.',
    keys: [
      { at: 0, pose: { stent: 1, slip: -88, cam: -118, tool: -112, jaws: 0 } },
      { at: 0.7, pose: { slip: -8, tool: -26, squeeze: 2 } },
      { at: 1, pose: { slip: 0, tool: -20, barrel: -46, cam: -62 } },
    ],
    teach: [
      'Forceps hold the stent at its fork. Push until the fork meets the carina.',
      'The other way: put both limbs into one bronchus and draw back until the short limb springs into the other.',
    ],
  },
  {
    id: 'confirm',
    title: 'Look down both limbs',
    short: 'Look',
    seconds: 5,
    scope: 'The fork rides on the carina and holds the stent in place.',
    keys: [
      { at: 0.2, pose: { tool: -60, jaws: 1 } },
      { at: 0.3, pose: { tool: HIDDEN } },
      { at: 1, pose: { cam: -17, camLeft: 0 } },
    ],
    teach: [
      'Suction both sides, then check that every open lobe is still open.',
      'If it sits too high, take it out, load it again and repeat. Do not hammer it down.',
    ],
  },
]

export const lesionLength = 24
export const airwayDiameter = 12.4

/** What a stent of this size does in the airway shown. */
export function judgeStent(length: number, diameter: number) {
  const overhang = (length - lesionLength) / 2
  const ratio = diameter / airwayDiameter
  const ends =
    overhang < 5
      ? {
          good: false,
          text:
            overhang <= 0
              ? 'Too short: tumor stands free at both ends.'
              : `Too short: only ${Math.round(overhang)} mm of cover at each end. Tumor will grow over the edge.`,
        }
      : overhang > 9
        ? {
            good: false,
            text: 'Too long: the far end crosses the upper lobe, and the extra length holds mucus.',
          }
        : { good: true, text: `${Math.round(overhang)} mm of cover beyond each end of the tumor.` }
  const fit =
    ratio < 0.8
      ? {
          good: false,
          text: 'Loose: under 80% of the airway. In one series of silicone stents, 15% this loose migrated.',
        }
      : ratio > 1.1
        ? {
            good: false,
            text: 'Too wide for this airway: it cannot open fully, so it folds and presses on the wall.',
          }
        : {
            good: true,
            text:
              ratio > 1
                ? `${Math.round(ratio * 100)}% of the airway: it grips well, and presses harder on the wall.`
                : `${Math.round(ratio * 100)}% of the airway: it touches the wall all around, and can open fully.`,
          }
  return { ends, fit, ratio, overhang }
}

export const stentCheck: { prompt: string; options: DecisionOption[]; answer: number } = {
  prompt:
    'You have cleared a squamous cancer from the right main bronchus. The lumen is 85% open, the wall holds, and no cancer treatment has been given yet. What next?',
  options: [
    {
      text: 'A silicone stent, to keep the tumor from growing back',
      why: 'A randomized trial enrolled 78 of the 340 patients it planned. Survival was the same. Breathlessness stayed better for longer with a stent. In patients who had not yet had cancer treatment, though, it did not lower the rate of re-obstruction.',
    },
    {
      text: 'A fully covered metal stent before discharge',
      why: 'The airway already stays open. A stent would add mucus, infection and granulation without a gain.',
    },
    {
      text: 'No stent. Start cancer treatment and look again if symptoms return',
      why: 'The lumen is open and the wall is sound, and treatment still has its best chance to work. A stent has more to offer once first treatment has failed.',
    },
    {
      text: 'Photodynamic therapy to the base this week',
      why: 'It would cause slough in an airway that is already open and add weeks of light precautions before treatment starts.',
    },
  ],
  answer: 2,
}
