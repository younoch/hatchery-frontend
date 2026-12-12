import { request } from '@/shared/api/request'

// Wakes the free-plan server and its database once at app start (Step 30), so they are awake by
// the time the user has typed the login. Fire and forget: it never throws, and nobody waits for
// it. There is no timer and no call when the app comes back to the front.
export async function wakeServer(): Promise<void> {
  if (!navigator.onLine) return
  try {
    await request({ path: '/health' })
  } catch {
    // Offline, still waking, or unhealthy (503): the next request tries again.
  }
}