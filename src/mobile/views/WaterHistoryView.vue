<script setup lang="ts">
import { liveQuery } from 'dexie'
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { useRouter } from 'vue-router'
import { Trash2, Pencil, RotateCcw } from '@lucide/vue'

import { ApiError } from '@/shared/api/apiError'
import { errorMessageKey } from '@/shared/api/errorKey'
import { deleteReading } from '@/shared/api/readingsApi'
import Card from '@/shared/components/Card.vue'
import ConfirmSheet from '@/shared/components/ConfirmSheet.vue'
import Metric from '@/shared/components/Metric.vue'
import StatusBadge from '@/shared/components/StatusBadge.vue'
import IconButton from '@/shared/components/ui/IconButton.vue'
import CardList from '@/shared/components/layout/CardList.vue'
import FieldGrid from '@/shared/components/layout/FieldGrid.vue'
import PageBody from '@/shared/components/layout/PageBody.vue'
import {
  correctionTimeLeft,
  isCorrectable,
  isCorrected,
  WINDOW_CLOSED_AT,
} from '@/shared/lib/correction'
import { formatReadingTime } from '@/shared/lib/datetime'
import { isFixable, rejectionMessageKey } from '@/shared/lib/rejection'
import {
  deleteFailedReading,
  listReadings,
  removeLocalReadings,
  setEditableUntil,
} from '@/shared/storage/readings'
import type { Reading } from '@/shared/storage/db'
import { requireUserId } from '@/shared/composables/useCurrentUserId'
import { useToast } from '@/shared/composables/useToast'
import { useAuthStore } from '@/shared/stores/authStore'
import { useErrorStore } from '@/shared/stores/errorStore'
import { useTankStore } from '@/shared/stores/tankStore'

const { t, locale } = useI18n()
const { report } = useErrorStore()
const tankStore = useTankStore()
const router = useRouter()
const auth = useAuthStore()
const toast = useToast()

// Fix and resend opens the reading form in edit mode.
function fix(id: string) {
  void router.push(`/m/water/edit/${id}`)
}

// A correction needs the server (online only).
function correct(id: string) {
  if (!navigator.onLine) {
    toast.error('water.correctionNeedsInternet')
    return
  }
  fix(id)
}

const METRICS = [
  { name: 'temperatureC', labelKey: 'water.temperature', unit: '°C' },
  { name: 'ph', labelKey: 'water.ph', unit: undefined },
  { name: 'salinityPpt', labelKey: 'water.salinity', unit: 'ppt' },
  { name: 'oxygenMgL', labelKey: 'water.oxygen', unit: 'mg/L' },
] as const

const readings = ref<Reading[]>([])
let unsubscribe: (() => void) | undefined

const tankName = (id: string) => tankStore.nameOf(id) ?? t('water.unknownTank')

// The time left of a window changes while the page stays open: the clock is read again every
// minute. Reading `tick` makes the functions below follow it.
const tick = ref(0)
let tickTimer: number | undefined

function canCorrect(reading: Reading): boolean {
  void tick.value
  return isCorrectable(reading)
}

// One line under the values: "Corrected" and the time left, joined here, not in the template.
function correctionHint(reading: Reading): string | undefined {
  const parts: string[] = []
  if (isCorrected(reading)) parts.push(t('water.corrected'))
  if (canCorrect(reading)) {
    const left = correctionTimeLeft(reading)
    parts.push(t(left.key, { count: left.count }))
  }
  return parts.length > 0 ? parts.join(' · ') : undefined
}

// A failed reading can be deleted after a confirmation; it is not on the server, so nothing is
// lost there.
const deleteId = ref<string | null>(null)
const deleteOpen = ref(false)
const readingToDelete = computed(() => readings.value.find(row => row.id === deleteId.value))

function askDelete(id: string) {
  deleteId.value = id
  deleteOpen.value = true
}

const deleting = ref(false)

function closeDelete() {
  deleteOpen.value = false
  deleteId.value = null
}

// The server refused, or the reading is gone: the phone follows what the server said.
async function onDeleteError(error: ApiError, id: string) {
  if (error.kind === 'session_ended') {
    await auth.clearSession()
    return
  }
  if (error.code === 'reading_not_found') await removeLocalReadings([id])
  else if (error.code === 'edit_window_closed') await setEditableUntil(id, WINDOW_CLOSED_AT)
  else if (error.code === 'not_author') await setEditableUntil(id, null)
  toast.error(errorMessageKey(error))
}

// A failed reading is only on the phone. A synced reading is deleted on the server first (online
// only) and on the phone after that succeeded.
async function confirmDelete() {
  const id = deleteId.value
  const reading = readings.value.find(row => row.id === id)
  if (!id || !reading) {
    closeDelete()
    return
  }
  if (reading.status === 'failed') {
    await deleteFailedReading(id)
    closeDelete()
    return
  }
  if (reading.status !== 'synced') {
    closeDelete()
    return
  }
  if (!navigator.onLine) {
    toast.error('water.correctionNeedsInternet')
    closeDelete()
    return
  }
  deleting.value = true
  try {
    await deleteReading(id)
    await removeLocalReadings([id])
    toast.success('water.deleted')
  } catch (error) {
    // Anything that is not an ApiError is a bug: let the global handler report it.
    if (!(error instanceof ApiError)) throw error
    await onDeleteError(error, id)
  } finally {
    deleting.value = false
    closeDelete()
  }
}

// liveQuery re-runs when the readings table changes, so a new save shows up here at once.
onMounted(() => {
  const subscription = liveQuery(() => listReadings(requireUserId())).subscribe({
    next: rows => {
      readings.value = rows
    },
    error: err => {
      report(err, 'WaterHistoryView:liveQuery')
    },
  })
  unsubscribe = () => subscription.unsubscribe()
  tickTimer = window.setInterval(() => {
    tick.value += 1
  }, 60_000)
})

onBeforeUnmount(() => {
  unsubscribe?.()
  window.clearInterval(tickTimer)
})
</script>

<template>
  <PageBody>
    <CardList :empty="readings.length === 0" empty-key="water.historyEmpty">
      <li v-for="reading in readings" :key="reading.id">
        <Card>
          <FieldGrid :cols="1" class="gap-s-2">
            <div class="flex items-center justify-between gap-s-2">
              <div class="min-w-[0]">
                <div class="text-label font-medium text-foreground">
                  {{ formatReadingTime(reading.recordedAt, locale) }}
                  <span class="text-muted-foreground">{{ tankName(reading.tankId) }}</span>
                </div>
                <div v-if="correctionHint(reading)" class="text-caption text-muted-foreground">
                  {{ correctionHint(reading) }}
                </div>
              </div>
              <div class="flex shrink-0 items-center gap-s-1">
                <StatusBadge :status="reading.status" icon-only class="h-small" />
                <IconButton v-if="reading.status === 'failed' && isFixable(reading.errorCode)" variant="secondary" size="sm"
                  :label="t('water.fixAndResend')" @click="fix(reading.id)">
                  <RotateCcw :size="20" aria-hidden="true" />
                </IconButton>
                <IconButton v-if="canCorrect(reading)" variant="secondary" size="sm" :label="t('water.correct')"
                  @click="correct(reading.id)">
                  <Pencil :size="20" aria-hidden="true" />
                </IconButton>
                <IconButton v-if="reading.status === 'failed' || canCorrect(reading)" variant="red-outline" size="sm"
                  :label="t('water.delete')" @click="askDelete(reading.id)">
                  <Trash2 :size="20" aria-hidden="true" />
                </IconButton>
              </div>
            </div>
            <FieldGrid :cols="4" class="gap-s-2">
              <Metric v-for="metric in METRICS" :key="metric.name" :label="t(metric.labelKey)"
                :value="reading[metric.name]" :unit="metric.unit" class="min-w-0" />
            </FieldGrid>
            <p v-if="reading.note" class="text-caption text-muted-foreground [overflow-wrap:anywhere]">
              {{ reading.note }}
            </p>
            <p v-if="reading.status === 'failed'" class="text-caption font-medium text-sync-failed">
              {{ t(rejectionMessageKey(reading.errorCode)) }}
            </p>
          </FieldGrid>
        </Card>
      </li>
    </CardList>
    <ConfirmSheet v-model:open="deleteOpen" :title="t('water.deleteTitle')" :message="t('water.deleteMessage')"
      :confirm-label="t('water.deleteConfirm')" :cancel-label="t('water.deleteCancel')" :busy="deleting" compact centered
      @confirm="confirmDelete">
      <div v-if="readingToDelete"
        class="flex flex-col gap-s-2 rounded-control border border-border bg-background px-s-3 py-s-2">
        <div class="text-label font-medium text-foreground">
          {{ formatReadingTime(readingToDelete.recordedAt, locale) }}
          <span class="text-muted-foreground">{{ tankName(readingToDelete.tankId) }}</span>
        </div>
        <FieldGrid :cols="4" class="gap-s-2">
          <Metric v-for="metric in METRICS" :key="metric.name" :label="t(metric.labelKey)"
            :value="readingToDelete[metric.name]" :unit="metric.unit" class="min-w-0" />
        </FieldGrid>
      </div>
    </ConfirmSheet>
  </PageBody>
</template>
