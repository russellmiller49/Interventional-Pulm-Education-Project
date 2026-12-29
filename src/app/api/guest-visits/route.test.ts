/** @jest-environment node */
import { createSupabaseAdmin } from '@/lib/supabase/admin'

import { POST } from './route'

jest.mock('@/lib/supabase/admin', () => ({ createSupabaseAdmin: jest.fn() }))

const rpc = jest.fn()
const report = {
  visit: 'eed88a84-f45c-4bc9-af7a-35a5092ecde8',
  view: '0d1f3f2c-6d53-4a0c-8f5c-2b7f3e1f7a10',
  position: 1,
  page: 'tnm-9-staging',
  lesson: null,
  landing: 'tnm-9-staging',
  locale: 'en',
  interface: 'current',
  seconds: 12,
  interacted: true,
  origin: { source: 'linkedin', medium: null, campaign: null, referrer: 'linkedin' },
  events: [],
}

let client = 0

function post(payload: unknown = report, headers: Record<string, string> = {}) {
  client += 1
  return POST(
    new Request('https://example.test/api/guest-visits', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'User-Agent': 'Mozilla/5.0 (Macintosh) Safari/605',
        'X-Forwarded-For': `192.0.2.${client}`,
        ...headers,
      },
      body: JSON.stringify(payload),
    }),
  )
}

beforeEach(() => {
  rpc.mockReset().mockResolvedValue({ error: null })
  jest.mocked(createSupabaseAdmin).mockReturnValue({ rpc } as never)
})

it('stores the visit without the address it came from', async () => {
  expect((await post()).status).toBe(204)
  expect(rpc).toHaveBeenCalledTimes(1)
  expect(rpc).toHaveBeenCalledWith('record_guest_activity', {
    p_report: { ...report, kind: 'learning', group: 'public', malformed: 0, over_limit: 0 },
  })
  expect(JSON.stringify(rpc.mock.calls)).not.toContain('192.0.2.')
})

it.each([
  ['a signed-in learner', { Cookie: 'NEXT_LOCALE=en; sb-project-auth-token.0=x' }],
  ['a browser that asks not to be tracked', { DNT: '1' }],
  ['a browser with Global Privacy Control', { 'Sec-GPC': '1' }],
  ['a crawler', { 'User-Agent': 'Mozilla/5.0 (compatible; Googlebot/2.1)' }],
])('does not count %s', async (_visitor, headers) => {
  expect((await post(report, headers)).status).toBe(204)
  expect(rpc).not.toHaveBeenCalled()
})

it('counts a guest who only started to sign in', async () => {
  await post(report, { Cookie: 'sb-project-auth-token-code-verifier=x' })
  expect(rpc).toHaveBeenCalledTimes(1)
})

it('refuses other sites, other content and malformed reports', async () => {
  expect((await post(report, { 'Sec-Fetch-Site': 'cross-site' })).status).toBe(403)
  expect((await post(report, { 'Content-Type': 'text/plain' })).status).toBe(415)
  expect((await post({ ...report, page: 'admin' })).status).toBe(400)
  expect((await post({ ...report, padding: 'x'.repeat(4_000) })).status).toBe(400)
  expect(rpc).not.toHaveBeenCalled()
})

it('passes on how many reports were refused with the next one stored, once', async () => {
  await post()
  rpc.mockClear()
  await post({ ...report, page: 'admin' })
  // Not stored, so the number is kept for the next.
  rpc.mockResolvedValueOnce({ error: { code: '57014' } })
  jest.spyOn(console, 'error').mockImplementationOnce(() => undefined)
  await post()
  await post()
  await post()
  expect(rpc.mock.calls.map(([, { p_report }]) => p_report.malformed)).toEqual([1, 1, 0])
})

it('does not count a refused report from a browser that asks not to be tracked', async () => {
  expect((await post({ page: 'x' }, { 'Sec-GPC': '1' })).status).toBe(204)
  await post()
  expect(rpc.mock.calls.at(-1)?.[1].p_report.malformed).toBe(0)
})

it('carries on with the first version of the count until the new table exists', async () => {
  rpc.mockResolvedValueOnce({ error: { code: 'PGRST202' } })
  expect((await post()).status).toBe(204)
  expect(rpc).toHaveBeenLastCalledWith('record_guest_page_visit', {
    p_visit_id: report.visit,
    p_page: 'tnm-9-staging',
    p_locale: 'en',
    p_active_seconds: 12,
    p_interacted: true,
    p_referrer_host: null,
    p_campaign_source: 'linkedin',
    p_campaign_name: null,
  })
})

it('limits one address', async () => {
  const headers = { 'X-Forwarded-For': '198.51.100.7' }
  const statuses = []
  for (let index = 0; index < 241; index += 1) statuses.push((await post(report, headers)).status)
  expect(statuses.slice(0, 240).every((status) => status === 204)).toBe(true)
  expect(statuses[240]).toBe(429)
})

it('answers unavailable, and logs once, until a table exists', async () => {
  const log = jest.spyOn(console, 'error').mockImplementation(() => undefined)
  rpc.mockResolvedValue({ error: { code: 'PGRST202' } })
  expect((await post()).status).toBe(503)
  expect((await post()).status).toBe(503)
  expect(log).toHaveBeenCalledTimes(1)
  log.mockRestore()
})
