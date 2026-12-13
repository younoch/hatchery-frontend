import type { AuthAdapter } from '@/shared/api/authAdapter'
import { ApiError } from '@/shared/api/apiError'
import { httpAuthAdapter } from '@/shared/api/httpAuthAdapter'

const REFRESH_LOCK = 'hatchery-auth-refresh'

// The access token lives only in memory (never localStorage, never IndexedDB).
let accessToken: string | null = null
let inFlight: Promise<string> | null = null

export function getAccessToken(): string | null {
  return accessToken
}

export function setAccessToken(token: string | null): void {
  accessToken = token
}

// The refresh cookie rotates on every use. The backend accepts the previous token once for 30
// seconds after a rotation (REFRESH_GRACE_MS); a second use, or any use after the window, ends
// the session. When the answer is lost (a weak network, a timeout) the server may already have
// rotated the cookie while the phone still has the old one, so the refresh is retried once at
// once, inside the window (Step 36). Offline, and any failure that is not a network error, is
// never retried.
async function runRefresh(adapter: AuthAdapter): Promise<string> {
  let token: string
  try {
    token = await adapter.refresh()
  } catch (error) {
    if (!(error instanceof ApiError) || error.kind !== 'network' || !navigator.onLine) throw error
    token = await adapter.refresh()
  }
  accessToken = token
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
      // A 401 means the session is over: drop the token. Network errors keep it.
      if (error instanceof ApiError && error.kind === 'session_ended') accessToken = null
      throw error
    })
    .finally(() => {
      inFlight = null
    })

  return inFlight
}