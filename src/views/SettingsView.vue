<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { useRouter } from 'vue-router'
import {
  Cloud,
  HardDrive,
  LogOut,
  RotateCcw,
  Save,
  ShieldCheck,
  Square,
  UserPlus,
} from 'lucide-vue-next'
import AppCard from '@/components/common/AppCard.vue'
import AppButton from '@/components/common/AppButton.vue'
import AppBadge from '@/components/common/AppBadge.vue'
import ConfirmDialog from '@/components/common/ConfirmDialog.vue'
import { useAuthStore } from '@/stores/auth'
import { useMatchmakingStore } from '@/stores/matchmaking'
import { usePlayersStore } from '@/stores/players'
import { useSessionsStore } from '@/stores/sessions'
import { useOrganizerGuard } from '@/composables/useOrganizerGuard'
import { useToast } from '@/composables/useToast'
import { DEFAULT_STACKING_RULES, type StackingRules } from '@/types'
import { validateCourtCount, validateSessionName } from '@/utils/validators'

const router = useRouter()
const authStore = useAuthStore()
const sessionsStore = useSessionsStore()
const playersStore = usePlayersStore()
const matchmakingStore = useMatchmakingStore()
const { isOrganizer } = useOrganizerGuard()
const toast = useToast()

const activeSession = computed(() => sessionsStore.activeBundle?.session ?? null)

const sessionNameDraft = ref('')
const courtsDraft = ref(2)
const rulesDraft = ref<StackingRules>({ ...DEFAULT_STACKING_RULES })
const saving = ref(false)
const confirmAction = ref<'reset' | 'end' | null>(null)

watch(
  activeSession,
  (s) => {
    if (s) {
      sessionNameDraft.value = s.sessionName
      courtsDraft.value = s.numberOfCourts
      rulesDraft.value = { ...s.rules }
    }
  },
  { immediate: true },
)

async function handleSaveSessionSettings() {
  if (!activeSession.value) return
  const nameCheck = validateSessionName(sessionNameDraft.value)
  if (!nameCheck.valid) {
    toast.error('Invalid session name', nameCheck.error)
    return
  }
  const courtCheck = validateCourtCount(Number(courtsDraft.value))
  if (!courtCheck.valid) {
    toast.error('Invalid court count', courtCheck.error)
    return
  }

  saving.value = true
  try {
    await sessionsStore.updateSessionSettings({
      sessionName: sessionNameDraft.value,
      numberOfCourts: Number(courtsDraft.value),
      rules: rulesDraft.value,
    })
    toast.success('Session settings saved')
  } catch (err) {
    toast.error('Save failed', (err as Error).message)
  } finally {
    saving.value = false
  }
}

async function handleConfirmDestructive() {
  try {
    if (confirmAction.value === 'reset') {
      await matchmakingStore.resetSession()
      toast.info('Session reset')
    } else if (confirmAction.value === 'end') {
      await sessionsStore.endSession()
      toast.info('Session ended')
    }
  } catch (err) {
    toast.error('Action failed', (err as Error).message)
  } finally {
    confirmAction.value = null
  }
}

async function handleLogout() {
  await authStore.logout()
  sessionsStore.clear()
  playersStore.clear()
  router.push('/login')
}
</script>

<template>
  <div class="space-y-6 max-w-4xl">
    <div>
      <h1 class="text-2xl sm:text-3xl font-extrabold text-[#14213D] tracking-tight">Settings</h1>
      <p class="text-sm text-slate-500 mt-0.5">
        Manage account mode, active session configuration, and stacking defaults.
      </p>
    </div>

    <!-- Account & Backend Status -->
    <AppCard>
      <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div class="space-y-1">
          <div class="flex items-center gap-2">
            <h2 class="text-base font-bold text-[#14213D]">Account &amp; Storage</h2>
            <AppBadge :variant="authStore.isGuest ? 'waiting' : 'winner'">
              {{ authStore.isGuest ? 'Guest Mode' : 'Registered Organizer' }}
            </AppBadge>
          </div>
          <p class="text-sm text-slate-700 font-medium">
            {{ authStore.user?.username }} · {{ authStore.user?.email }}
          </p>
          <p class="text-xs text-slate-500 flex items-center gap-1.5">
            <Cloud v-if="authStore.firebaseEnabled" class="w-3.5 h-3.5 text-[#16A34A]" />
            <HardDrive v-else class="w-3.5 h-3.5 text-amber-600" />
            <span v-if="authStore.firebaseEnabled">
              Connected to Firebase Authentication &amp; Cloud Firestore.
            </span>
            <span v-else>
              Running in Local Development Mode (browser storage). Configure Firebase env vars in
              <code>.env</code> to enable cloud sync.
            </span>
          </p>
        </div>

        <div class="flex flex-wrap items-center gap-2">
          <AppButton
            v-if="authStore.isGuest"
            variant="winner"
            size="sm"
            @click="router.push('/register')"
          >
            <UserPlus class="w-4 h-4" />
            <span>Create Account &amp; Save Data</span>
          </AppButton>
          <AppButton variant="outline" size="sm" @click="handleLogout">
            <LogOut class="w-4 h-4" />
            <span>Sign Out</span>
          </AppButton>
        </div>
      </div>
    </AppCard>

    <!-- Active Session Settings -->
    <AppCard v-if="activeSession && isOrganizer">
      <div class="flex items-center justify-between mb-4">
        <div>
          <h2 class="text-base font-bold text-[#14213D]">Active Session Configuration</h2>
          <p class="text-xs text-slate-500 mt-0.5">
            Changes apply immediately to your live matchmaking board.
          </p>
        </div>
        <AppBadge variant="navy" class="gap-1">
          <ShieldCheck class="w-3.5 h-3.5" />
          Organizer Controls
        </AppBadge>
      </div>

      <form class="space-y-4" @submit.prevent="handleSaveSessionSettings">
        <div class="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div class="sm:col-span-2">
            <label class="block text-xs font-bold uppercase tracking-wider text-slate-500 mb-1.5">
              Session Name
            </label>
            <input
              v-model="sessionNameDraft"
              type="text"
              class="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-[#14213D]/20 focus:border-[#14213D]"
            />
          </div>

          <div>
            <label class="block text-xs font-bold uppercase tracking-wider text-slate-500 mb-1.5">
              Number of Courts
            </label>
            <input
              v-model.number="courtsDraft"
              type="number"
              min="1"
              max="24"
              class="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-[#14213D]/20 focus:border-[#14213D]"
            />
          </div>
        </div>

        <div>
          <label class="block text-xs font-bold uppercase tracking-wider text-slate-500 mb-1.5">
            Stacking Strategy
          </label>
          <select
            v-model="rulesDraft.strategy"
            class="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-[#14213D]/20 focus:border-[#14213D]"
          >
            <option value="standard-stack">
              Standard Paddle Stacking (Balanced Waiting / Winners / Losers pods)
            </option>
            <option value="winners-priority">Winners Priority</option>
            <option value="fifo">Strict First-In, First-Out (FIFO)</option>
          </select>
        </div>

        <div class="rounded-xl bg-slate-50 border border-slate-200 p-4 space-y-2.5 text-sm">
          <label class="flex items-center gap-2.5 cursor-pointer">
            <input
              v-model="rulesDraft.keepWinnersTogether"
              type="checkbox"
              class="rounded border-slate-300 text-[#14213D]"
            />
            <span class="font-medium text-slate-800">Keep winning partners together (WIN-WIN)</span>
          </label>

          <label class="flex items-center gap-2.5 cursor-pointer">
            <input
              v-model="rulesDraft.keepLosersTogether"
              type="checkbox"
              class="rounded border-slate-300 text-[#14213D]"
            />
            <span class="font-medium text-slate-800">Keep losing partners together (LOSE-LOSE)</span>
          </label>

          <label class="flex items-center gap-2.5 cursor-pointer">
            <input
              v-model="rulesDraft.allowMixedResults"
              type="checkbox"
              class="rounded border-slate-300 text-[#14213D]"
            />
            <span class="font-medium text-slate-800">Allow mixed individual player results</span>
          </label>

          <label class="flex items-center gap-2.5 cursor-pointer">
            <input
              v-model="rulesDraft.autoFillAfterResult"
              type="checkbox"
              class="rounded border-slate-300 text-[#14213D]"
            />
            <span class="font-medium text-slate-800">
              Auto-assign next available match when a court result is saved
            </span>
          </label>
        </div>

        <div class="flex justify-end">
          <AppButton type="submit" variant="primary" :loading="saving">
            <Save class="w-4 h-4" />
            <span>Save Changes</span>
          </AppButton>
        </div>
      </form>
    </AppCard>

    <!-- Destructive Session Controls -->
    <AppCard v-if="activeSession && isOrganizer" class="border-red-200/80">
      <h2 class="text-base font-bold text-[#DC2626] mb-1">Session Danger Zone</h2>
      <p class="text-xs text-slate-500 mb-4">
        Confirm before resetting match stats or ending the current stacking session.
      </p>

      <div class="flex flex-wrap items-center gap-3">
        <AppButton variant="amber" size="sm" @click="confirmAction = 'reset'">
          <RotateCcw class="w-4 h-4" />
          <span>Reset Current Session</span>
        </AppButton>
        <AppButton
          v-if="activeSession.status !== 'ended'"
          variant="danger"
          size="sm"
          @click="confirmAction = 'end'"
        >
          <Square class="w-4 h-4" />
          <span>End Session</span>
        </AppButton>
      </div>
    </AppCard>

    <ConfirmDialog
      :open="confirmAction !== null"
      :title="confirmAction === 'reset' ? 'Reset Current Session?' : 'End Current Session?'"
      :message="
        confirmAction === 'reset'
          ? 'This clears all active and completed matches in this session and resets all session win/loss counts to zero.'
          : 'This ends the session and archives it into History.'
      "
      :confirm-label="confirmAction === 'reset' ? 'Reset Session' : 'End Session'"
      danger
      @cancel="confirmAction = null"
      @confirm="handleConfirmDestructive"
    />
  </div>
</template>
