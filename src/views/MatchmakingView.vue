<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import {
  ArrowLeftRight,
  Edit3,
  MoreHorizontal,
  Pause,
  Play,
  Plus,
  RotateCcw,
  Settings2,
  Square,
  Undo2,
  UserCheck,
  UserPlus,
  Zap,
} from 'lucide-vue-next'
import AppButton from '@/components/common/AppButton.vue'
import AppBadge from '@/components/common/AppBadge.vue'
import ConfirmDialog from '@/components/common/ConfirmDialog.vue'
import CourtMatchCard from '@/components/matchmaking/CourtMatchCard.vue'
import StackColumn from '@/components/matchmaking/StackColumn.vue'
import RecordResultModal from '@/components/matchmaking/RecordResultModal.vue'
import EditResultModal from '@/components/matchmaking/EditResultModal.vue'
import SwitchPlayersModal from '@/components/matchmaking/SwitchPlayersModal.vue'
import ManualMatchModal from '@/components/matchmaking/ManualMatchModal.vue'
import StackingRulesModal from '@/components/matchmaking/StackingRulesModal.vue'
import PlayerFormModal from '@/components/players/PlayerFormModal.vue'
import CreateSessionModal from '@/components/sessions/CreateSessionModal.vue'
import { useAuthStore } from '@/stores/auth'
import { useMatchmakingStore } from '@/stores/matchmaking'
import { usePlayersStore } from '@/stores/players'
import { useSessionsStore } from '@/stores/sessions'
import { useOrganizerGuard } from '@/composables/useOrganizerGuard'
import { useToast } from '@/composables/useToast'
import type { MatchOutcomeInput, MatchRecord, StackingRules, StackType } from '@/types'
import { formatShortTime } from '@/utils/stats'

const authStore = useAuthStore()
const sessionsStore = useSessionsStore()
const playersStore = usePlayersStore()
const matchmakingStore = useMatchmakingStore()
const { isOrganizer } = useOrganizerGuard()
const toast = useToast()

const showCreateSession = ref(false)
const showAddPlayer = ref(false)
const showSwitchModal = ref(false)
const switchPreselectedId = ref<string | null>(null)
const showRulesModal = ref(false)
const manualCourtNumber = ref<number | null>(null)
const showSessionMenu = ref(false)
const sessionMenuRef = ref<HTMLElement | null>(null)

function handleDocumentClick(event: MouseEvent) {
  if (
    showSessionMenu.value &&
    sessionMenuRef.value &&
    !sessionMenuRef.value.contains(event.target as Node)
  ) {
    showSessionMenu.value = false
  }
}

onMounted(() => {
  document.addEventListener('click', handleDocumentClick)
})

onBeforeUnmount(() => {
  document.removeEventListener('click', handleDocumentClick)
})

const resultModal = ref<{
  open: boolean
  match: MatchRecord | null
  preset: 'team_a' | 'team_b' | 'mixed'
}>({ open: false, match: null, preset: 'team_a' })

const editModal = ref<{
  open: boolean
  match: MatchRecord | null
}>({ open: false, match: null })

const confirmAction = ref<'reset' | 'end' | null>(null)
const actionLoading = ref(false)

const activeBundle = computed(() => sessionsStore.activeBundle)
const session = computed(() => activeBundle.value?.session ?? null)
const isPausedOrEnded = computed(
  () => session.value?.status === 'paused' || session.value?.status === 'ended',
)

const courtNumbers = computed(() => {
  const count = session.value?.numberOfCourts ?? 0
  return Array.from({ length: count }, (_, idx) => idx + 1)
})

const courtsGridClass = computed(() => {
  const count = courtNumbers.value.length
  if (count <= 1) return 'grid-cols-1 max-w-md mx-auto'
  if (count === 2) return 'grid-cols-1 md:grid-cols-2 max-w-4xl mx-auto'
  return 'grid-cols-1 md:grid-cols-2 xl:grid-cols-3'
})

function matchForCourt(courtNum: number): MatchRecord | null {
  return matchmakingStore.activeMatches.find((m) => m.courtNumber === courtNum) ?? null
}

const recentCompleted = computed(() => matchmakingStore.completedMatches.slice(0, 6))

function playerNames(ids: [string, string]): string {
  return ids.map((id) => matchmakingStore.playersById[id]?.name || 'Player').join(' + ')
}

async function handleFillAllCourts() {
  try {
    const created = await matchmakingStore.fillAllOpenCourts()
    toast.success(
      `Assigned ${created.length} court${created.length === 1 ? '' : 's'}!`,
      'Players moved onto active courts.',
    )
  } catch (err) {
    toast.warning('Cannot fill courts', (err as Error).message)
  }
}

async function handleAssignSingleCourt(courtNumber: number) {
  try {
    await matchmakingStore.assignCourt(courtNumber)
    toast.success(`Court ${courtNumber} assigned`)
  } catch (err) {
    toast.warning('Cannot assign court', (err as Error).message)
  }
}

async function handleManualMatchCreate(payload: {
  courtNumber: number
  teamA: [string, string]
  teamB: [string, string]
}) {
  actionLoading.value = true
  try {
    await matchmakingStore.createManualCourtMatch(
      payload.courtNumber,
      payload.teamA,
      payload.teamB,
    )
    toast.success(`Court ${payload.courtNumber} match started`)
    manualCourtNumber.value = null
  } catch (err) {
    toast.error('Cannot start match', (err as Error).message)
  } finally {
    actionLoading.value = false
  }
}

async function handleConfirmResult(payload: { matchId: string; outcome: MatchOutcomeInput }) {
  actionLoading.value = true
  try {
    const res = await matchmakingStore.submitMatchResult(payload.matchId, payload.outcome)
    toast.success(
      `Court ${res.match.courtNumber} result saved!`,
      res.autoAssignedNext
        ? 'Stacks updated and next match auto-assigned.'
        : 'Player wins, losses, and stacks updated.',
    )
    resultModal.value.open = false
    resultModal.value.match = null
  } catch (err) {
    toast.error('Result not saved', (err as Error).message)
  } finally {
    actionLoading.value = false
  }
}

async function handleEditResult(payload: { matchId: string; outcome: MatchOutcomeInput }) {
  actionLoading.value = true
  try {
    await matchmakingStore.updateCompletedMatchResult(payload.matchId, payload.outcome)
    toast.success('Match result updated', 'Player stats and stacks have been recalculated.')
    editModal.value.open = false
    editModal.value.match = null
  } catch (err) {
    toast.error('Could not edit result', (err as Error).message)
  } finally {
    actionLoading.value = false
  }
}

async function handleUndoLastResult() {
  try {
    const res = await matchmakingStore.undoLastResult()
    toast.info(
      'Last match result undone',
      res.restoredToCourt
        ? `Court ${res.courtNumber} match restored to live play.`
        : 'Player stats reverted cleanly.',
    )
  } catch (err) {
    toast.error('Undo failed', (err as Error).message)
  }
}

async function handleRotatePartners(matchId: string) {
  try {
    await matchmakingStore.rotatePartners(matchId, 0)
    toast.info('Partners rotated')
  } catch (err) {
    toast.error('Could not rotate partners', (err as Error).message)
  }
}

async function handleCancelMatch(matchId: string) {
  try {
    await matchmakingStore.cancelMatch(matchId)
    toast.info('Match cancelled', 'Players returned to their stacks.')
  } catch (err) {
    toast.error('Could not cancel match', (err as Error).message)
  }
}

async function handleDropOnCourtSlot(payload: {
  draggedPlayerId: string
  targetMatchId: string
  targetTeam: 'A' | 'B'
  targetSlot: 0 | 1
}) {
  try {
    await matchmakingStore.moveToCourtSlot(
      payload.draggedPlayerId,
      payload.targetMatchId,
      payload.targetTeam,
      payload.targetSlot,
    )
    toast.success('Court lineup updated')
  } catch (err) {
    toast.error('Move failed', (err as Error).message)
  }
}

async function handleMoveToStack(payload: { playerId: string; targetStack: StackType }) {
  try {
    await matchmakingStore.moveToStack(payload.playerId, payload.targetStack)
    toast.success('Moved player', `Moved to ${payload.targetStack} stack.`)
  } catch (err) {
    toast.warning('Cannot move player', (err as Error).message)
  }
}

async function handleNudge(payload: { playerId: string; direction: 'up' | 'down' }) {
  try {
    await matchmakingStore.nudgePlayer(payload.playerId, payload.direction)
  } catch (err) {
    toast.error('Reorder failed', (err as Error).message)
  }
}

async function handleSwitchConfirm(payload: { playerAId: string; playerBId: string }) {
  actionLoading.value = true
  try {
    await matchmakingStore.switchPlayers(payload.playerAId, payload.playerBId)
    toast.success('Players switched')
    showSwitchModal.value = false
  } catch (err) {
    toast.error('Switch failed', (err as Error).message)
  } finally {
    actionLoading.value = false
  }
}

async function handleDeactivate(playerId: string) {
  try {
    await matchmakingStore.deactivatePlayer(playerId)
    toast.info('Player set to Inactive')
  } catch (err) {
    toast.error('Cannot deactivate', (err as Error).message)
  }
}

async function handleReactivate(playerId: string) {
  try {
    await matchmakingStore.activatePlayer(playerId)
    toast.success('Player returned to Waiting Queue')
  } catch (err) {
    toast.error('Cannot reactivate', (err as Error).message)
  }
}

async function handleAddMidSessionPlayer(payload: { name: string; alsoSaveToRoster: boolean }) {
  actionLoading.value = true
  try {
    let savedPlayerId: string | null = null
    if (payload.alsoSaveToRoster && authStore.isRegistered) {
      const existing = playersStore.savedPlayers.find(
        (p) => p.name.toLowerCase() === payload.name.toLowerCase(),
      )
      if (existing) savedPlayerId = existing.id
      else savedPlayerId = (await playersStore.addSavedPlayer(payload.name)).id
    }
    await matchmakingStore.addPlayer({
      name: payload.name,
      savedPlayerId,
      isGuestPlayer: !savedPlayerId,
    })
    toast.success('Player joined queue', payload.name)
    showAddPlayer.value = false
  } catch (err) {
    toast.error('Could not add player', (err as Error).message)
  } finally {
    actionLoading.value = false
  }
}

async function handleSaveRules(rules: StackingRules) {
  actionLoading.value = true
  try {
    await sessionsStore.updateSessionSettings({ rules })
    toast.success('Stacking rules updated')
    showRulesModal.value = false
  } catch (err) {
    toast.error('Save failed', (err as Error).message)
  } finally {
    actionLoading.value = false
  }
}

async function handleTogglePause() {
  if (!session.value) return
  try {
    if (session.value.status === 'active') {
      await sessionsStore.pauseSession()
      toast.info('Matchmaking paused')
    } else {
      await sessionsStore.resumeSession()
      toast.success('Matchmaking resumed')
    }
  } catch (err) {
    toast.error('Action failed', (err as Error).message)
  }
}

async function handleConfirmDestructive() {
  actionLoading.value = true
  try {
    if (confirmAction.value === 'reset') {
      await matchmakingStore.resetSession()
      toast.info('Session reset', 'All matches cleared and players returned to Waiting Queue.')
    } else if (confirmAction.value === 'end') {
      await sessionsStore.endSession()
      toast.info('Session ended', 'You can review this session anytime in History.')
    }
  } catch (err) {
    toast.error('Action failed', (err as Error).message)
  } finally {
    actionLoading.value = false
    confirmAction.value = null
  }
}
</script>

<template>
  <div class="space-y-6">
    <!-- Empty State if no session: Open Pickleball Court Preview -->
    <div
      v-if="!session || !activeBundle"
      class="court-apron rounded-3xl p-5 sm:p-8 shadow-lg border border-emerald-900/30"
    >
      <div
        class="relative border-2 border-white/95 rounded-[3px] min-h-[300px] sm:min-h-[340px] flex overflow-hidden shadow-xl"
      >
        <!-- Left Service Courts -->
        <div class="court-service-surface flex-1 grid grid-rows-2 divide-y-2 divide-white/95">
          <div />
          <div />
        </div>
        <!-- Left Kitchen / NVZ -->
        <div
          class="court-kitchen-surface w-12 sm:w-20 border-l-2 border-white/95 flex items-center justify-center"
        >
          <span
            class="-rotate-90 text-[10px] font-black uppercase tracking-[0.25em] text-white/30 whitespace-nowrap select-none"
          >
            Kitchen · NVZ
          </span>
        </div>
        <!-- Center Net -->
        <div class="w-2.5 court-net-mesh border-x border-white/90 relative z-10" />
        <!-- Right Kitchen / NVZ -->
        <div
          class="court-kitchen-surface w-12 sm:w-20 border-r-2 border-white/95 flex items-center justify-center"
        >
          <span
            class="rotate-90 text-[10px] font-black uppercase tracking-[0.25em] text-white/30 whitespace-nowrap select-none"
          >
            Kitchen · NVZ
          </span>
        </div>
        <!-- Right Service Courts -->
        <div class="court-service-surface flex-1 grid grid-rows-2 divide-y-2 divide-white/95">
          <div />
          <div />
        </div>

        <!-- Centered CTA Card over the Court -->
        <div class="absolute inset-0 z-20 flex items-center justify-center p-4 bg-slate-950/20">
          <div
            class="w-full max-w-md rounded-2xl bg-white/95 backdrop-blur-md border border-white shadow-2xl p-6 text-center"
          >
            <div
              class="w-12 h-12 rounded-2xl bg-[#0F1D33] text-[#BEF264] flex items-center justify-center mx-auto mb-3 shadow-sm"
            >
              <svg class="w-7 h-7" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                <circle cx="12" cy="12" r="10" fill="currentColor" />
                <circle cx="9" cy="8.5" r="1.4" fill="#0F1D33" />
                <circle cx="15" cy="8.5" r="1.4" fill="#0F1D33" />
                <circle cx="7.5" cy="13.2" r="1.4" fill="#0F1D33" />
                <circle cx="12" cy="12.5" r="1.5" fill="#0F1D33" />
                <circle cx="16.5" cy="13.2" r="1.4" fill="#0F1D33" />
                <circle cx="10.2" cy="16.8" r="1.3" fill="#0F1D33" />
                <circle cx="14.2" cy="16.8" r="1.3" fill="#0F1D33" />
              </svg>
            </div>
            <h2 class="text-lg font-extrabold text-[#14213D]">Courts are Open</h2>
            <p class="text-sm text-slate-600 mt-1.5">
              Create a pickleball stacking session to open courts, manage sideline paddle racks,
              and track live match results.
            </p>
            <div class="mt-5 flex justify-center">
              <AppButton variant="winner" size="lg" @click="showCreateSession = true">
                <Plus class="w-4 h-4" />
                <span>Create Session</span>
              </AppButton>
            </div>
          </div>
        </div>
      </div>
    </div>

    <template v-else>
      <!-- TOP SECTION: Clean, Simple Session Bar -->
      <div
        class="bg-white rounded-2xl shadow-sm border border-slate-200/90 overflow-visible"
      >
        <!-- Fun Pickleball Accent Bar -->
        <div
          class="h-1.5 w-full rounded-t-2xl bg-gradient-to-r from-[#16A34A] via-[#A3E635] to-[#2563EB]"
        />

        <div class="p-4 sm:px-5 sm:py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3.5">
          <!-- Session Title + Simple Inline Stats -->
          <div class="flex items-center gap-3 min-w-0">
            <div
              class="w-11 h-11 rounded-2xl bg-[#0F1D33] flex items-center justify-center shrink-0 shadow-sm"
            >
              <svg
                class="w-6 h-6 text-[#BEF264]"
                viewBox="0 0 24 24"
                fill="none"
                aria-hidden="true"
              >
                <circle cx="12" cy="12" r="10" fill="currentColor" />
                <circle cx="9" cy="8.5" r="1.4" fill="#0F1D33" />
                <circle cx="15" cy="8.5" r="1.4" fill="#0F1D33" />
                <circle cx="7.5" cy="13.2" r="1.4" fill="#0F1D33" />
                <circle cx="12" cy="12.5" r="1.5" fill="#0F1D33" />
                <circle cx="16.5" cy="13.2" r="1.4" fill="#0F1D33" />
                <circle cx="10.2" cy="16.8" r="1.3" fill="#0F1D33" />
                <circle cx="14.2" cy="16.8" r="1.3" fill="#0F1D33" />
              </svg>
            </div>

            <div class="min-w-0">
              <div class="flex items-center gap-2">
                <h1 class="text-lg sm:text-xl font-extrabold text-[#14213D] tracking-tight truncate">
                  {{ session.sessionName }}
                </h1>
                <span
                  class="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-bold shrink-0"
                  :class="
                    session.status === 'active'
                      ? 'bg-emerald-100 text-emerald-700'
                      : session.status === 'paused'
                        ? 'bg-amber-100 text-amber-800'
                        : 'bg-slate-100 text-slate-600'
                  "
                >
                  <span
                    class="w-1.5 h-1.5 rounded-full"
                    :class="
                      session.status === 'active'
                        ? 'bg-emerald-500 animate-pulse'
                        : session.status === 'paused'
                          ? 'bg-amber-500'
                          : 'bg-slate-400'
                    "
                  />
                  {{
                    session.status === 'active'
                      ? `Round ${session.currentRound}`
                      : session.status === 'paused'
                        ? 'Paused'
                        : 'Ended'
                  }}
                </span>
              </div>
              <p class="text-xs sm:text-sm text-slate-500 font-medium mt-0.5">
                {{ session.numberOfCourts }}
                {{ session.numberOfCourts === 1 ? 'Court' : 'Courts' }}
                <span class="mx-1 text-slate-300">·</span>
                {{ activeBundle.players.length }} Players
                <span class="mx-1 text-slate-300">·</span>
                {{ matchmakingStore.completedMatches.length }}
                {{ matchmakingStore.completedMatches.length === 1 ? 'Game' : 'Games' }} played
              </p>
            </div>
          </div>

          <!-- Clean Primary Actions + More Menu -->
          <div v-if="isOrganizer" class="flex items-center gap-2 shrink-0">
            <AppButton
              variant="winner"
              size="sm"
              class="flex-1 sm:flex-none"
              :disabled="
                isPausedOrEnded ||
                matchmakingStore.openCourtNumbers.length === 0 ||
                matchmakingStore.availablePlayers.length < 4
              "
              @click="handleFillAllCourts"
            >
              <Zap class="w-4 h-4" />
              <span>Fill Courts</span>
            </AppButton>

            <AppButton
              variant="outline"
              size="sm"
              class="flex-1 sm:flex-none"
              :disabled="session.status === 'ended'"
              @click="showAddPlayer = true"
            >
              <UserPlus class="w-4 h-4" />
              <span>Add Player</span>
            </AppButton>

            <button
              v-if="matchmakingStore.canUndoLastResult"
              type="button"
              title="Undo last match result"
              class="inline-flex items-center justify-center p-2 rounded-xl border border-slate-200 bg-white text-slate-600 hover:bg-slate-50 hover:text-[#14213D] transition-colors"
              @click="handleUndoLastResult"
            >
              <Undo2 class="w-4 h-4" />
            </button>

            <!-- Compact Session Options Dropdown -->
            <div ref="sessionMenuRef" class="relative">
              <button
                type="button"
                title="More session options"
                class="inline-flex items-center justify-center p-2 rounded-xl border border-slate-200 bg-white text-slate-600 hover:bg-slate-50 hover:text-[#14213D] transition-colors"
                :class="showSessionMenu ? 'bg-slate-100 text-[#14213D] border-slate-300' : ''"
                @click.stop="showSessionMenu = !showSessionMenu"
              >
                <MoreHorizontal class="w-4 h-4" />
              </button>

              <div
                v-if="showSessionMenu"
                class="absolute right-0 mt-2 w-52 rounded-2xl bg-white border border-slate-200 shadow-xl py-1.5 z-40"
              >
                <button
                  type="button"
                  :disabled="activeBundle.players.length < 2"
                  class="w-full px-3.5 py-2 text-left text-xs font-semibold text-slate-700 hover:bg-slate-50 flex items-center gap-2.5 disabled:opacity-40"
                  @click="
                    () => {
                      showSessionMenu = false
                      switchPreselectedId = null
                      showSwitchModal = true
                    }
                  "
                >
                  <ArrowLeftRight class="w-4 h-4 text-slate-400" />
                  <span>Switch Players</span>
                </button>

                <button
                  type="button"
                  class="w-full px-3.5 py-2 text-left text-xs font-semibold text-slate-700 hover:bg-slate-50 flex items-center gap-2.5"
                  @click="
                    () => {
                      showSessionMenu = false
                      showRulesModal = true
                    }
                  "
                >
                  <Settings2 class="w-4 h-4 text-slate-400" />
                  <span>Stacking Rules</span>
                </button>

                <button
                  type="button"
                  class="w-full px-3.5 py-2 text-left text-xs font-semibold text-slate-700 hover:bg-slate-50 flex items-center gap-2.5"
                  @click="
                    () => {
                      showSessionMenu = false
                      handleTogglePause()
                    }
                  "
                >
                  <Pause v-if="session.status === 'active'" class="w-4 h-4 text-slate-400" />
                  <Play v-else class="w-4 h-4 text-emerald-600" />
                  <span>{{ session.status === 'active' ? 'Pause Session' : 'Resume Session' }}</span>
                </button>

                <div class="my-1 border-t border-slate-100" />

                <button
                  type="button"
                  class="w-full px-3.5 py-2 text-left text-xs font-semibold text-amber-700 hover:bg-amber-50 flex items-center gap-2.5"
                  @click="
                    () => {
                      showSessionMenu = false
                      confirmAction = 'reset'
                    }
                  "
                >
                  <RotateCcw class="w-4 h-4" />
                  <span>Reset Session</span>
                </button>

                <button
                  v-if="session.status !== 'ended'"
                  type="button"
                  class="w-full px-3.5 py-2 text-left text-xs font-semibold text-red-600 hover:bg-red-50 flex items-center gap-2.5"
                  @click="
                    () => {
                      showSessionMenu = false
                      confirmAction = 'end'
                    }
                  "
                >
                  <Square class="w-4 h-4" />
                  <span>End Session</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>

      <!-- MAIN SECTION: Pickleball Courts -->
      <section
        class="court-complex-bg rounded-3xl p-4 sm:p-5 shadow-md border border-emerald-950/30 space-y-4"
      >
        <div class="flex items-center justify-between gap-2">
          <h2 class="text-base sm:text-lg font-extrabold text-white tracking-tight flex items-center gap-2">
            <span>Courts</span>
            <span
              class="px-2.5 py-0.5 rounded-full bg-white/15 text-[#BEF264] text-xs font-bold"
            >
              {{ matchmakingStore.activeMatches.length }} of {{ session.numberOfCourts }} playing
            </span>
          </h2>
        </div>

        <div class="grid gap-4 sm:gap-5" :class="courtsGridClass">
          <CourtMatchCard
            v-for="courtNum in courtNumbers"
            :key="courtNum"
            :court-number="courtNum"
            :match="matchForCourt(courtNum)"
            :players-by-id="matchmakingStore.playersById"
            :available-count="matchmakingStore.availablePlayers.length"
            :can-manage="isOrganizer && session.status !== 'ended'"
            :is-paused-or-ended="isPausedOrEnded"
            :submitting="
              Boolean(
                matchForCourt(courtNum) &&
                  matchmakingStore.submittingMatchIds.has(matchForCourt(courtNum)!.id),
              )
            "
            @assign-next="handleAssignSingleCourt"
            @open-manual-pick="manualCourtNumber = $event"
            @open-result-modal="
              (p) => {
                resultModal = { open: true, match: p.match, preset: p.preset }
              }
            "
            @rotate-partners="handleRotatePartners"
            @cancel-match="handleCancelMatch"
            @open-switch-from-player="
              (pid) => {
                switchPreselectedId = pid
                showSwitchModal = true
              }
            "
            @drop-player-on-slot="handleDropOnCourtSlot"
          />
        </div>
      </section>

      <!-- BOTTOM SECTION: Simple, Fun Paddle Racks -->
      <section class="space-y-3">
        <div class="flex items-center justify-between gap-2">
          <div class="flex items-center gap-2">
            <h2 class="text-base sm:text-lg font-extrabold text-[#14213D] tracking-tight">
              Paddle Racks
            </h2>
            <span
              class="px-2.5 py-0.5 rounded-full bg-emerald-100 text-emerald-700 text-xs font-bold"
            >
              {{ matchmakingStore.availablePlayers.length }} ready
            </span>
          </div>
          <p class="text-xs text-slate-400 hidden sm:block">
            Drag players or tap ⋯ to move
          </p>
        </div>

        <div class="grid grid-cols-1 lg:grid-cols-3 gap-4">
          <StackColumn
            title="Winners"
            subtitle="Won last game"
            stack="winners"
            :players="matchmakingStore.winnersStack"
            :can-manage="isOrganizer && session.status !== 'ended'"
            @drop-player="handleMoveToStack"
            @move-to-stack="handleMoveToStack"
            @nudge="handleNudge"
            @switch-player="
              (pid) => {
                switchPreselectedId = pid
                showSwitchModal = true
              }
            "
            @deactivate="handleDeactivate"
          />

          <StackColumn
            title="Losers"
            subtitle="Ready for rematch"
            stack="losers"
            :players="matchmakingStore.losersStack"
            :can-manage="isOrganizer && session.status !== 'ended'"
            @drop-player="handleMoveToStack"
            @move-to-stack="handleMoveToStack"
            @nudge="handleNudge"
            @switch-player="
              (pid) => {
                switchPreselectedId = pid
                showSwitchModal = true
              }
            "
            @deactivate="handleDeactivate"
          />

          <StackColumn
            title="Waiting"
            subtitle="Up next in line"
            stack="waiting"
            :players="matchmakingStore.waitingQueue"
            :can-manage="isOrganizer && session.status !== 'ended'"
            @drop-player="handleMoveToStack"
            @move-to-stack="handleMoveToStack"
            @nudge="handleNudge"
            @switch-player="
              (pid) => {
                switchPreselectedId = pid
                showSwitchModal = true
              }
            "
            @deactivate="handleDeactivate"
          />
        </div>
      </section>

      <!-- Courtside Bench / Inactive Players -->
      <section
        v-if="matchmakingStore.inactivePlayers.length > 0"
        class="bg-white rounded-2xl border border-slate-200 p-4 shadow-xs"
      >
        <h3 class="text-xs font-extrabold uppercase tracking-wider text-slate-500 mb-2.5">
          Courtside Bench · Sitting Out ({{ matchmakingStore.inactivePlayers.length }})
        </h3>
        <div class="flex flex-wrap gap-2">
          <div
            v-for="p in matchmakingStore.inactivePlayers"
            :key="p.id"
            class="inline-flex items-center gap-2 px-3 py-1.5 rounded-xl bg-slate-100 text-sm font-semibold text-slate-700"
          >
            <span>{{ p.name }}</span>
            <button
              v-if="isOrganizer"
              type="button"
              class="inline-flex items-center gap-1 text-xs font-bold text-[#16A34A] hover:underline"
              @click="handleReactivate(p.id)"
            >
              <UserCheck class="w-3.5 h-3.5" />
              <span>Rejoin</span>
            </button>
          </div>
        </div>
      </section>

      <!-- Recent Completed Results with Quick Edit & Undo -->
      <section
        v-if="recentCompleted.length > 0"
        class="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden"
      >
        <div class="px-4 py-3.5 border-b border-slate-100 flex items-center justify-between">
          <h3 class="text-sm font-extrabold text-[#14213D] uppercase tracking-wide">
            Recent Match Results
          </h3>
          <button
            v-if="isOrganizer && matchmakingStore.canUndoLastResult"
            type="button"
            class="inline-flex items-center gap-1.5 text-xs font-bold text-[#14213D] hover:underline"
            @click="handleUndoLastResult"
          >
            <Undo2 class="w-3.5 h-3.5" />
            <span>Undo Last Result</span>
          </button>
        </div>

        <div class="divide-y divide-slate-100">
          <div
            v-for="m in recentCompleted"
            :key="m.id"
            class="px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-sm"
          >
            <div class="min-w-0">
              <div class="flex flex-wrap items-center gap-2">
                <span class="text-xs font-bold text-slate-500">
                  Court {{ m.courtNumber }} · R{{ m.roundNumber }}
                </span>
                <AppBadge
                  :variant="m.winner === 'mixed' ? 'waiting' : 'winner'"
                >
                  {{
                    m.winner === 'team_a'
                      ? 'Team A Won'
                      : m.winner === 'team_b'
                        ? 'Team B Won'
                        : 'Mixed Result'
                  }}
                </AppBadge>
                <span class="text-xs text-slate-400">{{ formatShortTime(m.completedAt) }}</span>
              </div>
              <p class="text-xs sm:text-sm text-slate-700 mt-1">
                <span :class="m.winner === 'team_a' ? 'font-bold text-[#16A34A]' : ''">
                  {{ playerNames(m.teamAPlayerIds) }}
                </span>
                <span class="text-slate-400 mx-1.5">vs</span>
                <span :class="m.winner === 'team_b' ? 'font-bold text-[#16A34A]' : ''">
                  {{ playerNames(m.teamBPlayerIds) }}
                </span>
              </p>
            </div>

            <AppButton
              v-if="isOrganizer"
              variant="outline"
              size="sm"
              @click="editModal = { open: true, match: m }"
            >
              <Edit3 class="w-3.5 h-3.5" />
              <span>Edit Result</span>
            </AppButton>
          </div>
        </div>
      </section>
    </template>

    <!-- Modals -->
    <RecordResultModal
      v-if="session"
      :open="resultModal.open"
      :match="resultModal.match"
      :preset="resultModal.preset"
      :players-by-id="matchmakingStore.playersById"
      :rules="session.rules"
      :loading="actionLoading"
      @close="resultModal.open = false"
      @confirm="handleConfirmResult"
    />

    <EditResultModal
      v-if="session"
      :open="editModal.open"
      :match="editModal.match"
      :players-by-id="matchmakingStore.playersById"
      :rules="session.rules"
      :loading="actionLoading"
      @close="editModal.open = false"
      @save="handleEditResult"
    />

    <SwitchPlayersModal
      v-if="activeBundle"
      :open="showSwitchModal"
      :players="activeBundle.players"
      :preselected-player-id="switchPreselectedId"
      :loading="actionLoading"
      @close="showSwitchModal = false"
      @confirm="handleSwitchConfirm"
    />

    <ManualMatchModal
      :open="manualCourtNumber !== null"
      :court-number="manualCourtNumber"
      :available-players="matchmakingStore.availablePlayers"
      :loading="actionLoading"
      @close="manualCourtNumber = null"
      @confirm="handleManualMatchCreate"
    />

    <StackingRulesModal
      v-if="session"
      :open="showRulesModal"
      :rules="session.rules"
      :loading="actionLoading"
      @close="showRulesModal = false"
      @save="handleSaveRules"
    />

    <PlayerFormModal
      :open="showAddPlayer"
      mode="add-session"
      :loading="actionLoading"
      @close="showAddPlayer = false"
      @submit="handleAddMidSessionPlayer"
    />

    <CreateSessionModal
      :open="showCreateSession"
      @close="showCreateSession = false"
    />

    <ConfirmDialog
      :open="confirmAction !== null"
      :title="confirmAction === 'reset' ? 'Reset Session?' : 'End Session?'"
      :message="
        confirmAction === 'reset'
          ? 'This will clear all active and completed matches, reset wins and losses to zero for this session, and place players back in the Waiting Queue.'
          : 'Ending this session will mark it complete and archive it in History. You can still view its match results later.'
      "
      :confirm-label="confirmAction === 'reset' ? 'Reset Session' : 'End Session'"
      danger
      :loading="actionLoading"
      @cancel="confirmAction = null"
      @confirm="handleConfirmDestructive"
    />
  </div>
</template>
