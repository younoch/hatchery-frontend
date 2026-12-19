// The day number of a batch: whole calendar days since the day it was stocked, in the
// organization's day (Asia/Dhaka, there is no time zone setting), the stocking day being day 1.
// Computed by the client so that it stays right offline.
const TIME_ZONE = 'Asia/Dhaka'

const dayFormat = new Intl.DateTimeFormat('en-CA', {
  timeZone: TIME_ZONE,
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
})

// "2026-12-19" for the Asia/Dhaka calendar day of an instant.
export function dhakaDay(value: Date | string): string {
  return dayFormat.format(typeof value === 'string' ? new Date(value) : value)
}

function dayIndex(day: string): number {
  const [year = 0, month = 1, date = 1] = day.split('-').map(Number)
  return Math.floor(Date.UTC(year, month - 1, date) / 86_400_000)
}

// Day 1 is the stocking day. Before the stocking day (a start in the future by a few minutes
// over midnight) the number never goes below 1.
export function batchDayNumber(startedAt: string, now: Date = new Date()): number {
  return Math.max(1, dayIndex(dhakaDay(now)) - dayIndex(dhakaDay(startedAt)) + 1)
}