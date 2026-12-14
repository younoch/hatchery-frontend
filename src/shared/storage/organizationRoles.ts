import { db, type StoredRole } from '@/shared/storage/db'
import { toPlain } from '@/shared/storage/plain'
import type { OrganizationRole } from '@/shared/schemas/organizationRole.schema'

// The roles list keeps its own stored marker. The tank refresh already stores
// `marker:organizationRoles` after reloading the user's own permissions; sharing that key would
// hide a changed list (decision 2026-12-11).
const MARKER_KEY = 'rolesListMarker'
// When this phone last made sure the list matches the server (fetched, or the marker was the same).
const CHECKED_KEY = 'rolesCheckedAt'

export interface RolesListState {
  marker: string | undefined // as the server sent it ('' for null); undefined: never fetched here
  checkedAt: string | undefined // ISO, phone clock
}

// The roles in the server's order.
export async function getRoles(): Promise<StoredRole[]> {
  return db.organizationRoles.orderBy('position').toArray()
}

export async function getRolesListState(): Promise<RolesListState> {
  const [marker, checkedAt] = await Promise.all([db.meta.get(MARKER_KEY), db.meta.get(CHECKED_KEY)])
  return { marker: marker?.value, checkedAt: checkedAt?.value }
}

// The whole list replaces the copy, together with the marker read before the fetch.
export async function replaceRoles(
  roles: OrganizationRole[],
  marker: string | null,
  checkedAt: string
): Promise<void> {
  await db.transaction('rw', db.organizationRoles, db.meta, async () => {
    await db.organizationRoles.clear()
    await db.organizationRoles.bulkPut(roles.map((role, position) => ({ ...role, position })))
    await db.meta.bulkPut([
      { key: MARKER_KEY, value: marker ?? '' },
      { key: CHECKED_KEY, value: checkedAt },
    ])
  })
}

// The marker was the same: the copy is current as of now.
export async function setRolesCheckedAt(checkedAt: string): Promise<void> {
  await db.meta.put({ key: CHECKED_KEY, value: checkedAt })
}

// A role the admin just saved replaces its copy at once; its place in the list stays.
export async function putRole(role: OrganizationRole): Promise<void> {
  const { id, ...changes } = role
  await db.organizationRoles.update(id, toPlain(changes))
}