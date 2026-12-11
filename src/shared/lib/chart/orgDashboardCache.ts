import { z } from 'zod'

import { fetchOrganizationLatest } from '@/shared/api/readingsApi'
import { loadOrganizationReadings } from '@/shared/lib/chart/orgChartData'
import { orgReadingSchema, type OrgReading } from '@/shared/schemas/readingList.schema'
import { getDashboardEntry, putDashboardEntry } from '@/shared/storage/dashboardCache'

// The server is asked again for a tank and period at most this often unless the user taps
// refresh (decision 2026-12-11, the same rule as the other copies).
const MIN_INTERVAL_MS = 10 * 60_000

// What the organization dashboard shows for one tank and period: every person's readings (the
// person filter works on them) and the newest reading of each tank.
export interface OrgDashboardData {
  readings: OrgReading[]
  latest: OrgReading[]
  fetchedAt: string // ISO, phone clock
}

const storedSchema = z.object({
  readings: z.array(orgReadingSchema),
  latest: z.array(orgReadingSchema),
})

function cacheKey(tankId: string, days: number): string {
  return `org:${tankId}:${days}`
}

// The copy of a tank and period, or null when there is none (or it no longer fits the schema,
// for example written by an older app: it is fetched again).
export async function readOrgDashboard(
  tankId: string,
  days: number
): Promise<OrgDashboardData | null> {
  const entry = await getDashboardEntry(cacheKey(tankId, days))
  if (!entry) return null
  const parsed = storedSchema.safeParse(entry.data)
  return parsed.success ? { ...parsed.data, fetchedAt: entry.fetchedAt } : null
}

export function isOrgDashboardFresh(fetchedAt: string): boolean {
  const age = Date.now() - Date.parse(fetchedAt)
  // A negative age means the phone clock moved back: fetch again.
  return age >= 0 && age < MIN_INTERVAL_MS
}

// Asks the server and replaces the copy. Throws ApiError.
export async function fetchOrgDashboard(tankId: string, days: number): Promise<OrgDashboardData> {
  // A little past now: a reading may be recorded a few minutes ahead of the phone clock.
  const to = new Date(Date.now() + 10 * 60_000)
  const from = new Date(to.getTime() - days * 86_400_000)
  const [readings, latest] = await Promise.all([
    loadOrganizationReadings(tankId, from, to),
    fetchOrganizationLatest(),
  ])
  const fetchedAt = new Date().toISOString()
  await putDashboardEntry(cacheKey(tankId, days), { readings, latest: latest.items }, fetchedAt)
  return { readings, latest: latest.items, fetchedAt }
}