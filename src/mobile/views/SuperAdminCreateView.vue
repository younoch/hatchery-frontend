<script setup lang="ts">
import { computed, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { useRouter } from 'vue-router'
import { toTypedSchema } from '@vee-validate/zod'
import { useForm } from 'vee-validate'

import Button from '@/shared/components/ui/Button.vue'
import Field from '@/shared/components/ui/Field.vue'
import Input from '@/shared/components/ui/Input.vue'
import TemporaryPasswordCard from '@/shared/components/TemporaryPasswordCard.vue'
import FieldGrid from '@/shared/components/layout/FieldGrid.vue'
import PageBody from '@/shared/components/layout/PageBody.vue'
import StateMessage from '@/shared/components/layout/StateMessage.vue'
import StickyActionBar from '@/shared/components/layout/StickyActionBar.vue'
import { ApiError } from '@/shared/api/apiError'
import { errorMessageKey, fieldErrorKey } from '@/shared/api/errorKey'
import { createOrganization } from '@/shared/api/organizationsApi'
import { useToast } from '@/shared/composables/useToast'
import { generateTemporaryPassword } from '@/shared/lib/tempPassword'
import {
  createOrganizationFormSchema,
  type CreateOrganizationFormValues,
} from '@/shared/schemas/createOrganization.schema'
import { useAuthStore } from '@/shared/stores/authStore'

// Creates an organization and its admin (Step 33). Reached only by typing the URL. The app
// generates the temporary password, shows it once after the organization is created and never
// stores it. The backend's 403 is the real protection.
const { t } = useI18n()
const router = useRouter()
const auth = useAuthStore()
const toast = useToast()

const canUse = computed(() => auth.user?.isSuperAdmin === true)
const saving = ref(false)
const created = ref<{ username: string; password: string } | null>(null)

const { errors, defineField, handleSubmit, setFieldError, setFieldValue } = useForm({
  validationSchema: toTypedSchema(createOrganizationFormSchema),
  initialValues: {
    orgName: '',
    username: '',
    email: '',
    adminName: '',
    phone: '',
    address: '',
    temporaryPassword: generateTemporaryPassword(),
  },
})

const config = { validateOnModelUpdate: false }
const [orgName] = defineField('orgName', config)
const [username] = defineField('username', config)
const [email] = defineField('email', config)
const [adminName] = defineField('adminName', config)
const [phone] = defineField('phone', config)
const [address] = defineField('address', config)
const [temporaryPassword] = defineField('temporaryPassword', config)

function newPassword(): void {
  setFieldValue('temporaryPassword', generateTemporaryPassword(), false)
}

type FormField = keyof CreateOrganizationFormValues

// The form field of a field name from the backend: `name` is the organization, `admin.name` the
// admin's name, and the others may come with or without the `admin.` prefix.
function formFieldOf(backendField: string): FormField | null {
  if (backendField === 'name') return 'orgName'
  const base = backendField.replace(/^admin\./, '')
  if (base === 'name') return 'adminName'
  if (
    base === 'username' ||
    base === 'email' ||
    base === 'phone' ||
    base === 'address' ||
    base === 'temporaryPassword'
  ) return base
  return null
}

// Shows what the backend said next to the fields it named; otherwise a message.
function showError(error: ApiError): void {
  let shown = false
  for (const item of error.errors) {
    const target = formFieldOf(item.field)
    if (!target) continue
    setFieldError(target, fieldErrorKey(item.field.replace(/^admin\./, ''), item.code))
    shown = true
  }
  if (error.code === 'username_taken') {
    setFieldError('username', fieldErrorKey('username', 'username_taken'))
    shown = true
  } else if (error.code === 'email_taken') {
    setFieldError('email', fieldErrorKey('email', 'email_taken'))
    shown = true
  }
  if (!shown) toast.error(errorMessageKey(error))
}

const onSubmit = handleSubmit(async values => {
  if (!navigator.onLine) {
    toast.error('manage.needsInternet')
    return
  }
  saving.value = true
  try {
    await createOrganization({
      name: values.orgName,
      admin: {
        username: values.username,
        ...(values.email ? { email: values.email } : {}),
        ...(values.adminName ? { name: values.adminName } : {}),
        ...(values.phone ? { phone: values.phone } : {}),
        ...(values.address ? { address: values.address } : {}),
        temporaryPassword: values.temporaryPassword,
      },
    })
    created.value = { username: values.username, password: values.temporaryPassword }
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

function done(): void {
  void router.replace('/m/super-admin')
}
</script>

<template>
  <StateMessage v-if="!canUse">{{ t('manage.noAccess') }}</StateMessage>
  <PageBody v-else-if="created">
    <TemporaryPasswordCard
      :title="t('superAdmin.created')"
      :hint="t('manage.createdHint')"
      :username="created.username"
      :password="created.password"
      @done="done"
    />
  </PageBody>
  <form v-else class="flex flex-1 flex-col justify-between" novalidate @submit.prevent="onSubmit">
    <PageBody>
      <FieldGrid :cols="1">
        <Field :label="t('superAdmin.organizationName')" :error-key="errors.orgName" required>
          <template #default="{ id, errorId, hasError }">
            <Input
              :id="id"
              v-model="orgName"
              autocomplete="off"
              :invalid="hasError"
              :error-id="errorId"
            />
          </template>
        </Field>
        <Field :label="t('manage.username')" :error-key="errors.username" required>
          <template #default="{ id, errorId, hasError }">
            <Input
              :id="id"
              v-model="username"
              autocomplete="off"
              :invalid="hasError"
              :error-id="errorId"
            />
          </template>
        </Field>
        <Field :label="t('manage.emailOptional')" :error-key="errors.email">
          <template #default="{ id, errorId, hasError }">
            <Input
              :id="id"
              v-model="email"
              type="email"
              inputmode="email"
              autocomplete="off"
              :invalid="hasError"
              :error-id="errorId"
            />
          </template>
        </Field>
        <Field :label="t('manage.name')" :error-key="errors.adminName">
          <template #default="{ id, errorId, hasError }">
            <Input
              :id="id"
              v-model="adminName"
              autocomplete="off"
              maxlength="100"
              :invalid="hasError"
              :error-id="errorId"
            />
          </template>
        </Field>
        <Field :label="t('manage.phone')" :error-key="errors.phone">
          <template #default="{ id, errorId, hasError }">
            <Input
              :id="id"
              v-model="phone"
              type="tel"
              inputmode="tel"
              autocomplete="tel"
              maxlength="16"
              :invalid="hasError"
              :error-id="errorId"
            />
          </template>
        </Field>
        <Field :label="t('manage.address')" :error-key="errors.address">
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
        <Field
          :label="t('manage.temporaryPassword')"
          :hint="t('manage.temporaryPasswordHint')"
          :error-key="errors.temporaryPassword"
          required
        >
          <template #default="{ id, errorId, hasError }">
            <Input
              :id="id"
              v-model="temporaryPassword"
              autocomplete="off"
              :invalid="hasError"
              :error-id="errorId"
            />
          </template>
        </Field>
        <Button type="button" variant="secondary" size="sm" @click="newPassword">
          {{ t('manage.newPassword') }}
        </Button>
      </FieldGrid>
    </PageBody>
    <StickyActionBar>
      <Button type="submit" :disabled="saving">{{ t('manage.create') }}</Button>
      <Button type="button" variant="secondary" :disabled="saving" @click="done">
        {{ t('common.cancel') }}
      </Button>
    </StickyActionBar>
  </form>
</template>