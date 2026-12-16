<script setup lang="ts">
import { liveQuery } from 'dexie'
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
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
import Button from '@/shared/components/ui/Button.vue'
import IconButton from '@/shared/components/ui/IconButton.vue'
import Field from '@/shared/components/ui/Field.vue'
import Select from '@/shared/components/ui/Select.vue'
import CardList from '@/shared/components/layout/CardList.vue'
import FieldGrid from '@/shared/components/layout/FieldGrid.vue'
import PageBody from '@/shared/components/layout/PageBody.vue'
import SectionStack from '@/shared/components/layout/SectionStack.vue'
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
import type { OrgReading } from '@/shared/schemas/readingList.schema'
import { authorName, loadOrganizationHistory } from '@/shared/lib/chart/orgChartData'
import { requireUserId } from '@/shared/composables/useCurrentUserId'
import { useOnlineStatus } from '@/shared/composables/useOnlineStatus'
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
const { isOnline } = useOnlineStatus()
const userId = requireUserId()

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
const ownReadingsById = computed(() => {
  const byId = new Map<string, Reading>()
  for (const reading of readings.value) byId.set(reading.id, reading)
  return byId
})
const organizationReadings = ref<OrgReading[]>([])
const filteredOrganizationReadings = ref<OrgReading[]>([])
const organizationLoaded = ref(false)
const organizationLoading = ref(false)
const organizationErrorKey = ref<string | null>(null)
const authorId = ref('all')
const hasScrolled = ref(false)
let organizationLoadToken = 0
let scrollContainer: HTMLElement | null = null

function updateScrollShadow(): void {
  hasScrolled.value = (scrollContainer?.scrollTop ?? 0) > 0
}

const authorFilterClass = computed(
  () =>
    `author-filter-sticky z-10 bg-background transition-shadow${hasScrolled.value ? ' shadow-sm' : ''}`
)

const canReadOrganization = computed(
  () => auth.canUseOrganization && auth.hasPermission('reading:read-all')
)

const authorOptions = computed(() => {
  const authors = new Map<string, string>()
  for (const reading of organizationReadings.value) {
    authors.set(reading.createdBy.id, authorName(reading))
  }
  return [
    { label: t('dashboard.everyone'), value: 'all' },
    ...[...authors].map(([value, label]) => ({ value, label })),
  ]
})

interface HistoryEntry {
  reading: Reading
  initials: string
  badgeClass: string
  authorName: string
}

const AUTHOR_BADGE_CLASSES = [
  'bg-author-1-soft text-author-1',
  'bg-author-2-soft text-author-2',
  'bg-author-3-soft text-author-3',
  'bg-author-4-soft text-author-4',
  'bg-author-5-soft text-author-5',
  'bg-author-6-soft text-author-6',
] as const

function authorBadgeClass(authorId: string): string {
  let hash = 0
  for (const character of authorId) {
    hash = (hash * 31 + character.charCodeAt(0)) >>> 0
  }
  return AUTHOR_BADGE_CLASSES[hash % AUTHOR_BADGE_CLASSES.length]
}

function authorInitials(name: string | null, username: string): string {
  const fullName = name?.trim()
  const words = fullName ? fullName.split(/\s+/) : []
  const letters =
    words.length > 1
      ? words.slice(0, 2).map(word => Array.from(word)[0] ?? '')
      : Array.from(fullName || username).slice(0, 2)
  return letters.join('').toLocaleUpperCase(locale.value)
}

function localEntry(reading: Reading): HistoryEntry {
  const name = auth.user?.name?.trim() || auth.user?.username || userId
  return {
    reading,
    initials: authorInitials(auth.user?.name ?? null, auth.user?.username ?? userId),
    badgeClass: authorBadgeClass(userId),
    authorName: name,
  }
}

function organizationEntry(reading: OrgReading): HistoryEntry {
  const local = ownReadingsById.value.get(reading.id)
  return {
    reading:
      local && local.status !== 'synced'
        ? local
        : {
            id: reading.id,
            tankId: reading.tankId,
            ph: reading.ph,
            temperatureC: reading.temperatureC,
            salinityPpt: reading.salinityPpt,
            oxygenMgL: reading.oxygenMgL,
            ...(reading.note ? { note: reading.note } : {}),
            recordedAt: reading.recordedAt,
            syncedAt: reading.syncedAt,
            status: 'synced',
            createdById: reading.createdBy.id,
            isLate: false,
            needsReview: false,
            ...(reading.updatedAt ? { updatedAt: reading.updatedAt } : {}),
            editableUntil: reading.editableUntil ?? null,
          },
    initials: authorInitials(reading.createdBy.name, reading.createdBy.username),
    badgeClass: authorBadgeClass(reading.createdBy.id),
    authorName: authorName(reading),
  }
}

const visibleEntries = computed(() => {
  if (!canReadOrganization.value || !isOnline.value || !organizationLoaded.value) {
    return readings.value.map(localEntry)
  }
  const entries = filteredOrganizationReadings.value.map(organizationEntry)
  if (authorId.value === 'all' || authorId.value === userId) {
    const seen = new Set(entries.map(entry => entry.reading.id))
    for (const reading of readings.value) {
      if (reading.status !== 'synced' && !seen.has(reading.id)) entries.push(localEntry(reading))
    }
  }
  return entries.sort((a, b) => b.reading.recordedAt.localeCompare(a.reading.recordedAt))
})

async function loadOrganization(userFilter?: string): Promise<void> {
  if (!canReadOrganization.value || !isOnline.value) return
  const token = ++organizationLoadToken
  organizationLoading.value = true
  organizationErrorKey.value = null
  const to = new Date(Date.now() + 10 * 60_000)
  const from = new Date(to.getTime() - 30 * 86_400_000)
  try {
    const result = await loadOrganizationHistory(from, to, userFilter)
    if (token !== organizationLoadToken) return
    if (userFilter) {
      filteredOrganizationReadings.value = result
      return
    }
    organizationReadings.value = result
    filteredOrganizationReadings.value = result
    organizationLoaded.value = true
    if (authorId.value !== 'all' && !result.some(reading => reading.createdBy.id === authorId.value)) {
      authorId.value = 'all'
    }
  } catch (error) {
    if (!(error instanceof ApiError)) throw error
    if (error.kind === 'session_ended') {
      await auth.clearSession()
      return
    }
    if (token !== organizationLoadToken) return
    const key = error.kind === 'network' ? 'manage.needsInternet' : errorMessageKey(error)
    if (organizationLoaded.value || readings.value.length > 0) toast.error(key)
    else organizationErrorKey.value = key
  } finally {
    if (token === organizationLoadToken) organizationLoading.value = false
  }
}

watch(authorId, selected => {
  if (!canReadOrganization.value || !isOnline.value || !organizationLoaded.value) return
  if (selected === 'all') {
    filteredOrganizationReadings.value = organizationReadings.value
    return
  }
  filteredOrganizationReadings.value = organizationReadings.value.filter(
    reading => reading.createdBy.id === selected
  )
  void loadOrganization(selected)
})

watch(
  [canReadOrganization, isOnline],
  ([allowed, online]) => {
    organizationLoadToken += 1
    organizationLoading.value = false
    organizationErrorKey.value = null
    if (allowed && online) {
      void loadOrganization()
      return
    }
    organizationLoaded.value = false
    organizationReadings.value = []
    filteredOrganizationReadings.value = []
    authorId.value = 'all'
  },
  { immediate: true }
)

let unsubscribe: (() => void) | undefined

const tankName = (id: string) => tankStore.nameOf(id) ?? t('water.unknownTank')

// The time left of a window changes while the page stays open: the clock is read again every
// minute. Reading `tick` makes the functions below follow it.
const tick = ref(0)
let tickTimer: number | undefined

function canCorrect(reading: Reading): boolean {
  void tick.value
  return (
    reading.createdById === userId &&
    ownReadingsById.value.has(reading.id) &&
    isCorrectable(reading)
  )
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
const readingToDeleteEntry = computed(
  () => visibleEntries.value.find(entry => entry.reading.id === deleteId.value)
)
const readingToDelete = computed(() => readingToDeleteEntry.value?.reading)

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
  const reading = visibleEntries.value.find(entry => entry.reading.id === id)?.reading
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
  scrollContainer = document.querySelector('main')
  scrollContainer?.addEventListener('scroll', updateScrollShadow, { passive: true })
  updateScrollShadow()

  const subscription = liveQuery(() => listReadings(userId)).subscribe({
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
  scrollContainer?.removeEventListener('scroll', updateScrollShadow)
})
</script>

<template>
  <PageBody>
    <SectionStack>
      <FieldGrid
        v-if="canReadOrganization"
        :cols="1"
        :class="authorFilterClass"
      >
        <Field
          :label="t('dashboard.author')"
          class="flex-row items-center gap-s-2 mb-s-2"
          label-class="shrink-0"
          content-class="w-fit"
        >
          <template #default="{ id, errorId, hasError }">
            <Select
              :id="id"
              v-model="authorId"
              :options="authorOptions"
              class="w-[12rem] max-w-full"
              :disabled="!isOnline || !organizationLoaded || organizationLoading"
              :invalid="hasError"
              :error-id="errorId"
            />
          </template>
        </Field>
      </FieldGrid>
      <p
        v-if="organizationLoading"
        class="text-center text-caption text-muted-foreground"
        role="status"
      >
        {{ t('manage.loading') }}
      </p>
      <StateMessage v-if="organizationErrorKey && visibleEntries.length === 0">
        {{ t(organizationErrorKey) }}
        <template #action>
          <Button :disabled="organizationLoading" @click="loadOrganization()">
            {{ t('manage.retry') }}
          </Button>
        </template>
      </StateMessage>
      <CardList
        v-else
        :empty="visibleEntries.length === 0"
        empty-key="water.historyEmpty"
      >
        <li v-for="entry in visibleEntries" :key="entry.reading.id">
          <Card>
            <FieldGrid :cols="1" class="gap-s-2">
              <div class="flex items-center justify-between gap-s-2">
                <div class="min-w-[0]">
                  <div
                    class="flex flex-wrap items-center gap-s-2 text-label font-medium text-foreground"
                  >
                    <span>
                      {{ formatReadingTime(entry.reading.recordedAt, locale) }}
                    </span>
                    <span class="text-muted-foreground">{{ tankName(entry.reading.tankId) }}</span>
                    <span
                      :class="[
                        'inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-caption font-medium',
                        entry.badgeClass,
                      ]"
                      role="img"
                      :aria-label="`${t('dashboard.author')} ${entry.authorName}`"
                    >
                      {{ entry.initials }}
                    </span>
                  </div>
                  <div
                    v-if="correctionHint(entry.reading)"
                    class="text-caption text-muted-foreground"
                  >
                    {{ correctionHint(entry.reading) }}
                  </div>
                </div>
                <div class="flex shrink-0 items-center gap-s-1">
                  <StatusBadge :status="entry.reading.status" icon-only class="h-small" />
                  <IconButton
                    v-if="
                      entry.reading.status === 'failed' && isFixable(entry.reading.errorCode)
                    "
                    variant="secondary"
                    size="sm"
                    :label="t('water.fixAndResend')"
                    @click="fix(entry.reading.id)"
                  >
                    <RotateCcw :size="20" aria-hidden="true" />
                  </IconButton>
                  <IconButton
                    v-if="canCorrect(entry.reading)"
                    variant="secondary"
                    size="sm"
                    :label="t('water.correct')"
                    @click="correct(entry.reading.id)"
                  >
                    <Pencil :size="20" aria-hidden="true" />
                  </IconButton>
                  <IconButton
                    v-if="entry.reading.status === 'failed' || canCorrect(entry.reading)"
                    variant="red-outline"
                    size="sm"
                    :label="t('water.delete')"
                    @click="askDelete(entry.reading.id)"
                  >
                    <Trash2 :size="20" aria-hidden="true" />
                  </IconButton>
                </div>
              </div>
              <FieldGrid :cols="4" class="gap-s-2">
                <Metric
                  v-for="metric in METRICS"
                  :key="metric.name"
                  :label="t(metric.labelKey)"
                  :value="entry.reading[metric.name]"
                  :unit="metric.unit"
                  class="min-w-0"
                />
              </FieldGrid>
              <p
                v-if="entry.reading.note"
                class="text-caption text-muted-foreground [overflow-wrap:anywhere]"
              >
                {{ entry.reading.note }}
              </p>
              <p
                v-if="entry.reading.status === 'failed'"
                class="text-caption font-medium text-sync-failed"
              >
                {{ t(rejectionMessageKey(entry.reading.errorCode)) }}
              </p>
            </FieldGrid>
          </Card>
        </li>
      </CardList>
    </SectionStack>
    <ConfirmSheet v-model:open="deleteOpen" :title="t('water.deleteTitle')" :message="t('water.deleteMessage')"
      :confirm-label="t('water.deleteConfirm')" :cancel-label="t('water.deleteCancel')" :busy="deleting" compact centered
      @confirm="confirmDelete">
      <Card v-if="readingToDelete" class="flex flex-col gap-s-2">
        <div class="text-label font-medium text-foreground">
          {{ formatReadingTime(readingToDelete.recordedAt, locale) }}
          <span class="text-muted-foreground">{{ tankName(readingToDelete.tankId) }}</span>
        </div>
        <FieldGrid :cols="4" class="gap-s-2">
          <Metric v-for="metric in METRICS" :key="metric.name" :label="t(metric.labelKey)"
            :value="readingToDelete[metric.name]" :unit="metric.unit" class="min-w-0" />
        </FieldGrid>
      </Card>
    </ConfirmSheet>
  </PageBody>
</template>

<style scoped>
.author-filter-sticky {
  position: sticky;
  /* The compact tab row plus its list and PageBody vertical padding. */
  top: calc(var(--small-h) + var(--s-4));
}
</style>
