<script setup lang="ts">
import { cn } from '@/shared/lib/utils'

defineProps<{ class?: string }>()
</script>

<template>
  <p
    role="alert"
    :class="
      cn('rounded-control bg-danger-soft px-s-3 py-s-2 text-caption font-medium text-sync-failed', $props.class)
    "
  >
    <slot />
  </p>
</template>
