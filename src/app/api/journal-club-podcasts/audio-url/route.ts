import { NextResponse } from 'next/server'

import {
  JOURNAL_CLUB_PODCAST_BUCKET,
  resolveJournalClubAudioPath,
  resolveJournalClubAudioTtl,
} from '@/lib/journal-club-podcasts/audio'
import { createRequestLimiter } from '@/lib/request-limiter'
import { createSupabaseAdmin } from '@/lib/supabase/admin'

const allowRequest = createRequestLimiter({ perClient: 60, total: 1_200, windowMs: 60_000 })

/**
 * The podcast library opens without an account, so its audio does too. Only an episode in the
 * published list resolves to a file. Ratings and listening records still need an account.
 */
export async function GET(request: Request) {
  if (!allowRequest(request.headers)) {
    return NextResponse.json(
      { error: 'Too many requests. Try again in a minute.' },
      { status: 429, headers: { 'Cache-Control': 'no-store' } },
    )
  }

  const { searchParams } = new URL(request.url)
  const resolution = resolveJournalClubAudioPath(
    searchParams.get('episodeId'),
    searchParams.get('language'),
  )

  if (!resolution) {
    return NextResponse.json(
      { error: 'Unknown podcast episode or language.' },
      {
        status: 404,
        headers: {
          'Cache-Control': 'no-store',
        },
      },
    )
  }

  const supabase = createSupabaseAdmin()
  if (!supabase) {
    return NextResponse.json(
      { error: 'Supabase service role credentials are not configured.' },
      {
        status: 501,
        headers: {
          'Cache-Control': 'no-store',
        },
      },
    )
  }

  const expiresIn = resolveJournalClubAudioTtl()
  const { data, error } = await supabase.storage
    .from(JOURNAL_CLUB_PODCAST_BUCKET)
    .createSignedUrl(resolution.objectPath, expiresIn, {
      download: false,
    })

  if (error || !data?.signedUrl) {
    return NextResponse.json(
      { error: error?.message ?? 'Unable to create a signed podcast audio URL.' },
      {
        status: 500,
        headers: {
          'Cache-Control': 'no-store',
        },
      },
    )
  }

  return NextResponse.json(
    {
      url: data.signedUrl,
      expiresIn,
    },
    {
      status: 200,
      headers: {
        'Cache-Control': 'no-store',
      },
    },
  )
}
