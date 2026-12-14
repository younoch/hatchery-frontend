import type { ClassValue } from 'clsx'
import { clsx } from 'clsx'
import { extendTailwindMerge } from 'tailwind-merge'

const twMerge = extendTailwindMerge({
  extend: {
    classGroups: {
      'font-size': [{ text: ['body', 'label', 'caption', 'h1', 'h2'] }],
    },
    // The five-step spacing scale (s-1..s-6) so `gap-s-2` correctly overrides `gap-s-3` etc.
    theme: { spacing: ['s-1', 's-2', 's-3', 's-4', 's-6'] },
  },
})

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}
