import type { Bite } from '../engine/session'

export interface Verdict {
  good: boolean
  title: string
  text: string
}

/** What a biopsy was taken over, and whether that was a sound place. */
export function judgeBite({
  part,
  overRib,
  bundle,
  lesion,
  place,
  nearSpine,
  plaque,
  mm,
}: Bite): Verdict {
  if (part === 'lung')
    return {
      good: false,
      title: 'Lung',
      text: 'Not as a routine: this is how a lasting air leak starts.',
    }
  if (part === 'diaphragm')
    return {
      good: false,
      title: 'Diaphragm',
      text: 'Thin, moving muscle with the liver behind it. Find the same disease on a rib.',
    }
  if (part === 'mediastinum')
    return {
      good: false,
      title: place.name,
      text: 'Heart, great vessels and nerves lie just under this pleura. Move to the chest wall.',
    }
  if (place.id === 'sympathetic')
    return {
      good: false,
      title: place.name,
      text: 'The chain lies on the rib heads beside the spine. A bite here risks Horner syndrome and the artery, which is uncovered this far back. Move out along the rib.',
    }
  if (place.id === 'internal-thoracic')
    return {
      good: false,
      title: place.name,
      text: 'An artery and vein run here behind the cartilages. Move back onto a rib on the lateral wall.',
    }
  if (plaque && !lesion)
    return {
      good: false,
      title: 'Plaque',
      text: 'Dense scar that gives no diagnosis. Take the red pleura beside it, over a rib.',
    }
  if (bundle < 5)
    return {
      good: false,
      title: 'Close to the intercostal vessels',
      text: 'Slide the closed forceps until you feel the hard face of a rib, away from its lower edge.',
    }
  if (!overRib)
    return {
      good: false,
      title: place.name,
      text: 'Soft tissue with vessels in it and no bone behind. Move up or down onto a rib.',
    }
  if (mm === 0)
    return {
      good: false,
      title: 'No tissue',
      text: 'The small forceps slid off: this pleura is thick and firm. Bite the edge of a deposit, or change to the rigid scope and its larger forceps.',
    }
  return {
    good: true,
    title: place.name,
    text: nearSpine
      ? 'Bone behind it, but within 6 cm of the spine, where the artery lies bare in the next space. Prefer a site farther out.'
      : lesion
        ? 'Abnormal pleura with bone behind it. Lift and peel, and include the fat beneath.'
        : 'A safe site. The pleura here looks inflamed only, so take deposits too if there are any.',
  }
}
