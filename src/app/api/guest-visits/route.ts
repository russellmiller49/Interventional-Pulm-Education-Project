import { resolveGuestVisit } from '@/lib/guest-visits.server'
import { createRequestLimiter } from '@/lib/request-limiter'
import { hasSessionCookie } from '@/lib/site-auth/session-cookie'
import { createSupabaseAdmin } from '@/lib/supabase/admin'

export const dynamic = 'force-dynamic'

const headers = { 'Cache-Control': 'no-store' }
const AUTOMATED_AGENT = /bot|crawl|spider|slurp|headless|lighthouse|preview|monitor/i
const allowRequest = createRequestLimiter({ perClient: 60, total: 1_200, windowMs: 60_000 })
let reportedUnavailable = false

/**
 * Counts a visit by someone without an account. Signed-in activity is recorded by `/api/analytics`;
 * a request that carries a session is accepted and dropped here, so nobody is counted twice.
 */
export async function POST(request: Request) {
  if (request.headers.get('sec-fetch-site') === 'cross-site') return reply(403)
  if (!request.headers.get('content-type')?.toLowerCase().startsWith('application/json')) {
    return reply(415)
  }
  if (!allowRequest(request.headers)) return reply(429)
  if (isNotCounted(request.headers)) return reply(204)

  const body = await request.text().catch(() => '')
  const visit = body.length > 1_024 ? null : resolveGuestVisit(parseJson(body))
  if (!visit) return reply(400)

  const admin = createSupabaseAdmin()
  if (!admin) return reply(503)

  const { error } = await admin.rpc('record_guest_page_visit', {
    p_visit_id: visit.visitId,
    p_page: visit.page,
    p_locale: visit.locale,
    p_active_seconds: visit.activeSeconds,
    p_interacted: visit.interacted,
    p_referrer_host: visit.referrer,
    p_campaign_source: visit.source,
    p_campaign_name: visit.campaign,
  })

  if (error) {
    // Until the migration is applied every visit fails the same way. Say so once.
    if (!reportedUnavailable) console.error('Guest visits are not being recorded', error.code)
    reportedUnavailable = true
    return reply(503)
  }
  return reply(204)
}

function isNotCounted(requestHeaders: Headers) {
  const cookieNames = (requestHeaders.get('cookie') ?? '')
    .split(';')
    .map((cookie) => cookie.split('=')[0].trim())

  return (
    hasSessionCookie(cookieNames) ||
    requestHeaders.get('sec-gpc') === '1' ||
    requestHeaders.get('dnt') === '1' ||
    AUTOMATED_AGENT.test(requestHeaders.get('user-agent') ?? '')
  )
}

function parseJson(value: string): unknown {
  try {
    return JSON.parse(value)
  } catch {
    return null
  }
}

function reply(status: number) {
  return new Response(null, { status, headers })
}
