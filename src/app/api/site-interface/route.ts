import { NextResponse } from 'next/server'
import { z } from 'zod'

import { resolveInterfaceViewer } from '@/features/site-interface/server'
import {
  SITE_INTERFACE_COOKIE,
  SITE_INTERFACE_COOKIE_MAX_AGE_SECONDS,
  SITE_INTERFACE_COOKIE_ON,
} from '@/features/site-interface/stage'

export const dynamic = 'force-dynamic'

const noStore = { 'Cache-Control': 'private, no-store', 'X-Robots-Tag': 'noindex, nofollow' }

/** What this browser is being shown, decided from the account as well as the cookie. */
export async function GET() {
  const viewer = await resolveInterfaceViewer({ account: 'always' })
  return NextResponse.json(
    { stage: viewer.stage, canPreview: viewer.canPreview, active: viewer.active },
    { headers: noStore },
  )
}

const bodySchema = z.object({ enabled: z.boolean() }).strict()

/** Switch the preview on or off for this browser. Only a viewer who may preview can switch it on. */
export async function POST(request: Request) {
  const parsed = bodySchema.safeParse(await request.json().catch(() => null))
  if (!parsed.success) {
    return NextResponse.json({ error: 'Invalid request.' }, { status: 400, headers: noStore })
  }

  const viewer = await resolveInterfaceViewer({ account: 'always' })
  if (viewer.stage !== 'preview') {
    return NextResponse.json(
      { error: 'The interface preview is not available.' },
      { status: 404, headers: noStore },
    )
  }
  if (parsed.data.enabled && !viewer.canPreview) {
    return NextResponse.json({ error: 'Not allowed.' }, { status: 403, headers: noStore })
  }

  const response = NextResponse.json(
    { stage: viewer.stage, canPreview: viewer.canPreview, active: parsed.data.enabled },
    { headers: noStore },
  )
  response.cookies.set(SITE_INTERFACE_COOKIE, parsed.data.enabled ? SITE_INTERFACE_COOKIE_ON : '', {
    maxAge: parsed.data.enabled ? SITE_INTERFACE_COOKIE_MAX_AGE_SECONDS : 0,
    path: '/',
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
  })
  return response
}
