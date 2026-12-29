import type { DecisionOption } from '@/features/procedure-course/course'

import type { LayerId } from '../tissue/thermal'

export type HeatId = 'cautery' | 'argon' | 'ndyag'

export const heatTools: Record<HeatId, { label: string; start: number; teach: string }> = {
  cautery: {
    label: 'Contact cautery',
    start: 30,
    teach:
      'Depth follows time. At 30 W, necrosis reached 0.2 mm at 1 second, 0.4 mm at 2, 0.9 mm at 3 and 1.9 mm at 5, with damaged cartilage from 3 seconds on. Use a snare for a stalk, a knife for a web, a probe for a small base.',
  },
  argon: {
    label: 'Argon plasma',
    start: 30,
    teach:
      'Hold the tip 1 to 5 mm from the tissue. The arc jumps to the nearest wet tissue and leaves it once it is dry, so it coagulates 1 to 3 mm and stops. That makes it a tool for oozing surfaces, not for bulk. Use 20 to 40 W and less than 1 L/min of gas.',
  },
  ndyag: {
    label: 'Nd:YAG laser',
    start: 40,
    teach:
      'Light scatters 5 to 15 mm into pale tissue. It stops bleeding deep in a tumor, and it can kill tissue you cannot see. Keep the fiber about 1 cm away and move after each pulse.',
  },
}

const names: Record<LayerId, string> = {
  tumor: 'tumor',
  mucosa: 'mucosa',
  cartilage: 'cartilage',
  outside: 'the fat outside the airway',
  artery: 'the wall of the artery',
  blood: 'the artery',
}

export function verdict({
  tool,
  depth,
  layer,
  popped,
  tumor,
  onTime,
}: {
  tool: HeatId
  depth: number
  layer: LayerId
  popped: boolean
  tumor: number
  onTime: number
}): { text: string; tone: 'plain' | 'good' | 'bad' } {
  if (onTime === 0)
    return { text: 'Hold the pedal. Tissue above the yellow line dies.', tone: 'plain' }
  if (depth < 0.1) return { text: 'The tissue is warming. Nothing has died yet.', tone: 'plain' }
  if (popped)
    return {
      text: 'Steam trapped under the surface has burst: the popcorn effect. It throws tissue and can tear a vessel. Shorter pulses, and move the beam.',
      tone: 'bad',
    }
  if (layer === 'artery' || layer === 'blood')
    return {
      text: `Dead tissue reaches ${names[layer]}. Bleeding from here can come days later and cannot be held through the scope.`,
      tone: 'bad',
    }
  if (layer === 'outside')
    return {
      text: 'The whole wall is dead. Slough can leave a hole, and the ring no longer holds the airway open.',
      tone: 'bad',
    }
  if (layer === 'cartilage')
    return {
      text: 'Cartilage is injured. It heals badly: weeks later the airway narrows or collapses here.',
      tone: 'bad',
    }
  if (layer === 'mucosa')
    return tumor > 0
      ? {
          text: 'The whole thickness of the tumor is coagulated and the cartilage is spared. Stop here.',
          tone: 'good',
        }
      : {
          text:
            tool === 'argon'
              ? 'A thin coagulated layer: enough for an oozing surface.'
              : 'Only mucosa is dead. It grows back without a scar.',
          tone: 'good',
        }
  return {
    text: 'All of the dead tissue is tumor. Take it away with forceps before you treat the next layer.',
    tone: 'good',
  }
}

export const heatCheck: { prompt: string; options: DecisionOption[]; answer: number } = {
  prompt:
    'The base of a cored tracheal tumor oozes from a broad flat surface. The oxygen is at 35% and the field is clear. Which heat fits best?',
  options: [
    {
      text: 'Argon plasma, painted over the surface in short bursts',
      why: 'It covers a wide area without contact, seeks out wet tissue and stays shallow, so the wall under the tumor is spared.',
    },
    {
      text: 'Nd:YAG laser at 40 W, aimed straight at the base',
      why: 'The beam would run into the wall. With the tumor gone, its 5 to 15 mm of reach ends in cartilage and vessels.',
    },
    {
      text: 'A contact probe held for 5 seconds on each spot',
      why: 'Five seconds at 30 W reached 1.9 mm and damaged cartilage. The probe also sticks and pulls the clot off.',
    },
    {
      text: 'A cautery snare tightened around the base',
      why: 'A snare needs a stalk. There is nothing here to close it around.',
    },
  ],
  answer: 0,
}
