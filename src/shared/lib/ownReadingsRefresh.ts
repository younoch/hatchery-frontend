import { ApiError } from '@/shared/api/apiError'
import { fetchReadingsPage } from '@/shared/api/readingsApi'
import { compareMarker } from '@/shared/lib/syncState'
import type { ReadingItem } from '@/shared/schemas/readingList.schema'
import type { SyncState } from '@/shared/schemas/syncState.schema'
import { setMarker } from '@/shared/storage/meta'
import {
  applyOwnReadingsWindow,
  listSyncedIdsInWindow,
  SYNCED_RETENTION_DAYS,
} from '@/shared/storage/readings'
import { useAuthStore } from '@/shared/stores/authStore'

const MAX_PAGES = 200 // a guard against a cursor that never ends (100 readings each)

let current: Promise<void> | null = null

async function run(state: SyncState): Promise<void> {
  const auth = useAuthStore()
  const user = auth.user
  if (!auth.canUseOrganization || !user || !navigator.onLine) return

  const marker = await compareMarker(state, 'readings')
  if (marker === 'same') return
  if (marker === 'unknown') {
    // First time on this phone: the restore after login brings the window, nothing to compare.
    await setMarker('readings', state.readings ?? null)
    return
  }

  // The same window the phone keeps synced readings for (by `recordedAt`).
  const from = new Date(Date.now() - SYNCED_RETENTION_DAYS * 86_400_000).toISOString()
  // Read before the fetch: a reading that becomes `synced` while the pages arrive is not in it.
  const syncedBefore = await listSyncedIdsInWindow(user.id, from)
  const items: ReadingItem[] = []
  try {
    let cursor: string | undefined
    for (let page = 0; page < MAX_PAGES; page++) {
      const result = await fetchReadingsPage({ from, cursor })
      // A logout or another user while the page was on its way: change nothing.
      if (auth.user?.id !== user.id) return
      items.push(...result.items)
      if (!result.nextCursor) {
        await applyOwnReadingsWindow(items, user.id, syncedBefore)
        // The marker read before the fetch: a change made meanwhile is seen at the next refresh.
        await setMarker('readings', state.readings ?? null)
        return
      }
      cursor = result.nextCursor
    }
    // MAX_PAGES reached: not every page arrived, so nothing was changed and the marker stays.
  } catch (error) {
    // Anything that is not an ApiError is a bug: let the global handler report it.
    if (!(error instanceof ApiError)) throw error
    // Offline or a server problem: the marker stays, so the next trigger tries again.
    if (error.kind === 'session_ended') await auth.clearSession()
  }
}

// Reads the user's own readings of the last 30 days again when the server's `readings` marker
// moved (a reading of the organization was corrected or deleted). One run at a time.
export function refreshOwnReadings(state: SyncState): Promise<void> {
  if (!current) {
    current = run(state).finally(() => {
      current = null
    })
  }
  return current
}