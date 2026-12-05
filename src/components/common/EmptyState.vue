<script setup lang="ts">
import type { Component } from 'vue'

interface Props {
  icon?: Component
  title: string
  description: string
}

defineProps<Props>()
</script>

<template>
  <div
    class="bg-white rounded-2xl border border-dashed border-slate-300 px-6 py-10 text-center flex flex-col items-center justify-center"
  >
    <div
      v-if="icon"
      class="w-12 h-12 rounded-2xl bg-slate-100 text-[#14213D] flex items-center justify-center mb-3"
    >
      <component :is="icon" class="w-6 h-6" />
    </div>
    <h3 class="text-base font-bold text-[#14213D]">{{ title }}</h3>
    <p class="text-sm text-slate-500 mt-1 max-w-md">{{ description }}</p>
    <div v-if="$slots.actions" class="mt-5 flex flex-wrap items-center justify-center gap-2.5">
      <slot name="actions" />
    </div>
  </div>
</template>
