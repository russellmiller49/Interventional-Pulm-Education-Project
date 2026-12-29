/** @jest-environment jsdom */
import { postSiteAnalytics } from './analytics'

const payload = { eventType: 'session_start', moduleId: 'fluoroview', routePath: '/en' } as const

it('reports account activity only from a browser that is signed in', () => {
  const fetchMock = jest.fn().mockResolvedValue({ ok: true })
  global.fetch = fetchMock
  postSiteAnalytics(payload)
  expect(fetchMock).not.toHaveBeenCalled()

  document.cookie = 'sb-project-auth-token.0=x'
  postSiteAnalytics(payload)
  expect(fetchMock).toHaveBeenCalledTimes(1)
  document.cookie = 'sb-project-auth-token.0=; expires=Thu, 01 Jan 1970 00:00:00 GMT'
})
