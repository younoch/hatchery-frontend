import { request } from '@/shared/api/request'

// Wakes the free-plan server once at app start (Step 30), so it is awake by the time the user has
// typed the login. `/live` answers without touching the database (`/health` would wake Neon too);
// the database wakes with the first real call. Fire and forget: it never throws, and nobody waits
// for it. There is no timer and no call when the app comes back to the front.
export async function wakeServer(): Promise<void> {
  if (!navigator.onLine) return
  try {
    await request({ path: '/live' })
  } catch {
    // Offline or still waking: the next request tries again.
  }
}