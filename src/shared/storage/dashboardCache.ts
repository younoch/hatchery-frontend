import { db, type DashboardCacheEntry } from '@/shared/storage/db'

export async function getDashboardEntry(key: string): Promise<DashboardCacheEntry | undefined> {
  return db.dashboardCache.get(key)
}

// The entry of a key is replaced as a whole.
export async function putDashboardEntry(
  key: string,
  data: unknown,
  fetchedAt: string
): Promise<void> {
  await db.dashboardCache.put({ key, data, fetchedAt })
}