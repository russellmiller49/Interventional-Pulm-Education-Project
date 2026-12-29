/** A refusal the API can report as it is: a status, a stable code, and a sentence for the page. */
export class LmsError extends Error {
  constructor(
    readonly status: 400 | 401 | 403 | 404 | 409 | 429 | 503,
    readonly code: string,
    message: string,
  ) {
    super(message)
    this.name = 'LmsError'
  }
}

export const notSignedIn = () => new LmsError(401, 'not-signed-in', 'Sign in to continue.')
export const notFound = (what: string) => new LmsError(404, 'not-found', `${what} was not found.`)
export const notAllowed = (message = 'You do not have access to this.') =>
  new LmsError(403, 'not-allowed', message)
export const storageUnavailable = () =>
  new LmsError(503, 'storage-unavailable', 'Program storage is not set up on this server yet.')
export const programToolsNotOpen = () =>
  new LmsError(403, 'program-tools-not-open', 'Program tools are not available yet.')
