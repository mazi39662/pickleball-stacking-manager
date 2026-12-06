<script setup lang="ts">
import { computed, ref } from 'vue'
import { useRouter } from 'vue-router'
import {
  ArrowRight,
  Clock,
  LayoutGrid,
  Plus,
  Swords,
  Trophy,
  UserPlus,
  Users,
  Zap,
} from 'lucide-vue-next'
import AppButton from '@/components/common/AppButton.vue'
import StatCard from '@/components/dashboard/StatCard.vue'
import DashboardPlayerTable from '@/components/dashboard/DashboardPlayerTable.vue'
import LeaderboardCard from '@/components/players/LeaderboardCard.vue'
import PlayerFormModal from '@/components/players/PlayerFormModal.vue'
import PlayerProfileModal from '@/components/players/PlayerProfileModal.vue'
import CreateSessionModal from '@/components/sessions/CreateSessionModal.vue'
import { useAuthStore } from '@/stores/auth'
import { useMatchmakingStore } from '@/stores/matchmaking'
import { usePlayersStore } from '@/stores/players'
import { useSessionsStore } from '@/stores/sessions'
import { useOrganizerGuard } from '@/composables/useOrganizerGuard'
import { useToast } from '@/composables/useToast'
import type { LeaderboardEntry, SessionPlayer } from '@/types'
import { calculateWinPercentage } from '@/utils/stats'

const router = useRouter()
const authStore = useAuthStore()
const sessionsStore = useSessionsStore()
const playersStore = usePlayersStore()
const matchmakingStore = useMatchmakingStore()
const { isOrganizer } = useOrganizerGuard()
const toast = useToast()

const showCreateSession = ref(false)
const showAddPlayer = ref(false)
const addingPlayer = ref(false)
const selectedProfilePlayer = ref<SessionPlayer | null>(null)
const mobileTab = ref<'players' | 'leaderboard'>('players')

const activeBundle = computed(() => sessionsStore.activeBundle)
const activeSession = computed(() => activeBundle.value?.session ?? null)
const sessionPlayers = computed(() => activeBundle.value?.players ?? [])

const totalPlayers = computed(() => sessionPlayers.value.length)
const liveCourtsCount = computed(() => matchmakingStore.activeMatches.length)
const availableCourtsCount = computed(() => matchmakingStore.openCourtNumbers.length)
const totalCourtsCount = computed(() => activeSession.value?.numberOfCourts ?? 0)
const gamesPlayedCount = computed(() => matchmakingStore.completedMatches.length)
const playersWaitingCount = computed(() => matchmakingStore.availablePlayers.length)

const canQuickStart = computed(
  () =>
    Boolean(activeSession.value) &&
    isOrganizer.value &&
    activeSession.value?.status !== 'ended' &&
    availableCourtsCount.value > 0 &&
    playersWaitingCount.value >= 4,
)

const leaderboardEntries = computed<LeaderboardEntry[]>(() =>
  sessionPlayers.value.map((p) => ({
    id: p.id,
    name: p.name,
    wins: p.wins,
    losses: p.losses,
    totalGames: p.totalGames,
    winPercentage: calculateWinPercentage(p.wins, p.totalGames),
  })),
)

async function handleQuickAddPlayer(payload: { name: string; alsoSaveToRoster: boolean }) {
  addingPlayer.value = true
  try {
    let savedPlayerId: string | null = null
    if (payload.alsoSaveToRoster && authStore.isRegistered) {
      const existing = playersStore.savedPlayers.find(
        (p) => p.name.toLowerCase() === payload.name.toLowerCase(),
      )
      if (existing) {
        savedPlayerId = existing.id
      } else {
        const saved = await playersStore.addSavedPlayer(payload.name)
        savedPlayerId = saved.id
      }
    }
    await matchmakingStore.addPlayer({
      name: payload.name,
      savedPlayerId,
      isGuestPlayer: !savedPlayerId,
    })
    toast.success('Player added', `${payload.name} joined the Waiting rack.`)
    showAddPlayer.value = false
  } catch (err) {
    toast.error('Could not add player', (err as Error).message)
  } finally {
    addingPlayer.value = false
  }
}

async function handleStartStacking() {
  if (!activeSession.value) {
    showCreateSession.value = true
    return
  }

  try {
    if (activeSession.value.status === 'paused') {
      await sessionsStore.resumeSession()
    }
    if (
      matchmakingStore.openCourtNumbers.length > 0 &&
      matchmakingStore.availablePlayers.length >= 4 &&
      activeSession.value.status !== 'ended'
    ) {
      const created = await matchmakingStore.fillAllOpenCourts()
      toast.success(
        'Courts filled!',
        `Assigned ${created.length} court${created.length === 1 ? '' : 's'}.`,
      )
    }
    router.push('/matchmaking')
  } catch (err) {
    toast.warning('Courts opened', (err as Error).message)
    router.push('/matchmaking')
  }
}

function handleSelectLeaderboardEntry(entry: LeaderboardEntry) {
  const found = sessionPlayers.value.find((p) => p.id === entry.id)
  if (found) selectedProfilePlayer.value = found
}
</script>

<template>
  <div class="space-y-4 sm:space-y-5">
    <!-- Compact Mobile-First Header -->
    <div class="flex items-center justify-between gap-3">
      <div class="flex items-center gap-2.5 min-w-0">
        <div
          class="w-9 h-9 rounded-xl bg-[#0F1D33] flex items-center justify-center shrink-0 shadow-sm"
        >
          <svg class="w-5 h-5 text-[#BEF264]" viewBox="0 0 24 24" fill="none" aria-hidden="true">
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
          <h1 class="text-lg sm:text-2xl font-black text-[#0F1D33] tracking-tight truncate">
            {{ activeSession ? activeSession.sessionName : 'Ready to Play?' }}
          </h1>
        </div>
      </div>

      <div class="flex items-center gap-2 shrink-0">
        <select
          v-if="activeSession && sessionsStore.sessions.length > 1"
          :value="activeSession.id"
          aria-label="Switch session"
          class="max-w-[130px] sm:max-w-[180px] px-2.5 py-2 rounded-xl bg-white border border-slate-200 text-slate-700 text-xs font-bold focus:outline-none truncate"
          @change="sessionsStore.selectSession(($event.target as HTMLSelectElement).value)"
        >
          <option
            v-for="b in sessionsStore.sessions"
            :key="b.session.id"
            :value="b.session.id"
          >
            {{ b.session.sessionName }}
          </option>
        </select>

        <button
          type="button"
          class="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white border border-slate-200 text-xs font-bold text-[#14213D] shadow-xs hover:bg-slate-50 active:scale-[0.98] transition-all"
          @click="showCreateSession = true"
        >
          <Plus class="w-3.5 h-3.5 text-[#16A34A]" />
          <span>New</span>
        </button>
      </div>
    </div>

    <!-- Loading Skeleton -->
    <div v-if="sessionsStore.loading" class="grid grid-cols-2 lg:grid-cols-4 gap-3">
      <div
        v-for="i in 4"
        :key="i"
        class="h-24 rounded-2xl bg-white border border-slate-200 animate-pulse"
      />
    </div>

    <!-- Fun Empty State when no session exists -->
    <div
      v-else-if="!activeSession"
      class="court-apron rounded-3xl p-4 sm:p-6 shadow-lg border border-emerald-900/20"
    >
      <div class="rounded-2xl bg-white/95 backdrop-blur-md p-6 sm:p-8 text-center shadow-xl">
        <div
          class="w-14 h-14 rounded-2xl bg-[#0F1D33] text-[#BEF264] flex items-center justify-center mx-auto mb-4 shadow-md"
        >
          <svg class="w-8 h-8" viewBox="0 0 24 24" fill="none" aria-hidden="true">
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

        <h2 class="text-xl font-black text-[#0F1D33] tracking-tight">
          Start your first open play
        </h2>
        <p class="text-sm text-slate-600 mt-1.5 max-w-sm mx-auto">
          Pick how many courts you have, drop in your players, and let CourtStack handle the paddle
          racks.
        </p>

        <div class="mt-5 max-w-xs mx-auto">
          <AppButton variant="winner" size="lg" full-width @click="showCreateSession = true">
            <Plus class="w-4 h-4" />
            <span>Create Session</span>
          </AppButton>
        </div>
      </div>
    </div>

    <!-- Active Session Dashboard -->
    <template v-else>
      <!-- Simple Thumb-Friendly Action Row -->
      <div class="flex flex-col sm:flex-row gap-2.5">
        <AppButton
          v-if="canQuickStart"
          variant="winner"
          size="lg"
          class="w-full sm:flex-1 shadow-sm"
          @click="handleStartStacking"
        >
          <Zap class="w-4 h-4" />
          <span>Fill Courts &amp; Play</span>
          <ArrowRight class="w-4 h-4" />
        </AppButton>

        <AppButton
          v-else
          variant="winner"
          size="lg"
          class="w-full sm:flex-1 shadow-sm"
          @click="router.push('/matchmaking')"
        >
          <Swords class="w-4 h-4" />
          <span>Open Live Courts</span>
          <ArrowRight class="w-4 h-4" />
        </AppButton>

        <div
          v-if="isOrganizer && activeSession.status !== 'ended'"
          class="grid gap-2 sm:flex"
          :class="canQuickStart ? 'grid-cols-2' : 'grid-cols-1'"
        >
          <AppButton variant="outline" size="lg" @click="showAddPlayer = true">
            <UserPlus class="w-4 h-4 text-[#16A34A]" />
            <span>Add Player</span>
          </AppButton>

          <AppButton
            v-if="canQuickStart"
            variant="outline"
            size="lg"
            @click="router.push('/matchmaking')"
          >
            <Swords class="w-4 h-4 text-sky-600" />
            <span>Courts</span>
          </AppButton>
        </div>
      </div>

      <!-- 4 Clean Stat Tiles (2x2 on mobile, 4-col on desktop) -->
      <div class="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <StatCard
          label="Courts Live"
          :value="`${liveCourtsCount}/${totalCourtsCount}`"
          :subtext="availableCourtsCount === 0 ? 'All courts full!' : `${availableCourtsCount} open`"
          :icon="LayoutGrid"
          accent="playing"
        />
        <StatCard
          label="Ready to Play"
          :value="playersWaitingCount"
          :subtext="
            playersWaitingCount >= 4
              ? 'Ready for a match'
              : `Need ${4 - playersWaitingCount} more`
          "
          :icon="Clock"
          accent="waiting"
        />
        <StatCard
          label="Players"
          :value="totalPlayers"
          :subtext="`${liveCourtsCount * 4} on court now`"
          :icon="Users"
          accent="navy"
        />
        <StatCard
          label="Games Played"
          :value="gamesPlayedCount"
          :subtext="`Round ${activeSession.currentRound}`"
          :icon="Trophy"
          accent="winner"
        />
      </div>

      <!-- Mobile Tab Switcher (Prevents duplicate long scrolling on phones!) -->
      <div class="lg:hidden grid grid-cols-2 p-1 rounded-2xl bg-slate-200/70">
        <button
          type="button"
          class="py-2.5 px-3 rounded-xl text-xs font-extrabold flex items-center justify-center gap-1.5 transition-all"
          :class="
            mobileTab === 'players'
              ? 'bg-white text-[#0F1D33] shadow-sm'
              : 'text-slate-600'
          "
          @click="mobileTab = 'players'"
        >
          <Users class="w-3.5 h-3.5" />
          <span>Players ({{ totalPlayers }})</span>
        </button>
        <button
          type="button"
          class="py-2.5 px-3 rounded-xl text-xs font-extrabold flex items-center justify-center gap-1.5 transition-all"
          :class="
            mobileTab === 'leaderboard'
              ? 'bg-white text-[#0F1D33] shadow-sm'
              : 'text-slate-600'
          "
          @click="mobileTab = 'leaderboard'"
        >
          <Trophy class="w-3.5 h-3.5" />
          <span>Top Players</span>
        </button>
      </div>

      <!-- Players & Top Players (Tabbed on Mobile, Side-by-Side on Desktop) -->
      <div class="grid grid-cols-1 lg:grid-cols-5 gap-4 sm:gap-5 items-start">
        <div
          class="lg:col-span-3"
          :class="mobileTab === 'players' ? 'block' : 'hidden lg:block'"
        >
          <DashboardPlayerTable
            :players="sessionPlayers"
            @select-player="selectedProfilePlayer = $event"
          />
        </div>

        <div
          class="lg:col-span-2"
          :class="mobileTab === 'leaderboard' ? 'block' : 'hidden lg:block'"
        >
          <LeaderboardCard
            title="Top Players"
            :entries="leaderboardEntries"
            @select="handleSelectLeaderboardEntry"
          />
        </div>
      </div>
    </template>

    <!-- Modals -->
    <CreateSessionModal
      :open="showCreateSession"
      @close="showCreateSession = false"
    />

    <PlayerFormModal
      :open="showAddPlayer"
      mode="add-session"
      :loading="addingPlayer"
      @close="showAddPlayer = false"
      @submit="handleQuickAddPlayer"
    />

    <PlayerProfileModal
      :open="Boolean(selectedProfilePlayer)"
      :player="selectedProfilePlayer"
      :match-results="activeBundle?.matchResults ?? []"
      :matches="activeBundle?.matches ?? []"
      :players-by-id="matchmakingStore.playersById"
      @close="selectedProfilePlayer = null"
    />
  </div>
</template>
