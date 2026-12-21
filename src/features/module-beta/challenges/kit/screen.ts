import type { ScreenNeed } from '../catalog'

/** The narrowest viewport, in CSS pixels, each screen class was built for. */
export const screenMinimumPx: Record<ScreenNeed, number> = { phone: 0, tablet: 700, desktop: 1000 }

export const screenWords: Record<ScreenNeed, string> = {
  phone: 'Works on a phone',
  tablet: 'Tablet or computer',
  desktop: 'Computer',
}
