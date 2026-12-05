<script setup lang="ts">
import { watch } from 'vue'
import { X } from 'lucide-vue-next'

interface Props {
  open: boolean
  title: string
  subtitle?: string
  maxWidth?: 'sm' | 'md' | 'lg' | 'xl'
}

const props = withDefaults(defineProps<Props>(), {
  subtitle: '',
  maxWidth: 'md',
})

const emit = defineEmits<{
  close: []
}>()

const maxWidthClass: Record<NonNullable<Props['maxWidth']>, string> = {
  sm: 'max-w-sm',
  md: 'max-w-md',
  lg: 'max-w-lg',
  xl: 'max-w-2xl',
}

watch(
  () => props.open,
  (val) => {
    document.body.style.overflow = val ? 'hidden' : ''
  },
)
</script>

<template>
  <Teleport to="body">
    <div
      v-if="open"
      class="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 bg-slate-900/50 backdrop-blur-[1px]"
      @click.self="emit('close')"
    >
      <div
        class="w-full bg-white rounded-t-2xl sm:rounded-2xl shadow-xl border border-slate-200 max-h-[90vh] flex flex-col overflow-hidden"
        :class="maxWidthClass[maxWidth]"
      >
        <div class="flex items-start justify-between gap-3 px-5 py-4 border-b border-slate-100">
          <div class="min-w-0">
            <h2 class="text-base sm:text-lg font-bold text-[#14213D] truncate">{{ title }}</h2>
            <p v-if="subtitle" class="text-xs sm:text-sm text-slate-500 mt-0.5">{{ subtitle }}</p>
          </div>
          <button
            type="button"
            aria-label="Close dialog"
            class="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors"
            @click="emit('close')"
          >
            <X class="w-5 h-5" />
          </button>
        </div>

        <div class="p-5 overflow-y-auto flex-1">
          <slot />
        </div>

        <div
          v-if="$slots.footer"
          class="px-5 py-3.5 bg-slate-50 border-t border-slate-100 flex items-center justify-end gap-2.5"
        >
          <slot name="footer" />
        </div>
      </div>
    </div>
  </Teleport>
</template>
