/** @jest-environment node */
import { canUseProgramTools } from '@/features/site-interface/stage'

/*
 * The program tools are "coming soon". The page says so; these check that the API does too, for a
 * signed-in account, whatever the page showed.
 */
const maybeSingle = jest.fn()
jest.mock('@/lib/supabase/server', () => {
  const query: Record<string, unknown> = { maybeSingle: () => maybeSingle() }
  for (const name of ['select', 'eq', 'or']) query[name] = () => query
  return {
    createSupabaseServer: async () => ({
      auth: { getUser: async () => ({ data: { user: { id: 'user-1' } }, error: null }) },
      from: () => query,
    }),
    supabaseServer: async () => ({
      auth: { getUser: async () => ({ data: { user: { id: 'user-1' } }, error: null }) },
      from: () => query,
    }),
  }
})
jest.mock('@/lib/supabase/admin', () => ({ createSupabaseAdmin: () => ({}), supabaseAdmin: {} }))

async function ask() {
  jest.resetModules()
  process.env.NEXT_PUBLIC_SUPABASE_URL = 'https://example.supabase.co'
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = 'test'
  const { withProgramTools } = await import('./context')
  const action = jest.fn().mockResolvedValue({ ok: true })
  const response = await withProgramTools(action)
  return { action, status: response.status, body: await response.json() }
}

it('turns an account away before the action runs', async () => {
  maybeSingle.mockResolvedValue({ data: null })
  const { action, status, body } = await ask()
  expect(status).toBe(403)
  expect(body.code).toBe('program-tools-not-open')
  expect(action).not.toHaveBeenCalled()
})

it('lets a site admin look at them', async () => {
  maybeSingle.mockResolvedValue({ data: { entitlement: 'site_admin' } })
  const { action, status } = await ask()
  expect(status).toBe(200)
  expect(action).toHaveBeenCalled()
})

it('opens to everyone else only when the setting says so', () => {
  expect(canUseProgramTools({ isAdmin: false }, 'coming-soon')).toBe(false)
  expect(canUseProgramTools({ isAdmin: false }, 'open')).toBe(true)
})
