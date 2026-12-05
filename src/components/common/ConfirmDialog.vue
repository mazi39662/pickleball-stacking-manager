<script setup lang="ts">
import { AlertTriangle } from 'lucide-vue-next'
import AppModal from './AppModal.vue'
import AppButton from './AppButton.vue'

interface Props {
  open: boolean
  title: string
  message: string
  confirmLabel?: string
  cancelLabel?: string
  danger?: boolean
  loading?: boolean
}

withDefaults(defineProps<Props>(), {
  confirmLabel: 'Confirm',
  cancelLabel: 'Cancel',
  danger: false,
  loading: false,
})

const emit = defineEmits<{
  confirm: []
  cancel: []
}>()
</script>

<template>
  <AppModal :open="open" :title="title" max-width="sm" @close="emit('cancel')">
    <div class="flex items-start gap-3">
      <div
        class="p-2.5 rounded-xl shrink-0"
        :class="danger ? 'bg-red-100 text-[#DC2626]' : 'bg-amber-100 text-amber-700'"
      >
        <AlertTriangle class="w-5 h-5" />
      </div>
      <p class="text-sm text-slate-600 leading-relaxed pt-0.5">{{ message }}</p>
    </div>

    <template #footer>
      <AppButton variant="outline" :disabled="loading" @click="emit('cancel')">
        {{ cancelLabel }}
      </AppButton>
      <AppButton
        :variant="danger ? 'danger' : 'primary'"
        :loading="loading"
        @click="emit('confirm')"
      >
        {{ confirmLabel }}
      </AppButton>
    </template>
  </AppModal>
</template>
