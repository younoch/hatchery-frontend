<script setup lang="ts">
import Button from '@/shared/components/ui/Button.vue'
import Sheet from '@/shared/components/ui/Sheet.vue'
import FieldGrid from '@/shared/components/layout/FieldGrid.vue'

// A bottom sheet that asks before something that cannot be undone. The safe answer is the first,
// normal-looking button; the dangerous one is red. The default slot adds content (e.g. a summary
// of what will be deleted) between the message and the buttons.
defineProps<{
  title: string
  message: string
  confirmLabel: string
  cancelLabel: string
  busy?: boolean
  // Side-by-side small buttons instead of two full-width ones.
  compact?: boolean
  // Centered dialog instead of the bottom sheet.
  centered?: boolean
}>()

const open = defineModel<boolean>('open', { required: true })
const emit = defineEmits<{ confirm: [] }>()
</script>

<template>
  <Sheet v-model:open="open" :title="title" :description="message" :centered="centered" content-class="h-auto">
    <template #trigger>
      <span class="hidden" aria-hidden="true" />
    </template>
    <slot />
    <FieldGrid :cols="compact ? 2 : 1">
      <Button :size="compact ? 'sm' : 'default'" :disabled="busy" @click="open = false">
        {{ cancelLabel }}
      </Button>
      <Button variant="red-outline" :size="compact ? 'sm' : 'default'" :disabled="busy"
        @click="emit('confirm')">
        {{ confirmLabel }}
      </Button>
    </FieldGrid>
  </Sheet>
</template>