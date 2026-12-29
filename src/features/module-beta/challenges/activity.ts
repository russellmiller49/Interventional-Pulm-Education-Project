import { feedbackMode } from '../config'
import type { Challenge } from './catalog'

export const actions = ['open', 'explanation', 'another', 'lesson'] as const
export type Action = (typeof actions)[number]

export function trackChallenge(item: Challenge, action: Action) {
  if (feedbackMode() === 'owner-local') return
  void fetch('/api/analytics/challenge', {
    method: 'POST',
    credentials: 'same-origin',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ challenge: item.slug, action }),
    keepalive: true,
  })
    .then((response) => {
      if (!response.ok) console.warn('Challenge activity was not saved', response.status)
    })
    .catch(() => console.warn('Challenge activity was not saved'))
}
