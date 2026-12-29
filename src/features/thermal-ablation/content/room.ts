import type { DecisionOption } from '@/features/procedure-course/course'

export type Energy = 'laser' | 'current'
export type ItemId =
  | 'oxygen'
  | 'operator'
  | 'nurse'
  | 'eyes'
  | 'window'
  | 'door'
  | 'console'
  | 'saline'
  | 'suction'
  | 'pad'
  | 'cable'
  | 'tube'
  | 'device'

export interface RoomItem {
  id: ItemId
  name: string
  /** Something is wrong until it is fixed. */
  unsafe: boolean
  /** Said when it is picked. */
  text: string
}

/** What stands in the room, by the energy that will be used. */
export const room: Record<Energy, RoomItem[]> = {
  laser: [
    {
      id: 'oxygen',
      name: 'Oxygen reading',
      unsafe: true,
      text: 'It read 60%. Now both numbers, inspired and expired, are at 40% or below, and anesthesia will say so before each series.',
    },
    {
      id: 'operator',
      name: 'Operator’s goggles',
      unsafe: true,
      text: 'They were marked for 532 nm. This laser is 1,064 nm. Goggles protect only at the wavelength printed on them, however dark they look.',
    },
    {
      id: 'nurse',
      name: 'Nurse’s eyes',
      unsafe: true,
      text: 'No goggles. Light between 400 and 1,400 nm is focused by the eye onto the retina, and the damage is painless and permanent. Everyone in the room wears them.',
    },
    {
      id: 'eyes',
      name: 'Patient’s eyes',
      unsafe: true,
      text: 'Uncovered. Tape the lids shut and put on a shield rated for this wavelength. Dry gauze can burn.',
    },
    {
      id: 'window',
      name: 'Window',
      unsafe: true,
      text: 'This light passes through glass. The window now has a cover rated for the wavelength.',
    },
    {
      id: 'console',
      name: 'Laser console',
      unsafe: true,
      text: 'It was on READY with the fiber still inside the bronchoscope. It stays on STANDBY until you see the tip, at least 4 mm out, and call for it.',
    },
    {
      id: 'door',
      name: 'Door sign',
      unsafe: false,
      text: 'As it should be: the sign is lit, and spare goggles hang outside for anyone who has to come in.',
    },
    {
      id: 'saline',
      name: 'Saline',
      unsafe: false,
      text: 'As it should be: saline is open and within reach, for a fire.',
    },
    {
      id: 'suction',
      name: 'Suction',
      unsafe: false,
      text: 'As it should be: suction works. It clears smoke, which hides the target, harms the lungs and can burn.',
    },
  ],
  current: [
    {
      id: 'oxygen',
      name: 'Oxygen reading',
      unsafe: true,
      text: 'It read 60%. Cautery and argon light a fire as readily as a laser does. Now inspired and expired oxygen are both at 40% or below.',
    },
    {
      id: 'pad',
      name: 'Return pad',
      unsafe: true,
      text: 'One edge had lifted when the patient was turned. You put on a new pad: flat, on dry skin over muscle, long edge toward the chest.',
    },
    {
      id: 'cable',
      name: 'Cables',
      unsafe: true,
      text: 'The probe cable was wound around a metal clamp, next to the monitor cable. Current can pass through intact insulation into both. Now it runs alone.',
    },
    {
      id: 'device',
      name: 'Implanted defibrillator',
      unsafe: true,
      text: 'Its therapies were still on. They are off now, pacing is asynchronous if the patient depends on it, and an external defibrillator stands ready.',
    },
    {
      id: 'tube',
      name: 'Airway tube',
      unsafe: true,
      text: 'The probe tip was still inside the plastic tube, and plastic burns. Now the tip is well beyond its end, and the cuff holds saline.',
    },
    {
      id: 'operator',
      name: 'Operator’s glasses',
      unsafe: false,
      text: 'As it should be: cautery and argon need ordinary splash glasses, not laser goggles.',
    },
    {
      id: 'saline',
      name: 'Saline',
      unsafe: false,
      text: 'As it should be: saline is open and within reach, for a fire.',
    },
    {
      id: 'suction',
      name: 'Suction',
      unsafe: false,
      text: 'As it should be: suction works and clears smoke. It also dries the field, so the current goes where you aim.',
    },
    {
      id: 'door',
      name: 'Door sign',
      unsafe: false,
      text: 'As it should be: the laser sign is off. No laser is in use today.',
    },
  ],
}

export const roomCheck: { prompt: string; options: DecisionOption[]; answer: number } = {
  prompt:
    'Everything is set for an Nd:YAG laser. A colleague offers dark green goggles from the KTP laser next door: “They block more light than ours.” What do you say?',
  options: [
    {
      text: 'Fine, as long as they are darker than ours',
      why: 'How dark they look says nothing about a beam you cannot see.',
    },
    {
      text: 'No: goggles must carry the wavelength in use and its optical density',
      why: 'KTP goggles block green at 532 nm and may let 1,064 nm straight through to the retina.',
    },
    {
      text: 'Fine for the assistant, who stands behind the operator',
      why: 'A beam reflects from steel and leaves a broken fiber in any direction. Everyone in the room is inside the zone.',
    },
    {
      text: 'Nobody needs goggles once the beam is inside the bronchoscope',
      why: 'Fibers break, and light travels back up the scope and through the open barrel.',
    },
  ],
  answer: 1,
}
