<script setup lang="ts">
import type { ButtonHTMLAttributes } from 'vue'
import { computed } from 'vue'
import { cva, type VariantProps } from 'class-variance-authority'

import { cn } from '@/shared/lib/utils'

defineOptions({ inheritAttrs: false })

const iconButtonVariants = cva(
  'relative inline-flex aspect-square items-center justify-center rounded-control disabled:pointer-events-none disabled:cursor-not-allowed',
  {
    variants: {
      variant: {
        primary: 'bg-primary text-primary-foreground active:brightness-92 disabled:bg-muted',
        secondary: 'border border-border bg-card text-accent disabled:border-muted',
        'red-outline':
          'border border-danger bg-transparent text-danger disabled:border-muted',
      },
      size: {
        default: 'h-control',
        sm: 'icon-button-small h-small',
      },
    },
    defaultVariants: {
      variant: 'secondary',
      size: 'default',
    },
  }
)

type IconButtonProps = {
  variant?: VariantProps<typeof iconButtonVariants>['variant']
  size?: VariantProps<typeof iconButtonVariants>['size']
  // Required: an icon-only button has no visible text, so the accessible name comes from here.
  label: string
  type?: ButtonHTMLAttributes['type']
  class?: string
}

const props = withDefaults(defineProps<IconButtonProps>(), {
  type: 'button',
  variant: 'secondary',
  size: 'default',
})

const classes = computed(() =>
  cn(iconButtonVariants({ variant: props.variant, size: props.size }), props.class)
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

/* Like Button's small variant: 32px look, ~44px touch area. */
.icon-button-small::after {
  content: '';
  position: absolute;
  inset: -6px -4px;
}
</style>
