<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { storeToRefs } from 'pinia'
import { useI18n } from 'vue-i18n'
import { useRouter } from 'vue-router'

import { Pencil, UserPlus } from '@lucide/vue'

import Button from '@/shared/components/ui/Button.vue'
import IconButton from '@/shared/components/ui/IconButton.vue'
import Card from '@/shared/components/Card.vue'
import LastUpdatedBar from '@/shared/components/LastUpdatedBar.vue'
import CardList from '@/shared/components/layout/CardList.vue'
import FieldGrid from '@/shared/components/layout/FieldGrid.vue'
import PageBody from '@/shared/components/layout/PageBody.vue'
import StateMessage from '@/shared/components/layout/StateMessage.vue'
import { ApiError } from '@/shared/api/apiError'
import { errorMessageKey } from '@/shared/api/errorKey'
import { useToast } from '@/shared/composables/useToast'
import { isOrgAdmin } from '@/shared/lib/userRole'
import type { ManagedUser } from '@/shared/schemas/user.schema'
import { useAuthStore } from '@/shared/stores/authStore'
import { useUserStore } from '@/shared/stores/userStore'

const { t } = useI18n()
const auth = useAuthStore()
const toast = useToast()
const router = useRouter()
const canCreate = computed(() => auth.hasPermission('user:create'))
const canEdit = computed(() => auth.hasPermission('user:write'))

// The admin's own account cannot be changed here (the backend answers cannot_target_self).
function edit(id: string): void {
  void router.push(`/m/manage/users/${id}`)
}

const userStore = useUserStore()
const { items, checkedAt, loading } = storeToRefs(userStore)
// False until the first load has read the local copy, so an empty list does not flash.
const ready = ref(false)
const errorKey = ref<string | null>(null) // shown instead of the list while it is empty

// The local copy shows at once; online, it is made current (decision 2026-12-11). With a copy on
// screen an error is a toast; without one it is the page message.
async function load(force = false): Promise<void> {
  errorKey.value = null
  try {
    await userStore.load(force)
    if (items.value.length === 0 && !navigator.onLine) errorKey.value = 'manage.needsInternet'
  } catch (error) {
    // Anything that is not an ApiError is a bug: let the global handler report it.
    if (!(error instanceof ApiError)) throw error
    if (error.kind === 'session_ended') {
      await auth.clearSession()
      return
    }
    const key = error.kind === 'network' ? 'manage.needsInternet' : errorMessageKey(error)
    if (items.value.length > 0) toast.error(key)
    else errorKey.value = key
  } finally {
    ready.value = true
  }
}

// The username and the role on one line.
function subtitle(user: ManagedUser): string {
  return `${user.username} · ${user.role?.name ?? t('manage.noRole')}`
}

onMounted(() => void load())
</script>

<template>
  <StateMessage v-if="errorKey && items.length === 0">
    {{ t(errorKey) }}
    <template #action>
      <Button :disabled="loading" @click="load(true)">{{ t('manage.retry') }}</Button>
    </template>
  </StateMessage>
  <PageBody v-else>
    <div class="flex items-center gap-s-2">
      <LastUpdatedBar class="min-w-0 flex-1" icon-refresh :checked-at="checkedAt" :loading="loading"
        @refresh="load(true)" />
      <IconButton v-if="canCreate" variant="secondary" size="sm" :label="t('manage.newUser')"
        @click="router.push('/m/manage/users/new')">
        <UserPlus :size="20" aria-hidden="true" />
      </IconButton>
    </div>
    <p
      v-if="items.length === 0 && (!ready || loading)"
      class="text-center text-caption text-muted-foreground"
    >
      {{ t('manage.loading') }}
    </p>
    <CardList v-else :empty="items.length === 0" empty-key="manage.noUsers">
      <li v-for="user in items" :key="user.id">
        <Card>
          <FieldGrid :cols="1" class="gap-s-2">
            <div class="flex items-start justify-between gap-s-2">
              <div class="min-w-[0]">
                <p class="text-body font-semibold text-foreground [overflow-wrap:anywhere]">
                  {{ user.name || user.username }}
                </p>
                <p class="text-caption text-muted-foreground [overflow-wrap:anywhere]">
                  {{ subtitle(user) }}
                </p>
              </div>
              <IconButton v-if="canEdit && user.id !== auth.user?.id && !isOrgAdmin(user)" variant="secondary"
                size="sm" :label="t('manage.edit')" @click="edit(user.id)">
                <Pencil :size="18" aria-hidden="true" />
              </IconButton>
            </div>
            <p class="text-caption text-muted-foreground [overflow-wrap:anywhere]">
              {{ user.email ?? t('profile.notProvided') }}
            </p>
            <p v-if="!user.isActive" class="text-caption font-medium text-sync-failed">
              {{ t('manage.inactive') }}
            </p>
            <p v-if="user.mustChangePassword" class="text-caption font-medium text-sync-pending">
              {{ t('manage.mustChange') }}
            </p>
          </FieldGrid>
        </Card>
      </li>
    </CardList>
  </PageBody>
</template>