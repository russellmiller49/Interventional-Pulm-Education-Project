import type { DecisionOption } from '@/features/procedure-course/course'

export const tools = [
  { id: 'laser', label: 'Nd:YAG laser' },
  { id: 'snare', label: 'Hot snare' },
  { id: 'probe', label: 'Probe or knife' },
  { id: 'argon', label: 'Argon plasma' },
  { id: 'cold', label: 'No heat' },
] as const
export type ToolId = (typeof tools)[number]['id']

export type Grade = 'best' | 'works' | 'no'
export interface Lesion {
  id: string
  title: string
  facts: string
  verdicts: Record<ToolId, { grade: Grade; text: string }>
}

export const lesions = [
  {
    id: 'stalk',
    title: 'Round tumor on a stalk',
    facts: 'Mid trachea. The tumor swings when you touch it. Oxygen 30%.',
    verdicts: {
      snare: {
        grade: 'best',
        text: 'The loop cuts the stalk in seconds and the tumor comes out in one piece. Then treat what is left of the base.',
      },
      laser: {
        grade: 'works',
        text: 'A few pulses along the airway cut the stalk. The snare is quicker and aims nothing at the wall.',
      },
      probe: {
        grade: 'works',
        text: 'A knife can cut a thin stalk, but its far side is out of sight. The loop reaches around it.',
      },
      argon: {
        grade: 'no',
        text: 'Argon dries a surface a few millimeters deep. It does not take off a tumor of this size.',
      },
      cold: {
        grade: 'works',
        text: 'A cryoprobe can freeze it and pull it off. Expect more bleeding from the stalk.',
      },
    },
  },
  {
    id: 'bulk',
    title: 'Broad tumor that bleeds on touch',
    facts: 'Mid trachea, 70% closed, wide base. Rigid barrel in place. Oxygen 30%.',
    verdicts: {
      laser: {
        grade: 'best',
        text: 'It coagulates deep into the bulk before you touch it: pulses of up to 1 second, 1 cm away, along the airway. Then core out the dead tumor with the barrel.',
      },
      snare: {
        grade: 'no',
        text: 'The base is as wide as the tumor, so the loop has nothing to close on.',
      },
      probe: {
        grade: 'works',
        text: 'It works patch by patch, a millimeter or two for each touch. That is slow in a tumor this large.',
      },
      argon: {
        grade: 'works',
        text: 'Good for drying the surface first and the bed afterwards. Too shallow to open the trachea alone.',
      },
      cold: {
        grade: 'works',
        text: 'The barrel or a cryoprobe takes this tumor out fast, but one that bleeds on touch is better coagulated first.',
      },
    },
  },
  {
    id: 'ooze',
    title: 'Tumor bed that oozes all over',
    facts: 'Right main bronchus after debulking. No single vessel. Oxygen 35%.',
    verdicts: {
      argon: {
        grade: 'best',
        text: 'The beam finds the wet spots by itself and leaves the dry ones. Tip off the wall, short bursts, always moving.',
      },
      laser: {
        grade: 'works',
        text: 'It closes one point at a time, and a film of blood takes up part of the beam and chars.',
      },
      probe: {
        grade: 'works',
        text: 'Fine for a single bleeding point. On a whole surface it sticks, and lifting it pulls the clot away.',
      },
      snare: { grade: 'no', text: 'There is nothing left to loop.' },
      cold: {
        grade: 'works',
        text: 'Pressure and cold saline come first, and they often end it. If the surface still oozes, take argon.',
      },
    },
  },
  {
    id: 'web',
    title: 'Thin web of scar',
    facts: 'Upper trachea, 3 mm long, cartilage sound. Oxygen 25%.',
    verdicts: {
      probe: {
        grade: 'best',
        text: 'A needle knife makes three short cuts, at 12, 3 and 9 o’clock. Then a gentle balloon. Leave the back wall alone.',
      },
      laser: {
        grade: 'works',
        text: 'It can make the same three cuts. Keep the beam along the airway, and leave healthy mucosa between the cuts.',
      },
      argon: {
        grade: 'no',
        text: 'It burns the whole ring instead of three lines, and a burned ring heals as a tighter one.',
      },
      snare: { grade: 'no', text: 'A web is flat and has no neck for the loop.' },
      cold: {
        grade: 'works',
        text: 'A balloon alone opens it, but the scar tears where it is weakest. Three cuts choose the place.',
      },
    },
  },
  {
    id: 'stent',
    title: 'Granulation at the end of a stent',
    facts: 'Covered metal stent in the left main bronchus. Oxygen 30%.',
    verdicts: {
      cold: {
        grade: 'best',
        text: 'Take it off with forceps, or freeze it. Neither harms the stent, and cold is less likely to bring the granulation back.',
      },
      laser: {
        grade: 'no',
        text: 'The cover of a metal stent is damaged even at 10 W, and it can burn.',
      },
      probe: {
        grade: 'no',
        text: 'The stent is metal. It carries current away from your tip and burns the wall somewhere else.',
      },
      argon: {
        grade: 'no',
        text: 'The arc jumps to the metal. It damages the cover, even in room air, and heat makes granulation grow.',
      },
      snare: {
        grade: 'no',
        text: 'A wire loop beside a metal stent: one touch and the current runs into the stent.',
      },
    },
  },
  {
    id: 'outside',
    title: 'Pressed shut from outside',
    facts: 'Left main bronchus. The mucosa is smooth and healthy. Oxygen 30%.',
    verdicts: {
      cold: {
        grade: 'best',
        text: 'Nothing in the lumen needs burning. A balloon and a stent hold the bronchus open.',
      },
      laser: {
        grade: 'no',
        text: 'The beam would go through a healthy wall to reach the tumor. This is an absolute contraindication.',
      },
      probe: {
        grade: 'no',
        text: 'What you would touch is healthy bronchus. The tumor lies behind it.',
      },
      argon: { grade: 'no', text: 'It would burn normal mucosa and open nothing.' },
      snare: { grade: 'no', text: 'Nothing stands in the lumen to loop.' },
    },
  },
  {
    id: 'oxygen',
    title: 'Tumor, and a patient who needs oxygen',
    facts: 'Mid trachea, 80% closed. Saturation falls below 85% on less than 60% oxygen.',
    verdicts: {
      cold: {
        grade: 'best',
        text: 'Core it out with the rigid barrel, or freeze it and pull. Both work at any oxygen. Once the airway is open, the need for oxygen falls.',
      },
      laser: {
        grade: 'no',
        text: 'At 60% oxygen one pulse can light the airway. The limit is 40%, inspired and expired.',
      },
      probe: {
        grade: 'no',
        text: 'A touch probe sparks too. The limit of 40% holds for every hot tool.',
      },
      argon: {
        grade: 'no',
        text: 'Argon does not smother a fire. It has lit airway fires, and the limit is the same 40%.',
      },
      snare: {
        grade: 'no',
        text: 'Current through a wire needs the same low oxygen as any other current.',
      },
    },
  },
  {
    id: 'artery',
    title: 'Ulcer against the pulmonary artery',
    facts: 'Left main bronchus. CT shows no fat between the tumor and the artery. Oxygen 30%.',
    verdicts: {
      cold: {
        grade: 'best',
        text: 'Take off only what stands in the lumen, with forceps, and cover the rest with a stent. No deep coring and no freezing into the wall.',
      },
      laser: {
        grade: 'no',
        text: 'It reaches several millimeters past what you see. The artery can open days later, when the dead wall falls away.',
      },
      probe: {
        grade: 'no',
        text: 'The wall is already an ulcer. A few seconds of current take what is left of it.',
      },
      argon: {
        grade: 'no',
        text: 'Shallow, but so is this wall: 1 to 3 mm at best, and tumor has eaten part of it.',
      },
      snare: { grade: 'no', text: 'A loop closed on an ulcer takes wall with it.' },
    },
  },
] as const satisfies readonly Lesion[]
export type LesionId = (typeof lesions)[number]['id']

export const chooseCheck: { prompt: string; options: DecisionOption[]; answer: number } = {
  prompt:
    'Tumor fills the right main bronchus. You see no lumen, but CT shows open bronchi beyond it. Oxygen is 30%, and a laser is ready. What is your first step?',
  options: [
    {
      text: 'Fire into the middle of the tumor until a hole appears',
      why: 'You do not know where the bronchus runs. The axis of the beam may point at the pulmonary artery.',
    },
    {
      text: 'Paint the surface with argon until it shrinks away from the wall',
      why: 'That dries the front millimeters. It does not show you where the lumen is.',
    },
    {
      text: 'Pass a thin suction catheter or a small bronchoscope beside the tumor, to find the lumen',
      why: 'Once you know the way the bronchus runs, you can keep heat parallel to it and stop at the wall.',
    },
    {
      text: 'Cancel: without a visible lumen no treatment is possible',
      why: 'Open bronchi beyond the tumor make this worth treating. The missing lumen is a reason to look for it first.',
    },
  ],
  answer: 2,
}
