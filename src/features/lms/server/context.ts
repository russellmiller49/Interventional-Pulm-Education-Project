import { NextResponse } from 'next/server'
import { ZodError } from 'zod'

import { canUseProgramTools } from '@/features/site-interface/stage'
import { createSupabaseAdmin } from '@/lib/supabase/admin'
import { supabaseServer } from '@/lib/supabase/server'

import type { LmsApiError } from '../shared'
import { demoViewer, getDemoRepository } from './demo'
import { LmsError, notSignedIn, programToolsNotOpen, storageUnavailable } from './errors'
import type { LmsRepository } from './repository'
import type { LmsViewer } from './service'
import { createSupabaseRepository } from './supabase-repository'

/*
 * Who is asking, and where the data is.
 *
 *   account  A signed-in account and the main-site database (service role, after the rules in
 *            `service.ts`).
 *   demo     A development server with no Supabase project configured: sample data in memory,
 *            and a stand-in viewer. Impossible in production.
 *   none     Nobody is signed in, or the server has no service-role key.
 */
export type LmsContext =
  | { readonly mode: 'account' | 'demo'; readonly repo: LmsRepository; readonly viewer: LmsViewer }
  | { readonly mode: 'none'; readonly reason: 'signed-out' | 'storage-unavailable' }

export const isDemoServer =
  process.env.NODE_ENV !== 'production' && !process.env.NEXT_PUBLIC_SUPABASE_URL?.trim()

export async function getLmsContext(): Promise<LmsContext> {
  if (isDemoServer) return { mode: 'demo', repo: getDemoRepository(), viewer: demoViewer }

  let userId: string | null = null
  let isAdmin = false
  try {
    const supabase = await supabaseServer()
    const {
      data: { user },
      error,
    } = await supabase.auth.getUser()
    if (!error && user) {
      userId = user.id
      const { data: admin } = await supabase
        .from('site_entitlements')
        .select('entitlement')
        .eq('user_id', user.id)
        .eq('entitlement', 'site_admin')
        .eq('status', 'active')
        .or(`expires_at.is.null,expires_at.gt.${new Date().toISOString()}`)
        .maybeSingle()
      isAdmin = Boolean(admin)
    }
  } catch {
    userId = null
  }
  if (!userId) return { mode: 'none', reason: 'signed-out' }

  const admin = createSupabaseAdmin()
  if (!admin) return { mode: 'none', reason: 'storage-unavailable' }
  return { mode: 'account', repo: createSupabaseRepository(admin), viewer: { userId, isAdmin } }
}

const headers = { 'Cache-Control': 'private, no-store', 'X-Robots-Tag': 'noindex, nofollow' }

export function lmsJson(body: unknown, status = 200) {
  return NextResponse.json(body, { status, headers })
}

function refusal(error: LmsError) {
  return lmsJson({ error: error.message, code: error.code } satisfies LmsApiError, error.status)
}

/**
 * Run one API action for an authenticated viewer. A refusal from the service goes back as it is;
 * a bad request body as 400; and anything else — a missing table before the migration is applied,
 * an unreachable database — as "storage unavailable", so the page can say so and keep working
 * from the browser's own records.
 */
export async function withLms(
  action: (context: Extract<LmsContext, { mode: 'account' | 'demo' }>) => Promise<unknown>,
) {
  try {
    const context = await getLmsContext()
    if (context.mode === 'none') {
      return refusal(context.reason === 'signed-out' ? notSignedIn() : storageUnavailable())
    }
    return lmsJson(await action(context))
  } catch (error) {
    if (error instanceof LmsError) return refusal(error)
    if (error instanceof ZodError) {
      return lmsJson(
        {
          error: 'That request was not understood.',
          code: 'invalid-request',
        } satisfies LmsApiError,
        400,
      )
    }
    console.warn('LMS request failed', error instanceof Error ? error.message : error)
    return refusal(storageUnavailable())
  }
}

/** Whether this viewer may use the program tools: anyone once they are open, an admin before. */
export function hasProgramTools(context: Extract<LmsContext, { mode: 'account' | 'demo' }>) {
  return context.mode === 'demo' || canUseProgramTools(context.viewer)
}

/** `withLms` for an action of the training-program tools, which are not open to everyone yet. */
export function withProgramTools(action: Parameters<typeof withLms>[0]) {
  return withLms((context) => {
    if (!hasProgramTools(context)) throw programToolsNotOpen()
    return action(context)
  })
}

export async function readBody(request: Request): Promise<unknown> {
  try {
    return await request.json()
  } catch {
    throw new LmsError(400, 'invalid-request', 'That request was not understood.')
  }
}

const attempts = new Map<string, number[]>()

/** A small per-process limit for actions worth slowing down, such as guessing join codes. */
export function limitAttempts(key: string, max: number, windowMs: number) {
  const now = Date.now()
  const recent = (attempts.get(key) ?? []).filter((at) => now - at < windowMs)
  if (recent.length >= max) {
    throw new LmsError(429, 'too-many-attempts', 'Too many attempts. Try again in a few minutes.')
  }
  recent.push(now)
  attempts.set(key, recent)
}
