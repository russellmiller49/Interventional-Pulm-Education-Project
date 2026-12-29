import { createHash, randomBytes } from 'node:crypto'

interface RequestLimiterOptions {
  /** Requests one address may make in a window. */
  perClient: number
  /** Requests this server process accepts in a window, whoever sends them. */
  total: number
  windowMs: number
}

/**
 * A fixed-window limit kept in this process's memory. Addresses are held only as a hash salted for
 * the life of the process, and forgotten when the window ends; nothing is stored or logged. The
 * total is the real bound, because the client address comes from a header a caller could forge.
 */
export function createRequestLimiter({ perClient, total, windowMs }: RequestLimiterOptions) {
  const salt = randomBytes(16)
  const counts = new Map<string, number>()
  let windowEndsAt = 0
  let accepted = 0

  return function allowRequest(headers: Headers, now = Date.now()): boolean {
    if (now >= windowEndsAt) {
      counts.clear()
      accepted = 0
      windowEndsAt = now + windowMs
    }
    if (accepted >= total) return false

    const address =
      headers.get('x-real-ip') ?? headers.get('x-forwarded-for')?.split(',')[0]?.trim() ?? 'unknown'
    const client = createHash('sha256').update(salt).update(address).digest('base64')
    const count = (counts.get(client) ?? 0) + 1
    if (count > perClient) return false

    counts.set(client, count)
    accepted += 1
    return true
  }
}
