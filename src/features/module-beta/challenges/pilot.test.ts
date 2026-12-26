import { resolveSiteModuleId } from '@/lib/site-auth/access'
import { isFeedbackPageContext } from '../schema'
import { challengePath, challengeReturn, challenges, libraryPath } from './catalog'
import { dayMs, pilot, pilotStart } from './pilot'
import { participation, type Activity } from './report'

const start = Date.UTC(2026, 0, 1)
const day = (n: number) => new Date(start + n * dayMs).toISOString()
it('starts only with a real date, keeps links stable and never substitutes a withdrawn feature', () => {
  expect(pilotStart('2026-02-30')).toBeNull()
  expect(pilotStart('2026-01-01')).toBe(start)
  expect(pilot(start, null)).toBeNull()
  expect(pilot(start - 1, start)).toBeNull()
  challenges.forEach((item, i) => {
    expect(pilot(start + 7 * i * dayMs, start, '')?.featured).toBe(item)
    expect(pilot(start + 7 * (i + 1) * dayMs - 1, start, '')?.featured).toBe(item)
  })
  const afterRotation = start + 7 * challenges.length * dayMs
  expect(pilot(afterRotation, start, '')?.featured).toBeUndefined()
  expect(pilot(afterRotation, start, '')?.available).toEqual(challenges)
  const withdrawn = pilot(start, start, challenges[0].slug)
  expect(withdrawn?.featured).toBeUndefined()
  expect(withdrawn?.available).toHaveLength(challenges.length - 1)
})

it.each(challenges)(
  'only maps the known panel for $slug to feedback, never to course progress',
  (item) => {
    const path = '/es' + challengePath(item)
    expect(challengeReturn(path + '?token=secret')).toBe(path)
    expect(challengeReturn('//example.org' + path)).toBe('')
    expect(challengeReturn(libraryPath + '/unknown')).toBe('')
    expect(challengeReturn(path + '/panel')).toBe('')
    expect(isFeedbackPageContext(item.moduleId, path)).toBe(false)
    expect(isFeedbackPageContext(item.moduleId, path + '/panel?case=second')).toBe(true)
    expect(isFeedbackPageContext(item.moduleId, path + '/panel/wrong')).toBe(false)
    expect(
      isFeedbackPageContext(challenges.find((c) => c !== item)!.moduleId, path + '/panel'),
    ).toBe(false)
    expect(resolveSiteModuleId(path)).toBeNull()
    expect(resolveSiteModuleId(path + '/panel')).toBeNull()
  },
)

it('deduplicates reach across formats and limits returns to different cases in later weeks', () => {
  const session = (user_id: string, n: number, route = 'learn') => ({
    user_id,
    started_at: day(n),
    module_id: 'ebus-guided',
    route_path: '/zh-CN/ebus-guided/' + route,
  })
  const event = (
    user_id: string,
    n: number,
    i = 0,
    action: Activity['action'] = 'explanation',
  ) => ({ user_id, activity_date: day(n).slice(0, 10), challenge: challenges[i].slug, action })
  const result = participation(
    start,
    [
      session('a', -28),
      session('a', 2),
      session('a', 2),
      session('b', 0, 'practice'),
      session('c', 28),
      session('old', -29),
      session('admin', 1),
      session('staff', 1, 'assess'),
      session('other', 1, ''),
    ],
    [
      event('a', 1),
      event('a', 1),
      event('a', 7, 1),
      event('a', 8, 1),
      event('c', 0),
      event('c', 6, 1),
      event('d', 21),
      event('d', 28, 1),
      event('admin', 1),
      event('tester', 1),
      event('a', 0, 0, 'open'),
      event('e', 2, 0, 'open'),
      event('a', 2, 0, 'another'),
      event('a', 1, 0, 'lesson'),
    ],
    new Set(['admin', 'tester']),
  )
  expect(result).toEqual({
    courses: 2,
    explained: 3,
    overlap: 1,
    reach: 4,
    previous: 1,
    newReach: 2,
    opened: 2,
    another: 1,
    lesson: 1,
    eligible: 2,
    returned: 1,
  })
})
