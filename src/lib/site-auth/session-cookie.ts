// Supabase stores the session in `sb-<project>-auth-token`, split into `.0`, `.1`, … when it is
// long. The `-code-verifier` cookie that a sign-in in progress leaves behind is not a session.
const SESSION_COOKIE_PATTERN = /^sb-.+-auth-token(?:\.\d+)?$/

/** Whether these cookie names include a site session. It says nothing about whether it is valid. */
export function hasSessionCookie(cookieNames: Iterable<string>) {
  for (const name of cookieNames) {
    if (SESSION_COOKIE_PATTERN.test(name)) return true
  }
  return false
}

/** The same question about this browser. Reads the cookies' names, never their values. */
export function browserHasSession() {
  return (
    typeof document !== 'undefined' &&
    hasSessionCookie(document.cookie.split(';').map((cookie) => cookie.split('=')[0].trim()))
  )
}
