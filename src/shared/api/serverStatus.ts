import { computed, ref } from 'vue'

// The free Render server sleeps after about 15 minutes without a request and needs up to a minute
// to wake (Step 30). Vercel waits up to 120 seconds for a proxied backend, so 90 fits.
const AWAKE_WINDOW_MS = 12 * 60_000
export const LONG_TIMEOUT_MS = 90_000
// A long wait shows the "server is starting" banner only after this long.
const SLOW_AFTER_MS = 4_000

// When the server last answered (any HTTP answer below 500). Null: not since the app started.
let lastAnswerAt: number | null = null
// How many requests with the long timeout have been waiting longer than SLOW_AFTER_MS.
const slowWaits = ref(0)

// True while a request waits for a server that may be asleep: the banner shows it.
export const serverWaking = computed(() => slowWaits.value > 0)

// More than 12 minutes without an answer, or none yet: the server may be asleep.
export function serverMayBeAsleep(): boolean {
  if (lastAnswerAt === null) return true
  const silent = Date.now() - lastAnswerAt
  // A negative value means the phone clock moved back: wait long to be safe.
  return silent < 0 || silent > AWAKE_WINDOW_MS
}

export function markServerAnswered(): void {
  lastAnswerAt = Date.now()
}

// Starts counting a long wait; the returned function ends it.
export function watchLongWait(): () => void {
  let counted = false
  const timer = setTimeout(() => {
    counted = true
    slowWaits.value += 1
  }, SLOW_AFTER_MS)
  return () => {
    clearTimeout(timer)
    if (counted) slowWaits.value -= 1
  }
}