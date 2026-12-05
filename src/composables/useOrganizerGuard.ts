import { computed } from 'vue'
import { useAuthStore } from '@/stores/auth'
import { useSessionsStore } from '@/stores/sessions'

export function useOrganizerGuard() {
  const authStore = useAuthStore()
  const sessionsStore = useSessionsStore()

  const isOrganizer = computed(() => sessionsStore.isCurrentUserOrganizer)

  const isSessionEditable = computed(() => {
    const status = sessionsStore.activeBundle?.session.status
    return isOrganizer.value && status !== 'ended'
  })

  function checkOrganizerOrThrow() {
    if (!authStore.user || !isOrganizer.value) {
      throw new Error('Only the session organizer is authorized to perform this action.')
    }
  }

  return {
    isOrganizer,
    isSessionEditable,
    checkOrganizerOrThrow,
  }
}
