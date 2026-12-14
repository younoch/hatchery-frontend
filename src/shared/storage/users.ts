import { db, type StoredUser } from '@/shared/storage/db'
import { toPlain } from '@/shared/storage/plain'
import type { ManagedUser } from '@/shared/schemas/user.schema'

// The users list keeps its own stored marker, written in the same transaction as the list
// (decision 2026-12-11).
const MARKER_KEY = 'usersListMarker'
// When this phone last made sure the list matches the server (fetched, or the marker was the same).
const CHECKED_KEY = 'usersCheckedAt'

export interface UsersListState {
  marker: string | undefined // as the server sent it ('' for null); undefined: never fetched here
  checkedAt: string | undefined // ISO, phone clock
}

// The users in the server's order.
export async function getUsers(): Promise<StoredUser[]> {
  return db.users.orderBy('position').toArray()
}

export async function getUsersListState(): Promise<UsersListState> {
  const [marker, checkedAt] = await Promise.all([db.meta.get(MARKER_KEY), db.meta.get(CHECKED_KEY)])
  return { marker: marker?.value, checkedAt: checkedAt?.value }
}

// The whole list replaces the copy, together with the marker read before the fetch.
export async function replaceUsers(
  users: ManagedUser[],
  marker: string | null | undefined,
  checkedAt: string
): Promise<void> {
  await db.transaction('rw', db.users, db.meta, async () => {
    await db.users.clear()
    await db.users.bulkPut(users.map((user, position) => ({ ...user, position })))
    await db.meta.bulkPut([
      { key: MARKER_KEY, value: marker ?? '' },
      { key: CHECKED_KEY, value: checkedAt },
    ])
  })
}

// The marker was the same: the copy is current as of now.
export async function setUsersCheckedAt(checkedAt: string): Promise<void> {
  await db.meta.put({ key: CHECKED_KEY, value: checkedAt })
}

// A user the admin just edited replaces its copy at once; its place in the list stays.
export async function putUser(user: ManagedUser): Promise<void> {
  const { id, ...changes } = user
  await db.users.update(id, toPlain(changes))
}

// A user the admin just created goes to the end of the copy; the next check puts it in the
// server's order.
export async function addUser(user: ManagedUser): Promise<void> {
  await db.transaction('rw', db.users, async () => {
    const last = await db.users.orderBy('position').last()
    await db.users.put(toPlain({ ...user, position: (last?.position ?? -1) + 1 }))
  })
}