<script setup lang="ts">
import type { ButtonHTMLAttributes } from 'vue'
import { computed } from 'vue'
import { cva, type VariantProps } from 'class-variance-authority'

import { cn } from '@/shared/lib/utils'

defineOptions({ inheritAttrs: false })

const iconButtonVariants = cva(
  'inline-flex h-control aspect-square items-center justify-center rounded-control disabled:pointer-events-none disabled:cursor-not-allowed',
  {
    variants: {
      variant: {
        secondary: 'border border-border bg-card text-accent disabled:border-muted',
        'red-outline':
          'border border-danger bg-transparent text-danger disabled:border-muted',
      },
    },
    defaultVariants: {
      variant: 'secondary',
    },
  }
)

type IconButtonProps = {
  variant?: VariantProps<typeof iconButtonVariants>['variant']
  // Required: an icon-only button has no visible text, so the accessible name comes from here.
  label: string
  type?: ButtonHTMLAttributes['type']
  class?: string
}

const props = withDefaults(defineProps<IconButtonProps>(), {
  type: 'button',
  variant: 'secondary',
})

const classes = computed(() =>
  cn(iconButtonVariants({ variant: props.variant }), props.class)
)
</script>

<template>
  <button v-bind="$attrs" :aria-label="label" :class="classes" :type="type">
    <slot />
  </button>
</template>

<style scoped>
button:focus-visible {
  outline: 2px solid var(--color-focus);
  outline-offset: 2px;
}
</style>
