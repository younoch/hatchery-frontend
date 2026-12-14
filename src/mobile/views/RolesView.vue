<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { storeToRefs } from 'pinia'
import { useI18n } from 'vue-i18n'
import { useRouter } from 'vue-router'

import { Pencil } from '@lucide/vue'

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
import { shownPermissionCount } from '@/shared/config/permissions'
import { useToast } from '@/shared/composables/useToast'
import { useAuthStore } from '@/shared/stores/authStore'
import { useRoleStore } from '@/shared/stores/roleStore'

const { t } = useI18n()
const auth = useAuthStore()
const router = useRouter()
const toast = useToast()
const roleStore = useRoleStore()
const { items, checkedAt, loading } = storeToRefs(roleStore)

function edit(id: string): void {
  void router.push(`/m/manage/roles/${id}`)
}

const canUse = computed(
  () => auth.canUseOrganization && auth.hasPermission('organization-role:write'),
)
// False until the first load has read the local copy, so an empty list does not flash.
const ready = ref(false)
const errorKey = ref<string | null>(null)

// The local copy shows at once; online, it is made current (decision 2026-12-11). With a copy on
// screen an error is a toast; without one it is the page message.
async function load(force = false): Promise<void> {
  errorKey.value = null
  try {
    await roleStore.load(force)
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

onMounted(() => {
  if (canUse.value) void load()
})
</script>

<template>
  <StateMessage v-if="!canUse">{{ t('manage.noAccess') }}</StateMessage>
  <StateMessage v-else-if="errorKey && items.length === 0">
    {{ t(errorKey) }}
    <template #action>
      <Button :disabled="loading" @click="load(true)">{{ t('manage.retry') }}</Button>
    </template>
  </StateMessage>
  <PageBody v-else>
    <FieldGrid :cols="1">
      <LastUpdatedBar icon-refresh :checked-at="checkedAt" :loading="loading" @refresh="load(true)" />
      <p
        v-if="items.length === 0 && (!ready || loading)"
        class="text-center text-caption text-muted-foreground"
      >
        {{ t('manage.loading') }}
      </p>
      <CardList v-else :empty="items.length === 0" empty-key="manage.noRoles">
        <li v-for="role in items" :key="role.id">
          <Card>
            <FieldGrid :cols="1" class="gap-s-2">
              <div class="flex items-start justify-between gap-s-2">
                <div class="min-w-[0]">
                  <p class="text-body font-semibold text-foreground [overflow-wrap:anywhere]">
                    {{ role.name }}
                  </p>
                  <p class="text-caption text-muted-foreground">
                    {{ t('manage.permissionCount', { count: shownPermissionCount(role.permissions) }) }}
                  </p>
                </div>
                <IconButton v-if="role.editable" variant="secondary" size="sm" :label="t('manage.edit')"
                  @click="edit(role.id)">
                  <Pencil :size="18" aria-hidden="true" />
                </IconButton>
              </div>
              <p v-if="!role.editable" class="text-caption text-muted-foreground">
                {{ t('manage.readOnlyRole') }}
              </p>
            </FieldGrid>
          </Card>
        </li>
      </CardList>
    </FieldGrid>
  </PageBody>
</template>