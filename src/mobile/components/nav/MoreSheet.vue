<script setup lang="ts">
import { ref, type Component } from 'vue'
import { useI18n } from 'vue-i18n'
import { useRouter } from 'vue-router'
import { Check, ChevronRight, Download, Eraser, Fish, LogOut, Monitor, ShieldCheck, Users } from '@lucide/vue'

import Sheet from '@/shared/components/ui/Sheet.vue'
import { useClearCache } from '@/shared/composables/useClearCache'
import { useDeviceClass } from '@/shared/composables/useDeviceClass'
import { useLogout } from '@/shared/composables/useLogout'
import { useManagementEntries } from '@/shared/composables/useManagementEntries'
import { useOnlineStatus } from '@/shared/composables/useOnlineStatus'
import { usePwa } from '@/shared/composables/usePwa'

defineProps<{ bottomOffset?: number }>()

const { t } = useI18n()
const { toggleDeviceClass } = useDeviceClass()
const { offlineReady, canInstall, install } = usePwa()
const { isOnline } = useOnlineStatus()
const { requestLogout } = useLogout()
const { requestClear } = useClearCache()
const router = useRouter()
const entries = useManagementEntries()
const open = ref(false)

// Icon per management entry id (see useManagementEntries).
const ENTRY_ICONS: Record<string, Component> = {
  users: Users,
  tanks: Fish,
  roles: ShieldCheck,
}

function go(path: string) {
  open.value = false
  void router.push(path)
}

function switchDevice() {
  open.value = false
  toggleDeviceClass()
}

async function clearCache() {
  open.value = false
  await requestClear()
}

async function logout() {
  open.value = false
  await requestLogout()
}
</script>

<template>
  <Sheet v-model:open="open" :title="t('nav.more')" :bottom-offset="bottomOffset">
    <template #trigger>
      <slot name="trigger" />
    </template>

    <div class="flex flex-col divide-y divide-border overflow-hidden rounded-card border border-border">
      <button v-if="canInstall" type="button"
        class="flex h-control w-full items-center gap-s-3 px-s-3 text-start transition-colors hover:bg-muted active:bg-border focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-focus"
        @click="install">
        <span
          class="grid h-small aspect-square shrink-0 place-items-center rounded-control bg-primary-50 text-accent">
          <Download :size="18" aria-hidden="true" />
        </span>
        <span class="flex-1 text-body font-medium text-foreground">{{ t('pwa.install') }}</span>
        <ChevronRight :size="18" aria-hidden="true" class="shrink-0 text-muted-foreground" />
      </button>

      <button v-for="entry in entries" :key="entry.id" type="button"
        class="flex h-control w-full items-center gap-s-3 px-s-3 text-start transition-colors hover:bg-muted active:bg-border focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-focus"
        @click="go(entry.path)">
        <span
          class="grid h-small aspect-square shrink-0 place-items-center rounded-control bg-primary-50 text-accent">
          <component :is="ENTRY_ICONS[entry.id]" :size="18" aria-hidden="true" />
        </span>
        <span class="flex-1 text-body font-medium text-foreground">{{ t(entry.labelKey) }}</span>
        <ChevronRight :size="18" aria-hidden="true" class="shrink-0 text-muted-foreground" />
      </button>

      <button type="button"
        class="flex h-control w-full items-center gap-s-3 px-s-3 text-start transition-colors hover:bg-muted active:bg-border focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-focus"
        @click="switchDevice">
        <span
          class="grid h-small aspect-square shrink-0 place-items-center rounded-control bg-primary-50 text-accent">
          <Monitor :size="18" aria-hidden="true" />
        </span>
        <span class="flex-1 text-body font-medium text-foreground">{{ t('device.switchToDesktop') }}</span>
        <ChevronRight :size="18" aria-hidden="true" class="shrink-0 text-muted-foreground" />
      </button>

      <button v-if="isOnline" type="button"
        class="flex h-control w-full items-center gap-s-3 px-s-3 text-start transition-colors hover:bg-muted active:bg-border focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-focus"
        @click="clearCache">
        <span
          class="grid h-small aspect-square shrink-0 place-items-center rounded-control bg-primary-50 text-accent">
          <Eraser :size="18" aria-hidden="true" />
        </span>
        <span class="flex-1 text-body font-medium text-foreground">{{ t('cache.action') }}</span>
        <ChevronRight :size="18" aria-hidden="true" class="shrink-0 text-muted-foreground" />
      </button>

      <button type="button"
        class="flex h-control w-full items-center gap-s-3 px-s-3 text-start transition-colors hover:bg-muted active:bg-border focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-focus"
        @click="logout">
        <span
          class="grid h-small aspect-square shrink-0 place-items-center rounded-control bg-danger-soft text-sync-failed">
          <LogOut :size="18" aria-hidden="true" />
        </span>
        <span class="flex-1 text-body font-medium text-danger">{{ t('auth.logout') }}</span>
      </button>
    </div>

    <template #footer>
      <p v-if="offlineReady"
        class="flex items-center justify-center gap-s-2 bg-success-soft px-s-4 py-s-3 text-caption font-medium text-sync-synced">
        <Check :size="16" aria-hidden="true" class="shrink-0" />
        <span>{{ t('pwa.offlineReady') }}</span>
      </p>
    </template>
  </Sheet>
</template>
