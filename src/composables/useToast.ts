import { ref } from 'vue'
import { generateId } from '@/utils/stats'

export type ToastType = 'success' | 'error' | 'info' | 'warning'

export interface ToastMessage {
  id: string
  type: ToastType
  title: string
  description?: string
}

const toasts = ref<ToastMessage[]>([])

export function useToast() {
  function push(type: ToastType, title: string, description?: string, durationMs = 3600) {
    const id = generateId('toast')
    toasts.value.push({ id, type, title, description })
    if (durationMs > 0) {
      window.setTimeout(() => {
        dismiss(id)
      }, durationMs)
    }
    return id
  }

  function dismiss(id: string) {
    toasts.value = toasts.value.filter((t) => t.id !== id)
  }

  return {
    toasts,
    dismiss,
    success: (title: string, description?: string) => push('success', title, description),
    error: (title: string, description?: string) => push('error', title, description, 5000),
    info: (title: string, description?: string) => push('info', title, description),
    warning: (title: string, description?: string) => push('warning', title, description, 4500),
  }
}
