import type { Bite } from '../engine/session'

export interface Verdict {
  good: boolean
  title: string
  text: string
}

/** What a biopsy was taken over, and whether that was a sound place. */
export function judgeBite({ part, overRib, bundle, lesion, place }: Bite): Verdict {
  if (part === 'lung')
    return {
      good: false,
      title: 'Lung',
      text: 'Never routinely: this is how a lasting air leak starts.',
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
  return {
    good: true,
    title: place.name,
    text: lesion
      ? 'Abnormal pleura with bone behind it. Lift and peel, and include the fat beneath.'
      : 'A safe site. The pleura here looks inflamed only, so take deposits too if there are any.',
  }
}
