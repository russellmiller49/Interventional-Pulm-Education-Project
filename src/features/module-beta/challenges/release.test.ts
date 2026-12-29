import { challenges } from './catalog'

function load(stage: string, released: string[]) {
  jest.resetModules()
  jest.doMock('../../../../config/public-challenges.json', () => ({ released }))
  jest.doMock('@/features/site-interface/stage', () => ({ SITE_INTERFACE_STAGE: stage }))
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const release = require('./release') as typeof import('./release')
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const server = require('./public.server') as typeof import('./public.server')
  return { ...release, ...server }
}

const [first, second] = challenges

it('offers only the released challenges once the interface is live', () => {
  const live = load('live', [first.slug])
  expect(live.getPublicChallenges('').map(({ slug }) => slug)).toEqual([first.slug])
  expect(live.getPublicChallenge(second.slug)).toBeUndefined()
  expect(load('live', []).areChallengesListed).toBe(false)
})

it('shows all of them in the preview, and says which are released', () => {
  const preview = load('preview', [first.slug])
  expect(preview.listedChallenges).toHaveLength(challenges.length)
  expect(preview.isChallengeReleased(first.slug)).toBe(true)
  expect(preview.isChallengeReleased(second.slug)).toBe(false)
})

it('takes a withdrawn challenge down at once', () => {
  const live = load('live', [first.slug, second.slug])
  expect(live.getPublicChallenges(` ${first.slug} `).map(({ slug }) => slug)).toEqual([second.slug])
})
