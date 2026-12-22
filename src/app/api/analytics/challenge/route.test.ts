/** @jest-environment node */
import { supabaseServer } from '@/lib/supabase/server'
import { supabaseAdmin } from '@/lib/supabase/admin'
import { SITE_USER_AGREEMENT_VERSION } from '@/lib/site-auth/user-agreement'
import { POST } from './route'
jest.mock('@/lib/supabase/server', () => ({ supabaseServer: jest.fn() }))
jest.mock('@/lib/supabase/admin', () => ({ supabaseAdmin: { from: jest.fn() } }))
const valid = { challenge: 'name-the-tracing', action: 'explanation' }
const payload = (body: unknown) =>
  new Request('http://localhost/api/analytics/challenge', {
    method: 'POST',
    body: JSON.stringify(body),
  })
const upsert = jest.fn()
const saved = process.env.QUICK_CHALLENGES_START
beforeEach(() => {
  jest.clearAllMocks()
  process.env.QUICK_CHALLENGES_START = new Date().toISOString().slice(0, 10)
  upsert.mockResolvedValue({ error: null })
  ;(supabaseAdmin!.from as jest.Mock).mockReturnValue({ upsert })
})
afterEach(() => {
  if (saved === undefined) delete process.env.QUICK_CHALLENGES_START
  else process.env.QUICK_CHALLENGES_START = saved
})
function mockAccount(verified = true, registered = true) {
  const profile = {
    onboarding_completed_at: 'yes',
    agreement_accepted_at: 'yes',
    agreement_version: SITE_USER_AGREEMENT_VERSION,
    performance_research_consent: registered,
  }
  const account = {
    auth: {
      getUser: () => ({
        data: { user: { id: 'learner', email_confirmed_at: verified ? 'yes' : null } },
      }),
    },
    from: () => ({ select: () => ({ eq: () => ({ maybeSingle: () => ({ data: profile }) }) }) }),
  }
  ;(supabaseServer as jest.Mock).mockResolvedValue(account)
}
it.each([
  { ...valid, answer: 'a' },
  { ...valid, user_id: 'test' },
  { ...valid, action: 'hint' },
  { ...valid, correct: false },
])('rejects extra or invalid values', async (body) => {
  expect((await POST(payload(body))).status).toBe(400)
  expect(upsert).not.toHaveBeenCalled()
})
it('requires a verified registered account and an available challenge', async () => {
  mockAccount(false)
  expect((await POST(payload(valid))).status).toBe(403)
  mockAccount(true, false)
  expect((await POST(payload(valid))).status).toBe(403)
  expect((await POST(payload({ ...valid, challenge: 'unknown' }))).status).toBe(404)
  expect(upsert).not.toHaveBeenCalled()
})
it('records only the daily signal and surfaces failed writes', async () => {
  mockAccount()
  expect((await POST(payload(valid))).status).toBe(204)
  expect(supabaseAdmin!.from).toHaveBeenCalledWith('site_challenge_activity')
  expect(upsert).toHaveBeenCalledWith(
    { ...valid, user_id: 'learner', activity_date: process.env.QUICK_CHALLENGES_START },
    expect.objectContaining({ ignoreDuplicates: true }),
  )
  upsert.mockResolvedValueOnce({ error: { code: 'unavailable' } })
  const warning = jest.spyOn(console, 'warn').mockImplementation(() => {})
  try {
    expect((await POST(payload(valid))).status).toBe(503)
    expect(warning).toHaveBeenCalled()
  } finally {
    warning.mockRestore()
  }
})
