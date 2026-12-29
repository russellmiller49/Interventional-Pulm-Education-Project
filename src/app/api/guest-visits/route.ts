import type { SupabaseClient } from '@supabase/supabase-js'

import { resolveGuestReport, type GuestReport } from '@/lib/guest-visits.server'
import { createRequestLimiter } from '@/lib/request-limiter'
import { hasSessionCookie } from '@/lib/site-auth/session-cookie'
import { createSupabaseAdmin } from '@/lib/supabase/admin'

export const dynamic = 'force-dynamic'

const headers = { 'Cache-Control': 'no-store' }
const AUTOMATED_AGENT = /bot|crawl|spider|slurp|headless|lighthouse|preview|monitor/i
/** PostgREST could not find the function: the migration it comes from has not been applied. */
const FUNCTION_MISSING = 'PGRST202'
// One address can be a whole hospital, and a reader now reports about once a minute. The total is
// what protects the database.
const allowRequest = createRequestLimiter({ perClient: 240, total: 1_200, windowMs: 60_000 })
let reportedUnavailable = false
// Reports refused since the last one stored, passed on with the next. Numbers only.
let malformed = 0
let overLimit = 0

/**
 * Counts a visit by someone without an account. Signed-in activity is recorded by `/api/analytics`;
 * a request that carries a session is accepted and dropped here, so nobody is counted twice.
 */
export async function POST(request: Request) {
  if (request.headers.get('sec-fetch-site') === 'cross-site') return reply(403)
  if (!request.headers.get('content-type')?.toLowerCase().startsWith('application/json')) {
    return reply(415)
  }
  // Before anything is counted, so a browser that asks not to be tracked is in no number at all.
  if (isNotCounted(request.headers)) return reply(204)
  if (!allowRequest(request.headers)) {
    overLimit += 1
    return reply(429)
  }

  const body = await request.text().catch(() => '')
  const report = body.length > 2_048 ? null : resolveGuestReport(parseJson(body))
  if (!report) {
    malformed += 1
    return reply(400)
  }

  const admin = createSupabaseAdmin()
  if (!admin) return reply(503)

  const refused = { malformed, over_limit: overLimit }
  const { error } = await admin.rpc('record_guest_activity', {
    p_report: { ...report, ...refused },
  })
  if (!error) {
    malformed -= refused.malformed
    overLimit -= refused.over_limit
    reportedUnavailable = false
    return reply(204)
  }
  const failure = error.code === FUNCTION_MISSING ? await recordFirstVersion(admin, report) : error
  if (failure) {
    // Until a migration is applied every visit fails the same way. Say so once.
    if (!reportedUnavailable) console.error('Guest visits are not being recorded', failure.code)
    reportedUnavailable = true
    return reply(503)
  }
  reportedUnavailable = false
  return reply(204)
}

/** Until `20261229170000_guest_activity.sql` is applied, the count carries on as it was. */
async function recordFirstVersion(admin: SupabaseClient, report: GuestReport) {
  if (report.seconds < 1) return null
  const { error } = await admin.rpc('record_guest_page_visit', {
    p_visit_id: report.visit,
    p_page: report.page,
    p_locale: report.locale,
    p_active_seconds: report.seconds,
    p_interacted: report.interacted,
    p_referrer_host: null,
    p_campaign_source: report.origin.source,
    p_campaign_name: report.origin.campaign,
  })
  return error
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
