<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref } from 'vue'
import { Eye, EyeOff } from '@lucide/vue'
import { useI18n } from 'vue-i18n'

import Input from '@/shared/components/ui/Input.vue'

// A password field with an eye button that shows or hides the typed text (Step 35). It is hidden
// at first and hidden again when the app goes to the background. Other attributes (autocomplete,
// class) go to the input.
const model = defineModel<string>({ default: '' })

defineProps<{
  id?: string
  invalid?: boolean
  errorId?: string
}>()

const { t } = useI18n()
const visible = ref(false)

function hideWhenAway(): void {
  if (document.visibilityState === 'hidden') visible.value = false
}

onMounted(() => document.addEventListener('visibilitychange', hideWhenAway))
onBeforeUnmount(() => document.removeEventListener('visibilitychange', hideWhenAway))
</script>

<template>
  <Input
    :id="id"
    v-model="model"
    :type="visible ? 'text' : 'password'"
    :invalid="invalid"
    :error-id="errorId"
  >
    <template #prefix>
      <slot name="prefix" />
    </template>
    <template #suffix>
      <button
        type="button"
        class="flex h-control shrink-0 items-center justify-center px-s-3 text-muted-foreground focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-focus"
        :aria-label="visible ? t('common.hidePassword') : t('common.showPassword')"
        :aria-pressed="visible"
        @click="visible = !visible"
      >
        <EyeOff v-if="visible" :size="20" aria-hidden="true" />
        <Eye v-else :size="20" aria-hidden="true" />
      </button>
    </template>
  </Input>
</template>