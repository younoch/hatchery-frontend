<script setup lang="ts">
import { Check, Copy } from '@lucide/vue'
import { useI18n } from 'vue-i18n'

import IconButton from '@/shared/components/ui/IconButton.vue'
import Card from '@/shared/components/Card.vue'
import FieldGrid from '@/shared/components/layout/FieldGrid.vue'
import { useToast } from '@/shared/composables/useToast'

// Shows a temporary password once, after a user was created or a password was reset, with a copy
// button. The password is never stored: when the admin leaves, it is gone.
const props = defineProps<{ title: string; hint: string; username?: string; password: string }>()
const emit = defineEmits<{ done: [] }>()

const { t } = useI18n()
const toast = useToast()

async function copy(): Promise<void> {
  try {
    await navigator.clipboard.writeText(props.password)
    toast.success('manage.copied')
  } catch {
    toast.error('manage.copyFailed')
  }
}
</script>

<template>
  <Card>
    <FieldGrid :cols="1">
      <p class="text-body font-semibold text-foreground">{{ title }}</p>
      <p class="text-caption text-muted-foreground">{{ hint }}</p>
      <template v-if="username">
        <p class="text-caption text-muted-foreground">{{ t('manage.username') }}</p>
        <p class="text-body font-semibold text-foreground [overflow-wrap:anywhere]">
          {{ username }}
        </p>
      </template>
      <p class="text-caption text-muted-foreground">{{ t('manage.temporaryPassword') }}</p>
      <div class="flex items-center gap-s-2">
        <p class="min-w-0 flex-1 text-body font-semibold text-foreground [overflow-wrap:anywhere]">
          {{ password }}
        </p>
        <IconButton variant="primary" :label="t('manage.copyPassword')" @click="copy">
          <Copy :size="20" aria-hidden="true" />
        </IconButton>
      </div>
      <div class="flex justify-end">
        <IconButton variant="secondary" :label="t('manage.done')" @click="emit('done')">
          <Check :size="20" aria-hidden="true" />
        </IconButton>
      </div>
    </FieldGrid>
  </Card>
</template>