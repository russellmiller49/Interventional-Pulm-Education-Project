import { NextResponse } from 'next/server'
import { z } from 'zod'
import { actions } from '@/features/module-beta/challenges/activity'
import { dayMs, pilot, pilotStart } from '@/features/module-beta/challenges/pilot'
import { hasCompletedSiteRegistration } from '@/lib/site-auth/user-agreement'
import { supabaseServer } from '@/lib/supabase/server'
import { supabaseAdmin } from '@/lib/supabase/admin'

const schema = z.object({ challenge: z.string().max(64), action: z.enum(actions) }).strict()

function unavailable(code?: string) {
  console.warn('Quick challenge activity unavailable', code)
  return NextResponse.json({ error: 'Unable to record activity.' }, { status: 503 })
}

// Keep the generic module session and course progress paths entirely separate.
export async function POST(request: Request) {
  const event = schema.safeParse(await request.json().catch(() => null))
  if (!event.success) return new NextResponse(null, { status: 400 })
  const start = pilotStart()
  const now = Date.now()
  if (
    start === null ||
    !pilot(now, start)?.available.some((item) => item.slug === event.data.challenge)
  )
    return new NextResponse(null, { status: 404 })
  if (now >= start + 28 * dayMs) return new NextResponse(null, { status: 204 })
  try {
    const client = await supabaseServer()
    const {
      data: { user },
      error,
    } = await client.auth.getUser()
    if (error || !user) return new NextResponse(null, { status: 401 })
    if (!user.email_confirmed_at) return new NextResponse(null, { status: 403 })
    const profile = await client
      .from('site_profiles')
      .select(
        'onboarding_completed_at,agreement_accepted_at,agreement_version,performance_research_consent',
      )
      .eq('id', user.id)
      .maybeSingle()
    if (profile.error) return unavailable(profile.error.code)
    if (!hasCompletedSiteRegistration(profile.data)) return new NextResponse(null, { status: 403 })
    if (!supabaseAdmin) return unavailable('missing admin client')
    const saved = await supabaseAdmin.from('site_challenge_activity').upsert(
      {
        user_id: user.id,
        activity_date: new Date(now).toISOString().slice(0, 10),
        ...event.data,
      },
      { ignoreDuplicates: true, onConflict: 'activity_date,user_id,challenge,action' },
    )
    if (saved.error) return unavailable(saved.error.code)
    return new NextResponse(null, { status: 204 })
  } catch {
    return unavailable('request failed')
  }
}
