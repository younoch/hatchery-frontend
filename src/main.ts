import { createApp } from 'vue'
import { createPinia } from 'pinia'
import './style.css'
import '@/shared/utils/env'
import App from './App.vue'
import { i18n } from './shared/i18n'
import { getInitialLanguage } from '@/shared/composables/useLanguage'
import { cleanupSyncedReadings, requestPersistentStorage } from '@/shared/storage/readings'
import { router } from './router'
import { initPwa } from '@/shared/composables/usePwa'
import { wakeServer } from '@/shared/api/healthApi'
import { markServerAnswered } from '@/shared/api/serverStatus'
import { startSync } from '@/shared/lib/syncRunner'
import { startTankSync } from '@/shared/lib/tankSync'
import { useErrorStore } from '@/shared/stores/errorStore'

const initialLang = getInitialLanguage()
document.documentElement.lang = initialLang

const app = createApp(App)
app.use(createPinia())
app.use(i18n)
app.use(router)

const { report } = useErrorStore()
app.config.errorHandler = (err, _instance, info) => {
  report(err, `vue:${info}`)
}
window.addEventListener('unhandledrejection', event => {
  report(event.reason, 'unhandledrejection')
})
i18n.global.locale.value = initialLang

const startupWindow = window as Window & {
  __serverWakeSent?: boolean
  __serverWakePromise?: Promise<boolean>
  __serverWakeStartedAt?: number
}

// The raw health request of index.html does not go through request(): tell the status module
// that the server answered, so the first real request does not wait as if it were asleep.
void startupWindow.__serverWakePromise?.then(isHealthy => {
  if (isHealthy) markServerAnswered()
})

function waitForStartupHealth(): Promise<void> {
  const healthPromise = startupWindow.__serverWakePromise
  if (!startupWindow.__serverWakeSent || !healthPromise) return Promise.resolve()

  const startedAt = startupWindow.__serverWakeStartedAt ?? performance.now()
  const remainingMs = Math.max(0, 4000 - (performance.now() - startedAt))
  if (remainingMs === 0) return Promise.resolve()

  return new Promise(resolve => {
    const timeoutId = window.setTimeout(resolve, remainingMs)
    void healthPromise.then(isHealthy => {
      if (!isHealthy) return
      window.clearTimeout(timeoutId)
      const splash = document.getElementById('splash')
      if (!splash) {
        resolve()
        return
      }

      const finishDuration = window.matchMedia('(prefers-reduced-motion: reduce)').matches
        ? 0
        : Math.min(120, remainingMs)
      splash.style.setProperty('--splash-finish-duration', `${finishDuration}ms`)
      splash.classList.add('is-complete')
      window.setTimeout(resolve, finishDuration)
    })
  })
}

app.mount('#app')
// Keep the splash over the cold start, but never wait more than four seconds for health.
void Promise.all([router.isReady(), waitForStartupHealth()]).then(() => {
  requestAnimationFrame(() => document.getElementById('splash')?.remove())
})
// index.html already fired /health before first paint; only wake again if that did not run.
if (!startupWindow.__serverWakeSent) void wakeServer()
void requestPersistentStorage()
void cleanupSyncedReadings()
startTankSync(router)
startSync()
initPwa()
