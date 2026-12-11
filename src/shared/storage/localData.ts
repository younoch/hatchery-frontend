import { db } from '@/shared/storage/db'

// The tables that hold copies of server data. Every new table of that kind is added here.
const copyTables = () => [
  db.readings,
  db.tanks,
  db.meta,
  db.organizationRoles,
  db.users,
  db.dashboardCache,
]

// Clears everything stored for the signed-in user on this phone. Every new table is added here.
export async function clearAllLocalData(): Promise<void> {
  const tables = [db.session, ...copyTables()]
  await db.transaction('rw', tables, async () => {
    await Promise.all(tables.map(table => table.clear()))
  })
}

// The "clear cache and reload" button: everything except the login session. The tanks and the
// user's readings are fetched again afterwards; the other copies when their page is opened.
export async function clearCachedData(): Promise<void> {
  const tables = copyTables()
  await db.transaction('rw', tables, async () => {
    await Promise.all(tables.map(table => table.clear()))
  })
}