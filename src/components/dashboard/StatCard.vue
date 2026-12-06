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
  navy: {
    iconBg: 'bg-slate-100 text-[#14213D]',
    border: 'border-slate-200/80',
  },
  winner: {
    iconBg: 'bg-emerald-100 text-[#16A34A]',
    border: 'border-emerald-100',
  },
  loser: {
    iconBg: 'bg-rose-100 text-[#E11D48]',
    border: 'border-rose-100',
  },
  waiting: {
    iconBg: 'bg-amber-100 text-amber-600',
    border: 'border-amber-100',
  },
  playing: {
    iconBg: 'bg-sky-100 text-sky-600',
    border: 'border-sky-100',
  },
}
</script>

<template>
  <div
    class="bg-white rounded-2xl border shadow-sm p-3.5 sm:p-4 flex flex-col justify-between gap-2.5 transition-shadow hover:shadow"
    :class="accentStyles[accent].border"
  >
    <div class="flex items-center justify-between gap-2">
      <p class="text-xs font-bold text-slate-500 truncate">{{ label }}</p>
      <div
        class="w-8 h-8 rounded-xl flex items-center justify-center shrink-0"
        :class="accentStyles[accent].iconBg"
      >
        <component :is="icon" class="w-4 h-4" />
      </div>
    </div>

    <div>
      <p class="text-2xl sm:text-[26px] font-black text-[#0F1D33] leading-none tracking-tight">
        {{ value }}
      </p>
      <p v-if="subtext" class="text-[11px] font-medium text-slate-500 mt-1.5 truncate">
        {{ subtext }}
      </p>
    </div>
  </div>
</template>
