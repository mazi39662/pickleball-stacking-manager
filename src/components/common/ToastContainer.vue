<script setup lang="ts">
import { CheckCircle2, AlertCircle, Info, AlertTriangle, X } from 'lucide-vue-next'
import { useToast, type ToastType } from '@/composables/useToast'

const { toasts, dismiss } = useToast()

const styles: Record<ToastType, string> = {
  success: 'bg-white border-l-4 border-l-[#16A34A] border-slate-200',
  error: 'bg-white border-l-4 border-l-[#DC2626] border-slate-200',
  warning: 'bg-white border-l-4 border-l-[#F59E0B] border-slate-200',
  info: 'bg-white border-l-4 border-l-[#14213D] border-slate-200',
}

const iconColor: Record<ToastType, string> = {
  success: 'text-[#16A34A]',
  error: 'text-[#DC2626]',
  warning: 'text-[#F59E0B]',
  info: 'text-[#14213D]',
}
</script>

<template>
  <div
    class="fixed top-4 right-4 z-[60] flex flex-col gap-2 w-[calc(100vw-2rem)] max-w-sm pointer-events-none"
  >
    <div
      v-for="toast in toasts"
      :key="toast.id"
      class="pointer-events-auto rounded-xl border shadow-lg p-3.5 flex items-start gap-3"
      :class="styles[toast.type]"
    >
      <CheckCircle2 v-if="toast.type === 'success'" class="w-5 h-5 shrink-0 mt-0.5" :class="iconColor[toast.type]" />
      <AlertCircle v-else-if="toast.type === 'error'" class="w-5 h-5 shrink-0 mt-0.5" :class="iconColor[toast.type]" />
      <AlertTriangle v-else-if="toast.type === 'warning'" class="w-5 h-5 shrink-0 mt-0.5" :class="iconColor[toast.type]" />
      <Info v-else class="w-5 h-5 shrink-0 mt-0.5" :class="iconColor[toast.type]" />

      <div class="min-w-0 flex-1">
        <p class="text-sm font-semibold text-slate-900">{{ toast.title }}</p>
        <p v-if="toast.description" class="text-xs text-slate-500 mt-0.5">{{ toast.description }}</p>
      </div>

      <button
        type="button"
        class="p-1 text-slate-400 hover:text-slate-700 rounded-md"
        @click="dismiss(toast.id)"
      >
        <X class="w-4 h-4" />
      </button>
    </div>
  </div>
</template>
