<script setup lang="ts">
import { cn } from '@/shared/lib/utils'

const props = withDefaults(defineProps<{ class?: string; pad?: 'default' | 'roomy' }>(), {
  pad: 'default',
})
</script>

<template>
  <div
    :class="
      cn(
        'rounded-card border border-border bg-card',
        props.pad === 'roomy' ? 'px-s-4 pt-s-6 pb-s-6' : 'p-s-3',
        props.class
      )
    "
  >
    <slot />
  </div>
</template>
