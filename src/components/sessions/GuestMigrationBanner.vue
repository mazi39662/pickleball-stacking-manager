<script setup lang="ts">
import { computed } from 'vue'
import { ArrowUpRight, Trash2 } from 'lucide-vue-next'
import AppButton from '@/components/common/AppButton.vue'
import { useAuthStore } from '@/stores/auth'
import { useSessionsStore } from '@/stores/sessions'
import { useToast } from '@/composables/useToast'

const authStore = useAuthStore()
const sessionsStore = useSessionsStore()
const toast = useToast()

const guestPreview = computed(() => authStore.peekPendingGuestBundle())

async function handleTransfer() {
  try {
    const res = await sessionsStore.transferGuestDataToAccount()
    toast.success(
      'Guest session transferred!',
      `"${res.sessionName}" and ${res.createdPlayersCount} new player profile(s) were saved to your account.`,
    )
  } catch (err) {
    toast.error('Transfer failed', (err as Error).message)
  }
}

function handleDiscard() {
  authStore.discardPendingGuestData()
  toast.info('Temporary guest session discarded.')
}
</script>

<template>
  <div
    v-if="guestPreview"
    class="rounded-2xl bg-[#14213D] text-white p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-md"
  >
    <div>
      <p class="text-sm font-bold flex items-center gap-2">
        Transfer your Guest Mode session?
      </p>
      <p class="text-xs sm:text-sm text-slate-300 mt-1">
        Found temporary session
        <span class="font-semibold text-white">"{{ guestPreview.session.sessionName }}"</span>
        with {{ guestPreview.players.length }} player(s) and
        {{ guestPreview.matches.filter((m) => m.status === 'completed').length }} completed game(s).
      </p>
    </div>

    <div class="flex items-center gap-2 shrink-0">
      <AppButton
        variant="winner"
        size="sm"
        :loading="sessionsStore.migrating"
        @click="handleTransfer"
      >
        <ArrowUpRight class="w-4 h-4" />
        <span>Transfer to Account</span>
      </AppButton>
      <button
        type="button"
        class="p-2 rounded-xl text-slate-300 hover:bg-white/10 hover:text-white transition-colors"
        title="Discard temporary guest data"
        @click="handleDiscard"
      >
        <Trash2 class="w-4 h-4" />
      </button>
    </div>
  </div>
</template>
