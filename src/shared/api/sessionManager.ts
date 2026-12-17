import type { AuthAdapter } from '@/shared/api/authAdapter'
import { ApiError } from '@/shared/api/apiError'
import { httpAuthAdapter } from '@/shared/api/httpAuthAdapter'

const REFRESH_LOCK = 'hatchery-auth-refresh'

// The access token lives only in memory (never localStorage, never IndexedDB).
let accessToken: string | null = null
let inFlight: Promise<string> | null = null
// The code of the refresh answer that ended the session (a 401), until a refresh succeeds or it is
// taken: a forced logout can then say why.
let refreshFailureCode: string | null = null

export function getAccessToken(): string | null {
  return accessToken
}

export function setAccessToken(token: string | null): void {
  accessToken = token
}

export function takeRefreshFailure(): string | null {
  const code = refreshFailureCode
  refreshFailureCode = null
  return code
}

// The refresh cookie rotates on every use. The backend accepts the previous token once for 30
// seconds after a rotation (REFRESH_GRACE_MS); a second use, or any use after the window, ends
// the session. When the answer is lost the server may already have rotated the cookie while the
// phone still has the old one: a network error or a timeout, or a 5xx (a proxy in front of a
// waking server answers 502, 503 or 504 while the server still handles the request). So the
// refresh is retried once at once, inside the window. Offline, and any other failure (a 401, a
// 429), is never retried.
function answerMayBeLost(error: unknown): boolean {
  return error instanceof ApiError && (error.kind === 'network' || error.kind === 'server')
}

async function runRefresh(adapter: AuthAdapter): Promise<string> {
  let token: string
  try {
    token = await adapter.refresh()
  } catch (error) {
    if (!answerMayBeLost(error) || !navigator.onLine) throw error
    token = await adapter.refresh()
  }
  accessToken = token
  refreshFailureCode = null
  return token
}

// Single in-flight refresh per tab; across tabs the Web Lock makes refreshes run one at a
// time, so two tabs never refresh with the same cookie at once. A tab that waited for the lock
// cannot know the cookie changed, so it simply refreshes again with the new cookie (the browser
// sends the latest cookie automatically).
export function refreshSession(adapter: AuthAdapter = httpAuthAdapter): Promise<string> {
  if (inFlight) return inFlight

  const task = navigator.locks
    ? navigator.locks.request(REFRESH_LOCK, () => runRefresh(adapter))
    : runRefresh(adapter)

  inFlight = task
    .catch((error: unknown) => {
      // A 401 means the session is over: drop the token and remember why. Network errors keep it.
      if (error instanceof ApiError && error.kind === 'session_ended') {
        accessToken = null
        refreshFailureCode = error.code ?? 'unknown'
      }
      throw error
    })
    .finally(() => {
      inFlight = null
    })

  return inFlight
}