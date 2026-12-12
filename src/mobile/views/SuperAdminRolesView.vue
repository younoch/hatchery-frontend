<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { useRouter } from 'vue-router'

import Button from '@/shared/components/ui/Button.vue'
import Card from '@/shared/components/Card.vue'
import CardList from '@/shared/components/layout/CardList.vue'
import FieldGrid from '@/shared/components/layout/FieldGrid.vue'
import PageBody from '@/shared/components/layout/PageBody.vue'
import StateMessage from '@/shared/components/layout/StateMessage.vue'
import { ApiError } from '@/shared/api/apiError'
import { errorMessageKey } from '@/shared/api/errorKey'
import { fetchRoleTemplates } from '@/shared/api/roleTemplatesApi'
import { shownPermissionCount } from '@/shared/config/permissions'
import type { RoleTemplate } from '@/shared/schemas/roleTemplate.schema'
import { useAuthStore } from '@/shared/stores/authStore'

// The super admin's list of role templates (Step 34). Reached only by typing the URL or from the
// other super admin pages; nothing outside them links here. Online only, no local copy.
const { t } = useI18n()
const auth = useAuthStore()
const router = useRouter()

const canUse = computed(() => auth.user?.isSuperAdmin === true)
const items = ref<RoleTemplate[]>([])
const loading = ref(false)
// False until the first load ended, so an empty list does not flash.
const ready = ref(false)
const errorKey = ref<string | null>(null)

// The `admin` template cannot be changed here: the app does not know how the backend treats it.
function isAdminTemplate(role: RoleTemplate): boolean {
  return role.name.toLowerCase() === 'admin'
}

async function load(): Promise<void> {
  if (loading.value) return
  errorKey.value = null
  if (!navigator.onLine) {
    errorKey.value = 'manage.needsInternet'
    ready.value = true
    return
  }
  loading.value = true
  try {
    items.value = await fetchRoleTemplates()
  } catch (error) {
    // Anything that is not an ApiError is a bug: let the global handler report it.
    if (!(error instanceof ApiError)) throw error
    if (error.kind === 'session_ended') {
      await auth.clearSession()
      return
    }
    errorKey.value = error.kind === 'network' ? 'manage.needsInternet' : errorMessageKey(error)
  } finally {
    loading.value = false
    ready.value = true
  }
}

onMounted(() => {
  if (canUse.value) void load()
})
</script>

<template>
  <StateMessage v-if="!canUse">{{ t('manage.noAccess') }}</StateMessage>
  <StateMessage v-else-if="errorKey">
    {{ t(errorKey) }}
    <template #action>
      <Button :disabled="loading" @click="load">{{ t('manage.retry') }}</Button>
    </template>
  </StateMessage>
  <PageBody v-else>
    <FieldGrid :cols="1">
      <Button variant="secondary" @click="router.push('/m/super-admin/roles/new')">
        {{ t('superAdmin.newRole') }}
      </Button>
      <Button variant="secondary" @click="router.push('/m/super-admin')">
        {{ t('superAdmin.title') }}
      </Button>
      <p
        v-if="items.length === 0 && (!ready || loading)"
        class="text-center text-caption text-muted-foreground"
      >
        {{ t('manage.loading') }}
      </p>
      <CardList v-else :empty="items.length === 0" empty-key="superAdmin.noRoleTemplates">
        <li v-for="role in items" :key="role.id">
          <Card>
            <FieldGrid :cols="1">
              <p class="text-body font-semibold text-foreground [overflow-wrap:anywhere]">
                {{ role.name }}
              </p>
              <p class="text-caption text-muted-foreground">
                {{ t('manage.permissionCount', { count: shownPermissionCount(role.permissions) }) }}
              </p>
              <p v-if="isAdminTemplate(role)" class="text-caption text-muted-foreground">
                {{ t('manage.readOnlyRole') }}
              </p>
              <Button
                v-else
                variant="secondary"
                size="sm"
                @click="router.push(`/m/super-admin/roles/${role.id}`)"
              >
                {{ t('manage.edit') }}
              </Button>
            </FieldGrid>
          </Card>
        </li>
      </CardList>
    </FieldGrid>
  </PageBody>
</template>