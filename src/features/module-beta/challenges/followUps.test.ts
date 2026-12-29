import { catalogEntryById } from '@/features/lms/catalog/modules'

import { challengeBySlug, challenges } from './catalog'
import { challengeFollowUps } from './followUps'

describe('where a quick challenge leads', () => {
  it.each(challenges.map((item) => [item.slug, item] as const))('%s', (slug, item) => {
    const followUp = challengeFollowUps[slug]
    expect(followUp.modules.length).toBeGreaterThan(0)
    const ids = followUp.modules.map((entry) => entry.id)
    expect(new Set(ids).size).toBe(ids.length)
    // The module it comes from is offered as its lesson, so a follow-up goes somewhere else.
    expect(ids).not.toContain(item.moduleId)
    for (const entry of followUp.modules) {
      expect({ id: entry.id, known: Boolean(catalogEntryById(entry.id)) }).toEqual({
        id: entry.id,
        known: true,
      })
      expect(entry.why).not.toBe('')
    }
    expect(followUp.next).not.toBe(slug)
    expect(challengeBySlug(followUp.next)).toBeDefined()
  })
})
