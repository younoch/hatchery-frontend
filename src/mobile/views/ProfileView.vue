<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { useRouter } from 'vue-router'
import { Pencil } from '@lucide/vue'

import Card from '@/shared/components/Card.vue'
import FormSection from '@/shared/components/layout/FormSection.vue'
import PageBody from '@/shared/components/layout/PageBody.vue'
import SectionStack from '@/shared/components/layout/SectionStack.vue'
import IconButton from '@/shared/components/ui/IconButton.vue'
import { ORG_PERMISSIONS } from '@/shared/config/permissions'
import { useAuthStore } from '@/shared/stores/authStore'

const { t } = useI18n()
const router = useRouter()
const auth = useAuthStore()
const user = computed(() => auth.user)

const displayName = computed(() => user.value?.name?.trim() || user.value?.username || '')
const initial = computed(() => displayName.value.charAt(0).toUpperCase() || '?')

const roleText = computed(() => {
  const current = user.value
  if (!current) return ''
  if (current.isSuperAdmin) return t('profile.superAdmin')
  return current.roleName ?? '—'
})

const permissionRows = computed(() => {
  const order = new Map<string, number>(ORG_PERMISSIONS.map((item, index) => [item.key, index]))
  const labelByKey = new Map<string, string>(
    ORG_PERMISSIONS.map(item => [item.key, item.labelKey])
  )
  return [...(user.value?.permissions ?? [])]
    .sort((a, b) => (order.get(a) ?? 999) - (order.get(b) ?? 999))
    .map(key => {
      const labelKey = labelByKey.get(key)
      return { key, label: labelKey ? t(labelKey) : key }
    })
})
</script>

<template>
  <PageBody>
    <SectionStack>
      <Card pad="roomy" class="flex flex-col items-center gap-s-2 text-center">
        <div class="flex w-full justify-end">
          <IconButton
            variant="secondary"
            size="sm"
            :label="t('profile.edit')"
            @click="void router.push('/m/profile/edit')"
          >
            <Pencil :size="18" aria-hidden="true" />
          </IconButton>
        </div>
        <span
          class="grid h-[3.5rem] w-[3.5rem] place-items-center rounded-full bg-primary-50 text-h2 font-semibold text-accent"
          aria-hidden="true"
        >
          {{ initial }}
        </span>
        <div class="min-w-0">
          <p class="text-h2 font-semibold text-foreground">{{ displayName }}</p>
          <p class="text-body text-muted-foreground">{{ user?.username }}</p>
        </div>
      </Card>

      <Card>
        <dl class="flex flex-col gap-s-2">
          <div v-if="user?.email !== undefined" class="flex items-start justify-between gap-s-3">
            <dt class="text-body text-muted-foreground">{{ t('profile.email') }}</dt>
            <dd class="text-right text-body font-medium text-foreground [overflow-wrap:anywhere]">
              {{ user?.email ?? t('profile.notProvided') }}
            </dd>
          </div>
          <div v-if="user?.phone !== undefined" class="flex items-start justify-between gap-s-3">
            <dt class="text-body text-muted-foreground">{{ t('profile.phone') }}</dt>
            <dd class="text-right text-body font-medium text-foreground [overflow-wrap:anywhere]">
              {{ user?.phone ?? t('profile.notProvided') }}
            </dd>
          </div>
          <div v-if="user?.address !== undefined" class="flex items-start justify-between gap-s-3">
            <dt class="text-body text-muted-foreground">{{ t('profile.address') }}</dt>
            <dd class="text-right text-body font-medium text-foreground [overflow-wrap:anywhere]">
              {{ user?.address ?? t('profile.notProvided') }}
            </dd>
          </div>
          <div class="flex items-center justify-between gap-s-3">
            <dt class="text-body text-muted-foreground">{{ t('profile.organization') }}</dt>
            <dd class="text-body font-medium text-foreground">
              {{ user?.organizationName ?? '—' }}
            </dd>
          </div>
          <div class="flex items-center justify-between gap-s-3">
            <dt class="text-body text-muted-foreground">{{ t('profile.role') }}</dt>
            <dd class="text-body font-medium text-foreground">{{ roleText }}</dd>
          </div>
        </dl>
      </Card>

      <FormSection :title="t('profile.permissions')" :collapsible="false">
        <Card>
          <ul v-if="permissionRows.length > 0" class="flex flex-col gap-s-2">
            <li
              v-for="row in permissionRows"
              :key="row.key"
              class="flex items-center justify-between gap-s-3"
            >
              <span class="text-body text-foreground">{{ row.label }}</span>
              <span class="text-caption text-muted-foreground">{{ row.key }}</span>
            </li>
          </ul>
          <p v-else class="text-body text-muted-foreground">
            {{ t('profile.noPermissions') }}
          </p>
        </Card>
      </FormSection>
    </SectionStack>
  </PageBody>
</template>
