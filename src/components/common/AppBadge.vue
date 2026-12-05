<script setup lang="ts">
import { computed } from 'vue'

interface Props {
  variant?: 'navy' | 'winner' | 'loser' | 'waiting' | 'playing' | 'neutral'
}

const props = withDefaults(defineProps<Props>(), {
  variant: 'neutral',
})

const variantClasses = computed(() => {
  const map: Record<NonNullable<Props['variant']>, string> = {
    navy: 'bg-[#14213D] text-white',
    winner: 'bg-green-100 text-[#16A34A] border border-green-200',
    loser: 'bg-red-100 text-[#DC2626] border border-red-200',
    waiting: 'bg-amber-100 text-amber-800 border border-amber-200',
    playing: 'bg-blue-100 text-blue-700 border border-blue-200',
    neutral: 'bg-slate-100 text-slate-600 border border-slate-200',
  }
  return map[props.variant]
})
</script>

<template>
  <span
    class="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold whitespace-nowrap"
    :class="variantClasses"
  >
    <slot />
  </span>
</template>
