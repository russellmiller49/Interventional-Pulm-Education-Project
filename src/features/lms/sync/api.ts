import type { LmsApiError } from '../shared'

export type LmsResult<T> =
  | { readonly ok: true; readonly data: T }
  | { readonly ok: false; readonly status: number; readonly code: string; readonly error: string }

/** One call to `/api/lms/*`. Never throws: a network failure is a result like any other. */
export async function lmsFetch<T>(
  path: string,
  init: { method?: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE'; body?: unknown } = {},
): Promise<LmsResult<T>> {
  try {
    const response = await fetch(`/api/lms${path}`, {
      method: init.method ?? 'GET',
      credentials: 'same-origin',
      cache: 'no-store',
      ...(init.body !== undefined
        ? { headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(init.body) }
        : {}),
    })
    const body: unknown = await response.json().catch(() => null)
    if (response.ok) return { ok: true, data: body as T }
    const refusal = (body ?? {}) as Partial<LmsApiError>
    return {
      ok: false,
      status: response.status,
      code: refusal.code ?? 'request-failed',
      error: refusal.error ?? 'That did not work. Try again.',
    }
  } catch {
    return {
      ok: false,
      status: 0,
      code: 'offline',
      error: 'Could not reach the server. Check your connection and try again.',
    }
  }
}
