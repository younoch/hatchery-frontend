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
import { fetchOrganizations } from '@/shared/api/organizationsApi'
import { useToast } from '@/shared/composables/useToast'
import type { OrganizationListItem } from '@/shared/schemas/organization.schema'
import { useAuthStore } from '@/shared/stores/authStore'

// The super admin's list of organizations (Step 33). Reached only by typing the URL: nothing
// links here. Online only, no local copy; the router guard and the backend's 403 are the protection.
const PAGE_SIZE = 50

const { t } = useI18n()
const auth = useAuthStore()
const router = useRouter()
const toast = useToast()

const canUse = computed(() => auth.user?.isSuperAdmin === true)
const items = ref<OrganizationListItem[]>([])
const hasNextPage = ref(false)
const nextPage = ref(1)
const loading = ref(false)
// False until the first load ended, so an empty list does not flash.
const ready = ref(false)
const errorKey = ref<string | null>(null) // shown instead of the list while it is empty

// Loads the next page (the first one when the list is empty). With organizations on screen an
// error is a toast; without any it is the page message.
async function loadPage(): Promise<void> {
  if (loading.value) return
  errorKey.value = null
  if (!navigator.onLine) {
    if (items.value.length > 0) toast.error('manage.needsInternet')
    else errorKey.value = 'manage.needsInternet'
    ready.value = true
    return
  }
  loading.value = true
  try {
    const result = await fetchOrganizations({ page: nextPage.value, pageSize: PAGE_SIZE })
    items.value = [...items.value, ...result.items]
    hasNextPage.value = result.meta.hasNextPage
    nextPage.value = result.meta.page + 1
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
    loading.value = false
    ready.value = true
  }
}

onMounted(() => {
  if (canUse.value) void loadPage()
})
</script>

<template>
  <StateMessage v-if="!canUse">{{ t('manage.noAccess') }}</StateMessage>
  <StateMessage v-else-if="errorKey && items.length === 0">
    {{ t(errorKey) }}
    <template #action>
      <Button :disabled="loading" @click="loadPage">{{ t('manage.retry') }}</Button>
    </template>
  </StateMessage>
  <PageBody v-else>
    <FieldGrid :cols="1">
      <Button variant="secondary" @click="router.push('/m/super-admin/new')">
        {{ t('superAdmin.new') }}
      </Button>
      <Button variant="secondary" @click="router.push('/m/super-admin/roles')">
        {{ t('superAdmin.rolesTitle') }}
      </Button>
      <p
        v-if="items.length === 0 && (!ready || loading)"
        class="text-center text-caption text-muted-foreground"
      >
        {{ t('manage.loading') }}
      </p>
      <CardList v-else :empty="items.length === 0" empty-key="superAdmin.noOrganizations">
        <li v-for="organization in items" :key="organization.id">
          <Card>
            <FieldGrid :cols="1">
              <p class="text-body font-semibold text-foreground [overflow-wrap:anywhere]">
                {{ organization.name }}
              </p>
              <p class="text-caption text-muted-foreground [overflow-wrap:anywhere]">
                {{ organization.id }}
              </p>
            </FieldGrid>
          </Card>
        </li>
      </CardList>
      <Button v-if="hasNextPage" variant="secondary" :disabled="loading" @click="loadPage">
        {{ t('manage.loadMore') }}
      </Button>
    </FieldGrid>
  </PageBody>
</template>