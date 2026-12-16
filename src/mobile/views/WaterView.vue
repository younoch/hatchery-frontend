<script setup lang="ts">
import { liveQuery } from 'dexie'
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { useRoute } from 'vue-router'

import WaterEntryView from '@/mobile/views/WaterEntryView.vue'
import WaterHistoryView from '@/mobile/views/WaterHistoryView.vue'
import PageBody from '@/shared/components/layout/PageBody.vue'
import Tabs from '@/shared/components/ui/Tabs.vue'
import { useErrorStore } from '@/shared/stores/errorStore'
import { requireUserId } from '@/shared/composables/useCurrentUserId'
import { countUnsyncedReadings } from '@/shared/storage/readings'

const { t } = useI18n()
const { report } = useErrorStore()
const route = useRoute()
// The history tab is the default; `?tab=new` opens the entry form (after fixing a failed
// reading the user comes back with `?tab=history`, which is also the default).
const tab = ref(route.query.tab === 'new' ? 'new' : 'history')
const unsyncedCount = ref(0)
const items = computed(() => [
  { label: t('water.tabNew'), value: 'new' },
  {
    label:
      unsyncedCount.value > 0
        ? t('water.tabHistoryCount', { count: unsyncedCount.value })
        : t('water.tabHistory'),
    value: 'history',
  },
])

let unsubscribe: (() => void) | undefined

onMounted(() => {
  const subscription = liveQuery(() => countUnsyncedReadings(requireUserId())).subscribe({
    next: count => {
      unsyncedCount.value = count
    },
    error: err => {
      report(err, 'WaterView:liveQuery')
    },
  })
  unsubscribe = () => subscription.unsubscribe()
})

onBeforeUnmount(() => unsubscribe?.())
</script>

<template>
  <div class="flex h-max min-h-[100%] flex-col">
    <div class="water-tab-sticky">
      <PageBody>
        <Tabs v-model="tab" :items="items" class="gap-0" />
      </PageBody>
    </div>

    <!-- v-show, not v-if: the form stays mounted so typed values and confirmations survive a tab switch -->
    <div v-show="tab === 'new'" class="flex flex-1 flex-col">
      <WaterEntryView @saved="tab = 'history'" />
    </div>
    <div v-show="tab === 'history'" class="flex-1">
      <WaterHistoryView />
    </div>
  </div>
</template>

<style scoped>
.water-tab-sticky {
  position: sticky;
  top: 0;
  z-index: 20;
  align-self: flex-start;
  flex: 0 0 auto;
  width: 100%;
  background-color: var(--color-background);
}
</style>
