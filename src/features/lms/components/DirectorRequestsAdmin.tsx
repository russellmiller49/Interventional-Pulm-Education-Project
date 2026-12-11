'use client'

import { useCallback, useEffect, useState } from 'react'

import type { DirectorRequestView } from '../shared'
import { lmsFetch } from '../sync/api'
import { Chip, EmptyNote, LmsPage, PageHeading, linkButton } from './primitives'

type Load =
  | { status: 'loading' }
  | { status: 'ready'; requests: DirectorRequestView[] }
  | { status: 'failed'; message: string }

function formatWhen(iso: string) {
  return new Intl.DateTimeFormat(undefined, {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  }).format(new Date(iso))
}

/** Site admins: who has asked to run a training program, and the decision on each. */
export function DirectorRequestsAdmin() {
  const [load, setLoad] = useState<Load>({ status: 'loading' })
  const [busy, setBusy] = useState<string | null>(null)

  const apply = (
    result: Awaited<ReturnType<typeof lmsFetch<{ requests: DirectorRequestView[] }>>>,
  ) =>
    setLoad(
      result.ok
        ? { status: 'ready', requests: result.data.requests }
        : { status: 'failed', message: result.error },
    )

  const reload = useCallback(async () => {
    apply(await lmsFetch<{ requests: DirectorRequestView[] }>('/director-requests'))
  }, [])

  useEffect(() => {
    void reload()
  }, [reload])

  async function decide(requestId: string, decision: 'approved' | 'declined') {
    setBusy(requestId)
    apply(
      await lmsFetch<{ requests: DirectorRequestView[] }>('/director-requests', {
        method: 'PATCH',
        body: { requestId, decision },
      }),
    )
    setBusy(null)
  }

  return (
    <LmsPage>
      <PageHeading
        eyebrow="Admin"
        title="Requests for director access"
        lead="Approving a request lets that person create training programs. It gives them no access to anyone’s progress until a trainee joins their program and agrees to share it."
      />
      <div className="mt-8 max-w-4xl">
        {load.status === 'loading' ? (
          <p className="text-sm text-muted-foreground">Reading requests.</p>
        ) : load.status === 'failed' ? (
          <EmptyNote title="Requests could not be read">{load.message}</EmptyNote>
        ) : load.requests.length === 0 ? (
          <EmptyNote title="No requests">Nobody has asked for director access.</EmptyNote>
        ) : (
          <ul className="divide-y divide-border/70 overflow-hidden rounded-2xl border border-border/80 bg-card">
            {load.requests.map((request) => (
              <li key={request.id} className="flex flex-wrap items-start gap-x-6 gap-y-3 p-5">
                <div className="min-w-0 flex-1 basis-72 space-y-1">
                  <p className="text-[15px] font-semibold text-foreground">
                    {request.programName}
                    <span className="font-normal text-muted-foreground">
                      {' '}
                      · {request.institution}
                    </span>
                  </p>
                  <p className="text-sm text-foreground">
                    {request.name}
                    {request.email ? ` (${request.email})` : ''} · {request.roleTitle}
                  </p>
                  {request.message ? (
                    <p className="text-sm leading-6 text-muted-foreground">“{request.message}”</p>
                  ) : null}
                  <p className="lms-num text-xs text-muted-foreground">
                    Asked {formatWhen(request.createdAt)}
                  </p>
                </div>
                {request.status === 'pending' ? (
                  <div className="flex gap-2">
                    <button
                      type="button"
                      disabled={busy === request.id}
                      onClick={() => decide(request.id, 'approved')}
                      className={linkButton.primary}
                    >
                      Approve
                    </button>
                    <button
                      type="button"
                      disabled={busy === request.id}
                      onClick={() => decide(request.id, 'declined')}
                      className={linkButton.secondary}
                    >
                      Decline
                    </button>
                  </div>
                ) : (
                  <Chip tone={request.status === 'approved' ? 'success' : 'neutral'}>
                    {request.status === 'approved' ? 'Approved' : 'Declined'}
                  </Chip>
                )}
              </li>
            ))}
          </ul>
        )}
      </div>
    </LmsPage>
  )
}
