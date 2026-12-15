/** @jest-environment node */
import { boardReviewChapters } from '@/data/board-review'
import { createSupabaseAdmin } from '@/lib/supabase/admin'
import { supabaseServer } from '@/lib/supabase/server'
import { POST } from './route'

jest.mock('@/lib/supabase/admin', () => ({ createSupabaseAdmin: jest.fn() }))
jest.mock('@/lib/supabase/server', () => ({ supabaseServer: jest.fn() }))

const rpc = jest.fn()
const getUser = jest.fn()
const chapterSlug = boardReviewChapters.find((chapter) => chapter.audioFile)!.slug
const playback = {
  chapterSlug, sessionId: 'eed88a84-f45c-4bc9-af7a-35a5092ecde8',
  listenedSeconds: 6, coveredSeconds: 12, durationSeconds: 120,
}

function request(
  payload: Record<string, unknown> = playback,
  headers: Record<string, string> = {},
) {
  return new Request('https://example.test/api/board-review-audio/playback', {
    method: 'POST', headers: { 'Content-Type': 'application/json', ...headers },
    body: JSON.stringify(payload),
  })
}

beforeEach(() => {
  jest.resetAllMocks()
  getUser.mockResolvedValue({ data: { user: { id: 'verified-user', email_confirmed_at: 'confirmed' } }, error: null })
  rpc.mockResolvedValue({ error: null })
  jest.mocked(supabaseServer).mockResolvedValue({ auth: { getUser } } as never)
  jest.mocked(createSupabaseAdmin).mockReturnValue({ rpc } as never)
})

it('records a chapter snapshot only under the authenticated user ID', async () => {
  const response = await POST(request({ ...playback, userId: 'caller-should-not-control' }))
  expect(response.status).toBe(204)
  expect(rpc).toHaveBeenCalledWith('record_board_review_audio', {
    p_chapter_slug: chapterSlug, p_user_id: 'verified-user',
    p_session_id: playback.sessionId, p_listened_seconds: 6,
    p_covered_seconds: 12, p_duration_seconds: 120,
  })
})

it('rejects unauthenticated, unknown-chapter and cross-site submissions', async () => {
  getUser.mockResolvedValue({ data: { user: null }, error: null })
  expect((await POST(request())).status).toBe(401)
  expect((await POST(request({ ...playback, chapterSlug: 'missing' }))).status).toBe(400)
  expect((await POST(request(playback, { 'Sec-Fetch-Site': 'cross-site' }))).status).toBe(403)
  expect(rpc).not.toHaveBeenCalled()
})
