import { NextResponse } from 'next/server'

import { boardReviewChapters } from '@/data/board-review'
import { resolveBoardAudioSnapshot } from '@/lib/board-review-audio'
import { createSupabaseAdmin } from '@/lib/supabase/admin'
import { supabaseServer } from '@/lib/supabase/server'

const audioChapters = new Set(boardReviewChapters.filter((chapter) => chapter.audioFile?.trim()).map((chapter) => chapter.slug))
const headers = { 'Cache-Control': 'no-store' }

export async function POST(request: Request) {
  if (request.headers.get('sec-fetch-site') === 'cross-site') {
    return new Response(null, { status: 403, headers })
  }
  if (!request.headers.get('content-type')?.toLowerCase().startsWith('application/json')) {
    return new Response(null, { status: 415, headers })
  }

  const payload = await request.text().catch(() => '')
  const snapshot = resolveBoardAudioSnapshot(
    payload.length > 1024 ? null : parseJson(payload), (slug) => audioChapters.has(slug),
  )
  if (!snapshot) return new Response(null, { status: 400, headers })

  const auth = await (await supabaseServer()).auth.getUser()
  if (auth.error || !auth.data.user?.email_confirmed_at) {
    return new Response(null, { status: 401, headers })
  }

  const admin = createSupabaseAdmin()
  if (!admin) return new Response(null, { status: 503, headers })

  const { error } = await admin.rpc('record_board_review_audio', {
    p_user_id: auth.data.user.id,
    p_session_id: snapshot.sessionId,
    p_chapter_slug: snapshot.chapterSlug,
    p_listened_seconds: snapshot.listenedSeconds,
    p_covered_seconds: snapshot.coveredSeconds,
    p_duration_seconds: snapshot.durationSeconds,
  })

  if (error) {
    console.error('Board Review audio analytics write failed', error.code)
    return NextResponse.json({ error: 'Audio analytics unavailable.' }, { status: 503, headers })
  }
  return new Response(null, { status: 204, headers })
}

function parseJson(value: string): unknown {
  try { return JSON.parse(value) } catch { return null }
}
