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

app.mount('#app')
void wakeServer()
void requestPersistentStorage()
void cleanupSyncedReadings()
startTankSync(router)
startSync()
initPwa()
