<script setup lang="ts">
import type { Component } from 'vue'

interface Props {
  label: string
  value: string | number
  subtext?: string
  icon: Component
  accent?: 'navy' | 'winner' | 'loser' | 'waiting' | 'playing'
}

withDefaults(defineProps<Props>(), {
  subtext: '',
  accent: 'navy',
})

const accentStyles = {
  navy: 'bg-[#14213D]/10 text-[#14213D]',
  winner: 'bg-green-100 text-[#16A34A]',
  loser: 'bg-red-100 text-[#DC2626]',
  waiting: 'bg-amber-100 text-amber-700',
  playing: 'bg-blue-100 text-blue-700',
}
</script>

<template>
  <div class="bg-white rounded-2xl border border-slate-200/80 shadow-sm p-4 flex items-center gap-3.5">
    <div
      class="w-11 h-11 rounded-xl flex items-center justify-center shrink-0"
      :class="accentStyles[accent]"
    >
      <component :is="icon" class="w-5 h-5" />
    </div>
    <div class="min-w-0">
      <p class="text-xs font-semibold text-slate-500 uppercase tracking-wide truncate">{{ label }}</p>
      <p class="text-2xl font-extrabold text-[#14213D] leading-tight mt-0.5">{{ value }}</p>
      <p v-if="subtext" class="text-xs text-slate-500 mt-0.5 truncate">{{ subtext }}</p>
    </div>
  </div>
</template>
