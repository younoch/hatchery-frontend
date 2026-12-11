import { ref } from 'vue'
import { defineStore } from 'pinia'

import { fetchSyncState } from '@/shared/api/syncStateApi'
import { fetchUsers } from '@/shared/api/usersApi'
import type { ManagedUser } from '@/shared/schemas/user.schema'
import {
  addUser,
  getUsers,
  getUsersListState,
  putUser,
  replaceUsers,
  setUsersCheckedAt,
} from '@/shared/storage/users'

// A check that is not forced runs at most this often (decision 2026-12-11, the same rule as roles).
const MIN_INTERVAL_MS = 10 * 60_000
// A hatchery has about 20 staff: one page. The loop only guards a larger organization.
const PAGE_SIZE = 100
const MAX_PAGES = 20

// Every page of the users list. The caller replaces the copy only after the last page arrived.
async function fetchAllUsers(): Promise<ManagedUser[]> {
  const all: ManagedUser[] = []
  for (let page = 1; page <= MAX_PAGES; page++) {
    const result = await fetchUsers({ page, pageSize: PAGE_SIZE })
    all.push(...result.items)
    if (!result.meta.hasNextPage) return all
  }
  return all
}

// The organization's users: the local copy (Dexie) shows at once and is made current from the
// server when online. Shared by the list and the edit page.
export const useUserStore = defineStore('users', () => {
  const items = ref<ManagedUser[]>([])
  const checkedAt = ref<string | null>(null)
  const loading = ref(false)
  let inFlight: Promise<void> | null = null

  function find(id: string): ManagedUser | undefined {
    return items.value.find(user => user.id === id)
  }

  // Reads the copy into the store and returns the stored list marker.
  async function readCopy(): Promise<string | undefined> {
    const [users, state] = await Promise.all([getUsers(), getUsersListState()])
    items.value = users
    checkedAt.value = state.checkedAt ?? null
    return state.marker
  }

  function isFresh(): boolean {
    if (!checkedAt.value || items.value.length === 0) return false
    const age = Date.now() - Date.parse(checkedAt.value)
    // A negative age means the phone clock moved back: check again.
    return age >= 0 && age < MIN_INTERVAL_MS
  }

  async function run(force: boolean): Promise<void> {
    const storedMarker = await readCopy()
    if (!navigator.onLine || (!force && isFresh())) return
    loading.value = true
    try {
      const state = await fetchSyncState()
      const now = new Date().toISOString()
      // A server without the `users` marker (undefined) is treated as changed, never as the same.
      if (
        items.value.length > 0 &&
        state.users !== undefined &&
        storedMarker === (state.users ?? '')
      ) {
        await setUsersCheckedAt(now)
        checkedAt.value = now
        return
      }
      // The marker read before the fetch is stored, so a change during the fetch is seen next time.
      await replaceUsers(await fetchAllUsers(), state.users, now)
      await readCopy()
    } finally {
      loading.value = false
    }
  }

  // Shows the copy, then (online, and not checked in the last 10 minutes unless forced) reads
  // GET /sync/state and fetches the list only when its marker differs. A failed request throws its
  // ApiError; the copy stays on screen.
  function load(force = false): Promise<void> {
    if (inFlight) return inFlight
    inFlight = run(force).finally(() => {
      inFlight = null
    })
    return inFlight
  }

  // A user the admin just edited: the list and the copy change at once.
  async function replace(user: ManagedUser): Promise<void> {
    items.value = items.value.map(item => (item.id === user.id ? user : item))
    await putUser(user)
  }

  // A user the admin just created goes to the end of the list and of the copy.
  async function add(user: ManagedUser): Promise<void> {
    if (items.value.some(item => item.id === user.id)) {
      await replace(user)
      return
    }
    items.value = [...items.value, user]
    await addUser(user)
  }

  function reset(): void {
    items.value = []
    checkedAt.value = null
  }

  return { items, checkedAt, loading, find, load, replace, add, reset }
})