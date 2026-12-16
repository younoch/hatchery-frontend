<script setup lang="ts">
import { onMounted, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { useRouter } from 'vue-router'
import { toTypedSchema } from '@vee-validate/zod'
import { useForm } from 'vee-validate'

import Button from '@/shared/components/ui/Button.vue'
import Field from '@/shared/components/ui/Field.vue'
import Input from '@/shared/components/ui/Input.vue'
import FieldGrid from '@/shared/components/layout/FieldGrid.vue'
import PageBody from '@/shared/components/layout/PageBody.vue'
import StateMessage from '@/shared/components/layout/StateMessage.vue'
import StickyActionBar from '@/shared/components/layout/StickyActionBar.vue'
import { ApiError } from '@/shared/api/apiError'
import { errorMessageKey, fieldMessages } from '@/shared/api/errorKey'
import { fetchOwnProfile, updateOwnProfile } from '@/shared/api/usersApi'
import { useToast } from '@/shared/composables/useToast'
import type { AuthUser, UpdateOwnProfileInput } from '@/shared/schemas/auth.schema'
import { updateOwnProfileFormSchema } from '@/shared/schemas/updateOwnProfile.schema'
import type { UpdateOwnProfileFormValues } from '@/shared/schemas/updateOwnProfile.schema'
import { useAuthStore } from '@/shared/stores/authStore'

const { t } = useI18n()
const router = useRouter()
const auth = useAuthStore()
const toast = useToast()

const profile = ref<AuthUser | null>(null)
const loading = ref(false)
const loadErrorKey = ref<string | null>(null)
const saving = ref(false)

const { errors, defineField, handleSubmit, resetForm, setFieldError } = useForm({
  validationSchema: toTypedSchema(updateOwnProfileFormSchema),
  initialValues: { name: '', phone: '', address: '' },
})

const config = { validateOnModelUpdate: false }
const [name] = defineField('name', config)
const [phone] = defineField('phone', config)
const [address] = defineField('address', config)

function fillForm(current: AuthUser): void {
  resetForm({
    values: {
      name: current.name ?? '',
      phone: current.phone ?? '',
      address: current.address ?? '',
    },
  })
}

async function loadProfile(): Promise<void> {
  loadErrorKey.value = null
  if (!navigator.onLine) {
    loadErrorKey.value = 'manage.needsInternet'
    return
  }
  loading.value = true
  try {
    const current = await fetchOwnProfile()
    await auth.applyProfileUpdate(current)
    profile.value = current
    fillForm(current)
  } catch (error) {
    if (!(error instanceof ApiError)) throw error
    if (error.kind === 'session_ended') {
      await auth.clearSession()
      return
    }
    loadErrorKey.value =
      error.kind === 'network' ? 'manage.needsInternet' : errorMessageKey(error)
  } finally {
    loading.value = false
  }
}

function done(): void {
  void router.replace('/m/profile')
}

const onSubmit = handleSubmit(async values => {
  const current = profile.value
  if (!current) return

  const changes: UpdateOwnProfileInput = {}
  const nextName = values.name || null
  if (nextName !== current.name) changes.name = nextName
  const nextPhone = values.phone || null
  if (nextPhone !== current.phone) changes.phone = nextPhone
  const nextAddress = values.address || null
  if (nextAddress !== current.address) changes.address = nextAddress
  if (Object.keys(changes).length === 0) {
    done()
    return
  }
  if (!navigator.onLine) {
    toast.error('manage.needsInternet')
    return
  }

  saving.value = true
  try {
    const updated = await updateOwnProfile(changes)
    await auth.applyProfileUpdate(updated)
    toast.success('profile.saved')
    done()
  } catch (error) {
    if (!(error instanceof ApiError)) throw error
    if (error.kind === 'session_ended') {
      await auth.clearSession()
      return
    }
    const messages = fieldMessages(error, ['name', 'phone', 'address'])
    const entries = Object.entries(messages)
    for (const [field, key] of entries) {
      setFieldError(field as keyof UpdateOwnProfileFormValues, key)
    }
    if (entries.length === 0) toast.error(errorMessageKey(error))
  } finally {
    saving.value = false
  }
})

onMounted(() => void loadProfile())
</script>

<template>
  <StateMessage v-if="loadErrorKey">
    {{ t(loadErrorKey) }}
    <template #action>
      <Button :disabled="loading" @click="loadProfile">{{ t('manage.retry') }}</Button>
    </template>
  </StateMessage>
  <p
    v-else-if="loading && !profile"
    class="text-center text-caption text-muted-foreground"
    role="status"
  >
    {{ t('manage.loading') }}
  </p>
  <form
    v-else-if="profile"
    class="flex flex-1 flex-col justify-between"
    novalidate
    @submit.prevent="onSubmit"
  >
    <PageBody>
      <FieldGrid :cols="1">
        <Field :label="t('profile.name')" :error-key="errors.name">
          <template #default="{ id, errorId, hasError }">
            <Input
              :id="id"
              v-model="name"
              autocomplete="name"
              maxlength="100"
              :invalid="hasError"
              :error-id="errorId"
            />
          </template>
        </Field>
        <Field :label="t('profile.phone')" :error-key="errors.phone">
          <template #default="{ id, errorId, hasError }">
            <Input
              :id="id"
              v-model="phone"
              type="tel"
              inputmode="tel"
              autocomplete="tel"
              maxlength="32"
              :invalid="hasError"
              :error-id="errorId"
            />
          </template>
        </Field>
        <Field :label="t('profile.address')" :error-key="errors.address">
          <template #default="{ id, errorId, hasError }">
            <Input
              :id="id"
              v-model="address"
              autocomplete="street-address"
              maxlength="200"
              :invalid="hasError"
              :error-id="errorId"
            />
          </template>
        </Field>
      </FieldGrid>
    </PageBody>
    <StickyActionBar>
      <Button type="submit" :disabled="saving">{{ t('common.save') }}</Button>
      <Button type="button" variant="red-outline" :disabled="saving" @click="done">
        {{ t('common.cancel') }}
      </Button>
    </StickyActionBar>
  </form>
</template>
