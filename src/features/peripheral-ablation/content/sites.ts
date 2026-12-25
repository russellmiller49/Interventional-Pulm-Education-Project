import type { SceneLabel } from '@/features/procedure-course/stage/label'

import type { SiteId } from '../engine/block'

interface SiteNote {
  name: string
  reading: string
  /** Width of the largest near artery, and its distance and that of the pleura at the standard size, mm. */
  vessel: number
  vesselGap: number
  pleuraGap: number
  labels: SceneLabel[]
}

export const siteNotes: Record<SiteId, SiteNote> = {
  clear: {
    name: 'Open lung',
    reading:
      'No large vessel inside the margin. The pleura is close enough for a long zone to reach. Any energy can cover this tumor.',
    vessel: 3.6,
    vesselGap: 7.3,
    pleuraGap: 10.4,
    labels: [{ text: 'Tumor', at: [-14, 4, 7], dx: -30, dy: 52 }],
  },
  vessel: {
    name: 'Beside an artery',
    reading:
      'A 4 mm branch artery runs behind the tumor, inside the margin. Expect the thin side there, and weigh a late bleed before you choose heat. Radiofrequency will need more time.',
    vessel: 4,
    vesselGap: 2.8,
    pleuraGap: 24.6,
    labels: [{ text: 'Tumor', at: [-7, 9, 8], dx: -64, dy: 40 }],
  },
  pleura: {
    name: 'On the pleura',
    reading:
      'The zone must take in the pleura: pain, effusion, and a cavity that can open into the pleural space. Radiation or a percutaneous freeze may suit better.',
    vessel: 3,
    vesselGap: 9,
    pleuraGap: 0,
    labels: [
      { text: 'Tumor', at: [-22, 14, 9], dx: 70, dy: -24 },
      { text: 'Pleura', at: [-33, -2, 6], dx: -26, dy: 44 },
    ],
  },
  central: {
    name: 'Central',
    reading:
      'A segmental artery and bronchus lie 2 to 3 mm away. Heat here risks late bleeding into the airway. Radiation planning comes first; pulsed field only in a trial.',
    vessel: 4.3,
    vesselGap: 2.5,
    pleuraGap: 38.3,
    labels: [{ text: 'Tumor', at: [8, 19, 3], dx: -60, dy: 34 }],
  },
}
