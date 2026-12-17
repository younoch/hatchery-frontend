import { z } from 'zod'

// Why the last session ended, kept in localStorage (it holds no secret and must survive the
// clearing of IndexedDB) so that the login page can say it and the code can be quoted to the
// backend. Removed at the next login.
const KEY = 'hatchery.lastSessionEnd'

const sessionEndSchema = z.object({ code: z.string(), at: z.string() })

export type SessionEnd = z.infer<typeof sessionEndSchema>

export function recordSessionEnd(code: string): void {
  try {
    const value: SessionEnd = { code, at: new Date().toISOString() }
    localStorage.setItem(KEY, JSON.stringify(value))
  } catch {
    // Storage may be unavailable: the reason is only a hint.
  }
}

export function readSessionEnd(): SessionEnd | null {
  try {
    const raw = localStorage.getItem(KEY)
    if (!raw) return null
    const parsed = sessionEndSchema.safeParse(JSON.parse(raw))
    return parsed.success ? parsed.data : null
  } catch {
    return null
  }
}

export function clearSessionEnd(): void {
  try {
    localStorage.removeItem(KEY)
  } catch {
    // See above.
  }
}
