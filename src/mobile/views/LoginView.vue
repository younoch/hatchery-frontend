<script setup lang="ts">
import { ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useI18n } from 'vue-i18n'
import { Lock, User } from '@lucide/vue'
import { toTypedSchema } from '@vee-validate/zod'
import { useForm } from 'vee-validate'

import Button from '@/shared/components/ui/Button.vue'
import Card from '@/shared/components/Card.vue'
import ErrorBanner from '@/shared/components/ErrorBanner.vue'
import NoticeBanner from '@/shared/components/layout/NoticeBanner.vue'
import Field from '@/shared/components/ui/Field.vue'
import Input from '@/shared/components/ui/Input.vue'
import PasswordInput from '@/shared/components/ui/PasswordInput.vue'
import FieldGrid from '@/shared/components/layout/FieldGrid.vue'
import PageBody from '@/shared/components/layout/PageBody.vue'
import ServerWakingBanner from '@/shared/components/ServerWakingBanner.vue'
import { ApiError } from '@/shared/api/apiError'
import { errorMessageKey } from '@/shared/api/errorKey'
import { formatReadingTime } from '@/shared/lib/datetime'
import { clearSessionEnd, readSessionEnd } from '@/shared/lib/sessionEnd'
import { safeRedirect } from '@/shared/lib/safeRedirect'
import { landingPath } from '@/shared/lib/landing'
import { loginFormSchema } from '@/shared/schemas/login.schema'
import { useAuthStore } from '@/shared/stores/authStore'

const { t, locale } = useI18n()
const route = useRoute()
const router = useRouter()
const auth = useAuthStore()

const { errors, defineField, handleSubmit } = useForm({
  validationSchema: toTypedSchema(loginFormSchema),
  initialValues: { username: '', password: '' },
})

const config = { validateOnModelUpdate: false }
const [username] = defineField('username', config)
const [password] = defineField('password', config)

const submitting = ref(false)
const errorKey = ref<string | null>(null)

// Why the last session ended, if it was ended for the user (the refresh was refused). The code
// is shown small so that it can be quoted to the backend.
const sessionEnd = readSessionEnd()
const sessionEndText = sessionEnd
  ? t(
      sessionEnd.code === 'session_revoked'
        ? 'auth.login.sessionEndedRevoked'
        : 'auth.login.sessionEndedOther'
    )
  : ''
const sessionEndDetail = sessionEnd
  ? t('auth.login.sessionEndedDetail', {
      code: sessionEnd.code,
      time: formatReadingTime(sessionEnd.at, locale.value),
    })
  : ''

// The app starts without waiting for the server (Step 37). If the server then confirms a valid
// session (for example a user who still has to change the password and reloaded the page), the
// login page leaves by itself; a login typed by hand does its own redirect.
watch(
  () => auth.status,
  status => {
    if (status === 'authenticated' && !submitting.value) {
      clearSessionEnd()
      void router.replace(safeRedirect(route.query.redirect, landingPath(auth.user?.isSuperAdmin)))
    }
  }
)

const onSubmit = handleSubmit(async values => {
  errorKey.value = null
  submitting.value = true
  try {
    await auth.login(values)
    clearSessionEnd()
    await router.replace(safeRedirect(route.query.redirect, landingPath(auth.user?.isSuperAdmin)))
  } catch (error) {
    // Anything that is not an ApiError is a bug: let the global handler report it.
    if (!(error instanceof ApiError)) throw error
    errorKey.value = errorMessageKey(error)
  } finally {
    submitting.value = false
  }
})
</script>

<template>
  <form novalidate class="flex min-h-dvh flex-col bg-background" @submit.prevent="onSubmit">
    <PageBody class="flex flex-1 flex-col">
      <div class="flex flex-1 flex-col items-center justify-center gap-s-4">
      <ServerWakingBanner class="w-full" />
      <NoticeBanner v-if="sessionEnd" class="w-full">
        {{ sessionEndText }}
        <span class="block">{{ sessionEndDetail }}</span>
      </NoticeBanner>
      <Card pad="roomy" class="w-full max-w-[24rem]">
        <FieldGrid :cols="1">
          <div class="flex flex-col items-center gap-s-2">
            <img src="/icons/icon.svg" alt="" class="h-[3rem] w-[3rem] rounded-card">
            <div class="text-center">
              <p class="text-h2 font-semibold text-foreground">
                {{ t('auth.login.appName') }}
              </p>
              <p class="text-caption text-muted-foreground">
                {{ t('auth.login.subtitle') }}
              </p>
            </div>
          </div>
          <ErrorBanner v-if="errorKey">{{ t(errorKey) }}</ErrorBanner>
          <Field :error-key="errors.username">
            <template #default="{ id, errorId, hasError }">
              <Input :id="id" v-model="username" type="text" autocomplete="username" autofocus
                :aria-label="t('auth.login.username')" :placeholder="t('auth.login.usernamePlaceholder')"
                :disabled="submitting" :invalid="hasError" :error-id="errorId" input-class="text-[1rem]">
                <template #prefix>
                  <User :size="18" class="mr-s-2" aria-hidden="true" />
                </template>
              </Input>
            </template>
          </Field>
          <Field :error-key="errors.password">
            <template #default="{ id, errorId, hasError }">
              <PasswordInput :id="id" v-model="password" autocomplete="current-password"
                :aria-label="t('auth.login.password')" :placeholder="t('auth.login.passwordPlaceholder')"
                :disabled="submitting" :invalid="hasError" :error-id="errorId" input-class="text-[1rem]">
                <template #prefix>
                  <Lock :size="18" class="mr-s-2" aria-hidden="true" />
                </template>
              </PasswordInput>
            </template>
          </Field>
          <Button type="submit" class="w-full" :disabled="submitting">
            {{ t(submitting ? 'auth.login.submitting' : 'auth.login.submit') }}
          </Button>
          <p class="text-center text-caption text-muted-foreground">
            {{ t('auth.login.forgotHint') }}
          </p>
        </FieldGrid>
      </Card>
      </div>
      <p class="text-center text-caption text-muted-foreground">
        {{ t('auth.login.offlineNote') }}
      </p>
      <div class="h-s-3" aria-hidden="true" />
    </PageBody>
  </form>
</template>
