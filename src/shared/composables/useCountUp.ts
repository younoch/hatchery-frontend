import { onScopeDispose, ref, watch, type Ref } from 'vue'

// Tweens a numeric value toward its source with an ease-out curve, so a metric that just
// changed counts to the new number instead of jumping. `null` means "no value" and passes
// through untouched (the caller shows its own placeholder); the last real number is kept so
// the next value still animates from it. Honors reduced-motion.
export function useCountUp(source: Ref<number | null>, duration = 600): Ref<number | null> {
  const shown = ref<number | null>(source.value)
  let last = source.value
  let frame = 0
  const reduced =
    typeof window !== 'undefined' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches

  watch(source, (to, from) => {
    cancelAnimationFrame(frame)
    if (to === null) {
      shown.value = null
      return
    }
    if (reduced) {
      shown.value = to
      last = to
      return
    }
    const begin = from ?? last ?? to
    last = to
    if (begin === to) {
      shown.value = to
      return
    }
    const start = performance.now()
    const step = (now: number) => {
      const p = Math.min(1, (now - start) / duration)
      shown.value = begin + (to - begin) * (1 - Math.pow(1 - p, 3))
      if (p < 1) frame = requestAnimationFrame(step)
    }
    frame = requestAnimationFrame(step)
  })

  onScopeDispose(() => cancelAnimationFrame(frame))
  return shown
}
