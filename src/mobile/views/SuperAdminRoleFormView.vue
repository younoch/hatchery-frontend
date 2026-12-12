<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { useRoute, useRouter } from 'vue-router'
import { toTypedSchema } from '@vee-validate/zod'
import { useForm } from 'vee-validate'

import Button from '@/shared/components/ui/Button.vue'
import Field from '@/shared/components/ui/Field.vue'
import Input from '@/shared/components/ui/Input.vue'
import Switch from '@/shared/components/ui/Switch.vue'
import FieldGrid from '@/shared/components/layout/FieldGrid.vue'
import PageBody from '@/shared/components/layout/PageBody.vue'
import StateMessage from '@/shared/components/layout/StateMessage.vue'
import StickyActionBar from '@/shared/components/layout/StickyActionBar.vue'
import { ApiError } from '@/shared/api/apiError'
import { errorMessageKey, fieldErrorKey } from '@/shared/api/errorKey'
import {
  createRoleTemplate,
  fetchRoleTemplates,
  updateRoleTemplate,
} from '@/shared/api/roleTemplatesApi'
import { isShownPermission, ORG_PERMISSIONS } from '@/shared/config/permissions'
import { useToast } from '@/shared/composables/useToast'
import { roleTemplateFormSchema, type RoleTemplate } from '@/shared/schemas/roleTemplate.schema'
import { useAuthStore } from '@/shared/stores/authStore'

// Creates a role template (`/m/super-admin/roles/new`) or changes one (`/m/super-admin/roles/:id`),
// Step 34. Reached only by typing the URL or from the other super admin pages. The role is a
// template: the real permissions are per organization (openapi.json).
const { t } = useI18n()
const route = useRoute()
const router = useRouter()
const auth = useAuthStore()
const toast = useToast()

const roleId = computed(() => (route.params.id ? String(route.params.id) : null))
const canUse = computed(() => auth.user?.isSuperAdmin === true)
const loading = ref(false) // reading the role to change
const loadErrorKey = ref<string | null>(null)
const saving = ref(false)
const original = ref<RoleTemplate | null>(null)
// The permission keys switched on.
const selected = ref<string[]>([])

const { errors, defineField, handleSubmit, setFieldError, setFieldValue } = useForm({
  validationSchema: toTypedSchema(roleTemplateFormSchema),
  initialValues: { name: '' },
})
const [name] = defineField('name', { validateOnModelUpdate: false })

function isOn(key: string): boolean {
  return selected.value.includes(key)
}

function toggle(key: string, on: boolean): void {
  selected.value = on ? [...selected.value, key] : selected.value.filter(item => item !== key)
}

function done(): void {
  void router.replace('/m/super-admin/roles')
}

// There is no read of one role: the list is read and the role is found by its id. The `admin`
// template and an unknown id go back to the list.
async function loadRole(id: string): Promise<void> {
  loadErrorKey.value = null
  if (!navigator.onLine) {
    loadErrorKey.value = 'manage.needsInternet'
    return
  }
  loading.value = true
  try {
    const roles = await fetchRoleTemplates()
    const role = roles.find(item => item.id === id)
    if (!role || role.name.toLowerCase() === 'admin') {
      done()
      return
    }
    original.value = role
    setFieldValue('name', role.name, false)
    selected.value = role.permissions.filter(isShownPermission)
  } catch (error) {
    // Anything that is not an ApiError is a bug: let the global handler report it.
    if (!(error instanceof ApiError)) throw error
    if (error.kind === 'session_ended') {
      await auth.clearSession()
      return
    }
    loadErrorKey.value = error.kind === 'network' ? 'manage.needsInternet' : errorMessageKey(error)
  } finally {
    loading.value = false
  }
}

// Shows what the backend said next to the name; otherwise a message.
function showError(error: ApiError): void {
  const named = error.errors.filter(item => item.field === 'name')
  for (const item of named) setFieldError('name', fieldErrorKey('name', item.code))
  if (error.code === 'conflict') setFieldError('name', 'superAdmin.nameTaken')
  else if (named.length === 0) toast.error(errorMessageKey(error))
}

const onSubmit = handleSubmit(async values => {
  if (!navigator.onLine) {
    toast.error('manage.needsInternet')
    return
  }
  saving.value = true
  try {
    if (roleId.value) {
      const current = original.value
      if (!current) return
      // The whole list goes to the backend: a key the screen does not show stays as it is.
      const hidden = current.permissions.filter(key => !isShownPermission(key))
      await updateRoleTemplate(current.id, {
        name: values.name,
        permissions: [...hidden, ...selected.value],
      })
    } else {
      await createRoleTemplate({ name: values.name, permissions: selected.value })
    }
    toast.success('manage.saved')
    done()
  } catch (error) {
    // Anything that is not an ApiError is a bug: let the global handler report it.
    if (!(error instanceof ApiError)) throw error
    if (error.kind === 'session_ended') {
      await auth.clearSession()
      return
    }
    showError(error)
  } finally {
    saving.value = false
  }
})

function retry(): void {
  if (roleId.value) void loadRole(roleId.value)
}

onMounted(() => {
  if (canUse.value && roleId.value) void loadRole(roleId.value)
})
</script>

<template>
  <StateMessage v-if="!canUse">{{ t('manage.noAccess') }}</StateMessage>
  <StateMessage v-else-if="loadErrorKey">
    {{ t(loadErrorKey) }}
    <template #action>
      <Button :disabled="loading" @click="retry">{{ t('manage.retry') }}</Button>
    </template>
  </StateMessage>
  <p v-else-if="loading" class="text-center text-caption text-muted-foreground">
    {{ t('manage.loading') }}
  </p>
  <form v-else class="flex flex-1 flex-col justify-between" novalidate @submit.prevent="onSubmit">
    <PageBody>
      <FieldGrid :cols="1">
        <Field :label="t('superAdmin.roleName')" :error-key="errors.name" required>
          <template #default="{ id, errorId, hasError }">
            <Input
              :id="id"
              v-model="name"
              autocomplete="off"
              :invalid="hasError"
              :error-id="errorId"
            />
          </template>
        </Field>
        <Switch
          v-for="item in ORG_PERMISSIONS"
          :key="item.key"
          :model-value="isOn(item.key)"
          :label="t(item.labelKey)"
          @update:model-value="toggle(item.key, $event)"
        />
        <p class="text-caption text-muted-foreground">{{ t('superAdmin.templateHint') }}</p>
      </FieldGrid>
    </PageBody>
    <StickyActionBar>
      <Button type="submit" :disabled="saving">
        {{ roleId ? t('common.save') : t('manage.create') }}
      </Button>
      <Button type="button" variant="secondary" :disabled="saving" @click="done">
        {{ t('common.cancel') }}
      </Button>
    </StickyActionBar>
  </form>
</template>