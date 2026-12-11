import { ref } from 'vue'
import { defineStore } from 'pinia'

import { fetchOrganizationRoles } from '@/shared/api/organizationRolesApi'
import { fetchSyncState } from '@/shared/api/syncStateApi'
import type { OrganizationRole } from '@/shared/schemas/organizationRole.schema'
import {
  getRoles,
  getRolesListState,
  putRole,
  replaceRoles,
  setRolesCheckedAt,
} from '@/shared/storage/organizationRoles'

// A check that is not forced runs at most this often (decision 2026-12-11, the same rule as tanks).
const MIN_INTERVAL_MS = 10 * 60_000

// The organization's roles: the local copy (Dexie) shows at once and is made current from the
// server when online. Shared by the role list, the role page and the user forms.
export const useRoleStore = defineStore('roles', () => {
  const items = ref<OrganizationRole[]>([])
  const checkedAt = ref<string | null>(null)
  const loading = ref(false)
  let inFlight: Promise<void> | null = null

  function find(id: string): OrganizationRole | undefined {
    return items.value.find(role => role.id === id)
  }

  // Reads the copy into the store and returns the stored list marker.
  async function readCopy(): Promise<string | undefined> {
    const [roles, state] = await Promise.all([getRoles(), getRolesListState()])
    items.value = roles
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
      if (items.value.length > 0 && storedMarker === (state.organizationRoles ?? '')) {
        await setRolesCheckedAt(now)
        checkedAt.value = now
        return
      }
      // The marker read before the fetch is stored, so a change during the fetch is seen next time.
      await replaceRoles(await fetchOrganizationRoles(), state.organizationRoles, now)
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

  // A role the admin just saved: the list and the copy change at once.
  async function replace(role: OrganizationRole): Promise<void> {
    items.value = items.value.map(item => (item.id === role.id ? role : item))
    await putRole(role)
  }

  function reset(): void {
    items.value = []
    checkedAt.value = null
  }

  return { items, checkedAt, loading, find, load, replace, reset }
})