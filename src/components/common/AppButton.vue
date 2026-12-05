<script setup lang="ts">
import { computed } from 'vue'
import { Loader2 } from 'lucide-vue-next'

interface Props {
  variant?: 'primary' | 'secondary' | 'outline' | 'ghost' | 'winner' | 'danger' | 'amber'
  size?: 'sm' | 'md' | 'lg'
  type?: 'button' | 'submit' | 'reset'
  disabled?: boolean
  loading?: boolean
  fullWidth?: boolean
}

const props = withDefaults(defineProps<Props>(), {
  variant: 'primary',
  size: 'md',
  type: 'button',
  disabled: false,
  loading: false,
  fullWidth: false,
})

const classes = computed(() => {
  const base =
    'inline-flex items-center justify-center gap-2 font-semibold rounded-xl transition-colors focus:outline-none focus:ring-2 focus:ring-offset-1 disabled:opacity-50 disabled:cursor-not-allowed select-none'

  const variants: Record<NonNullable<Props['variant']>, string> = {
    primary: 'bg-[#14213D] text-white hover:bg-[#1e3159] focus:ring-[#14213D]',
    secondary: 'bg-slate-100 text-slate-800 hover:bg-slate-200 focus:ring-slate-400',
    outline:
      'bg-white text-slate-800 border border-slate-200 hover:bg-slate-50 focus:ring-slate-400',
    ghost: 'bg-transparent text-slate-600 hover:bg-slate-100 hover:text-slate-900 focus:ring-slate-400',
    winner: 'bg-[#16A34A] text-white hover:bg-green-700 focus:ring-green-600',
    danger: 'bg-[#DC2626] text-white hover:bg-red-700 focus:ring-red-600',
    amber: 'bg-[#F59E0B] text-white hover:bg-amber-600 focus:ring-amber-500',
  }

  const sizes: Record<NonNullable<Props['size']>, string> = {
    sm: 'text-xs px-3 py-2 min-h-[34px]',
    md: 'text-sm px-4 py-2.5 min-h-[42px]',
    lg: 'text-base px-5 py-3 min-h-[48px]',
  }

  return [base, variants[props.variant], sizes[props.size], props.fullWidth ? 'w-full' : '']
})
</script>

<template>
  <button :type="type" :disabled="disabled || loading" :class="classes">
    <Loader2 v-if="loading" class="w-4 h-4 animate-spin shrink-0" />
    <slot />
  </button>
</template>
