import { type LayerId, layerAt } from '@/features/therapeutic-bronchoscopy/tissue/thermal'

export interface Said {
  text: string
  tone: 'plain' | 'good' | 'bad'
}
export interface Finding {
  onTime: number
  /** Deepest dead tissue and deepest crater, from the first surface, mm. */
  depth: number
  crater: number
  /** Share of the treated surface that is black. */
  char: number
  popped: boolean
  tumor: number
}
const deeper: Partial<Record<LayerId, Said>> = {
  artery: {
    text: 'Dead tissue reaches the wall of the artery. It can open days later, and no bronchoscope holds that bleeding.',
    tone: 'bad',
  },
  outside: {
    text: 'The whole wall is dead. When the slough falls away it can leave a hole.',
    tone: 'bad',
  },
  cartilage: {
    text: 'The cartilage is burned. It heals badly, and weeks later the airway narrows or collapses here.',
    tone: 'bad',
  },
}
deeper.blood = deeper.artery

/** What a laser has done to tumor on the wall. The worst finding speaks first. */
export function laserVerdict({ onTime, depth, crater, char, popped, tumor }: Finding): Said {
  if (onTime === 0)
    return { text: 'Hold the pedal. Tissue above the yellow line dies.', tone: 'plain' }
  if (popped)
    return {
      text: 'Steam trapped below the surface has burst: the popcorn effect. It throws tissue and can tear a vessel. Move the beam sooner.',
      tone: 'bad',
    }
  const wall = depth > 0.1 ? deeper[layerAt(depth - 0.05, tumor)] : undefined
  if (wall) return wall
  if (depth < 0.1) return { text: 'Warm, and still alive.', tone: 'plain' }
  if (crater > 0.4)
    return {
      text: `Vaporizing. The crater is ${crater.toFixed(1)} mm deep, with ${(depth - crater).toFixed(1)} mm of dead tissue under it.`,
      tone: 'plain',
    }
  if (char > 0.3)
    return {
      text: 'The surface is charring. Char takes up the beam, so depth stops growing while the surface gets hotter. Char also burns.',
      tone: 'bad',
    }
  return {
    text: `Coagulated ${depth.toFixed(1)} mm deep, with the surface intact.`,
    tone: 'good',
  }
}

/** What an argon beam has done, and where the gas has gone. */
export function argonVerdict(
  { onTime, depth, char, tumor, longest }: Finding & { longest: number },
  {
    gas,
    idle,
    dry,
    lit,
  }: { gas: number; idle: 'far' | 'touching' | 'dry' | null; dry: boolean; lit: boolean },
): Said {
  if (lit && idle === 'touching')
    return {
      text: 'The tip is on the tissue. Gas goes into the wall, and from there into a vein. Let go and draw back.',
      tone: 'bad',
    }
  if (lit && idle === 'far')
    return {
      text: 'Gas flows, but no plasma forms: the tip is too far away. Come closer, without touching.',
      tone: 'plain',
    }
  if (gas > 0)
    return {
      text: 'Argon is in the wall. That can happen at any flow once the tip touches.',
      tone: 'bad',
    }
  if (onTime === 0)
    return { text: 'The surface oozes. Hold the pedal and paint it dry.', tone: 'plain' }
  const wall = depth > 0.1 ? deeper[layerAt(depth - 0.05, tumor)] : undefined
  if (wall) return wall
  if (char > 0.3)
    return { text: 'The surface is charring. Move faster, or use shorter bursts.', tone: 'bad' }
  if (longest > 3.2)
    return {
      text: 'That burst was longer than 3 seconds. Stop, clear the smoke, look, then go again.',
      tone: 'bad',
    }
  if (dry)
    return {
      text: `Dry, with ${depth.toFixed(1)} mm of dead tissue at the deepest point.`,
      tone: 'good',
    }
  return { text: 'The beam jumps to tissue that still conducts. Keep moving.', tone: 'plain' }
}

/** What a contact electrode has done to tissue on the wall. */
export function contactVerdict({ onTime, depth, crater, char, tumor }: Finding): Said {
  if (onTime === 0) return { text: 'Touch the tissue, then hold the pedal.', tone: 'plain' }
  const wall = depth > 0.1 ? deeper[layerAt(depth - 0.05, tumor)] : undefined
  if (wall) return wall
  if (depth < 0.1) return { text: 'Warm, and still alive.', tone: 'plain' }
  if (crater > 0.4)
    return {
      text: `Cut ${crater.toFixed(1)} mm deep, with ${Math.max(0, depth - crater).toFixed(1)} mm of dead tissue along it.`,
      tone: 'plain',
    }
  if (char > 0.3)
    return {
      text: 'The surface is black and dry. Current now has to spark to get in, the electrode sticks, and lifting it reopens the vessel.',
      tone: 'bad',
    }
  return {
    text: `White and dry, ${depth.toFixed(1)} mm deep. Lift, look, and move on.`,
    tone: 'good',
  }
}
