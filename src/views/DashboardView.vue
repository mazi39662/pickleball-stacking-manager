<script setup lang="ts">
import { computed, ref } from 'vue'
import { useRouter } from 'vue-router'
import {
  Clock,
  LayoutGrid,
  Play,
  Plus,
  Swords,
  Trophy,
  UserPlus,
  Users,
} from 'lucide-vue-next'
import AppButton from '@/components/common/AppButton.vue'
import AppBadge from '@/components/common/AppBadge.vue'
import EmptyState from '@/components/common/EmptyState.vue'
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
import { calculateWinPercentage, formatRelativeDate } from '@/utils/stats'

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

const activeBundle = computed(() => sessionsStore.activeBundle)
const activeSession = computed(() => activeBundle.value?.session ?? null)
const sessionPlayers = computed(() => activeBundle.value?.players ?? [])

const totalPlayers = computed(() => sessionPlayers.value.length)
const availableCourtsCount = computed(() => matchmakingStore.openCourtNumbers.length)
const totalCourtsCount = computed(() => activeSession.value?.numberOfCourts ?? 0)
const gamesPlayedCount = computed(() => matchmakingStore.completedMatches.length)
const playersWaitingCount = computed(() => matchmakingStore.availablePlayers.length)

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

const sessionStatusVariant = computed(() => {
  switch (activeSession.value?.status) {
    case 'active':
      return 'winner'
    case 'paused':
      return 'waiting'
    case 'ended':
      return 'neutral'
    default:
      return 'navy'
  }
})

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
    toast.success('Player added', `${payload.name} joined the Waiting Queue.`)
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
        'Stacking started!',
        `Assigned ${created.length} court${created.length === 1 ? '' : 's'}.`,
      )
    }
    router.push('/matchmaking')
  } catch (err) {
    toast.warning('Matchmaking opened', (err as Error).message)
    router.push('/matchmaking')
  }
}

function handleSelectLeaderboardEntry(entry: LeaderboardEntry) {
  const found = sessionPlayers.value.find((p) => p.id === entry.id)
  if (found) selectedProfilePlayer.value = found
}
</script>

<template>
  <div class="space-y-6">
    <!-- Top Page Header -->
    <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
      <div>
        <h1 class="text-2xl sm:text-3xl font-extrabold text-[#14213D] tracking-tight">
          Dashboard
        </h1>
        <p class="text-sm text-slate-500 mt-0.5">
          Manage your active open-play session, courts, and live player standings.
        </p>
      </div>

      <div class="flex flex-wrap items-center gap-2">
        <AppButton variant="outline" @click="showCreateSession = true">
          <Plus class="w-4 h-4" />
          <span>Create Session</span>
        </AppButton>
        <AppButton
          v-if="activeSession && isOrganizer && activeSession.status !== 'ended'"
          variant="secondary"
          @click="showAddPlayer = true"
        >
          <UserPlus class="w-4 h-4" />
          <span>Add Player</span>
        </AppButton>
        <AppButton v-if="activeSession" variant="primary" @click="router.push('/matchmaking')">
          <Swords class="w-4 h-4" />
          <span>View Matchmaking</span>
        </AppButton>
      </div>
    </div>

    <!-- Loading Skeleton -->
    <div v-if="sessionsStore.loading" class="grid grid-cols-2 lg:grid-cols-4 gap-4">
      <div
        v-for="i in 4"
        :key="i"
        class="h-24 rounded-2xl bg-white border border-slate-200 animate-pulse"
      />
    </div>

    <!-- Empty State when no session exists -->
    <EmptyState
      v-else-if="!activeSession"
      :icon="Trophy"
      title="No active stacking session yet"
      description="Create your first pickleball open-play session, pick the number of courts, and add players to start automatic paddle stacking."
    >
      <template #actions>
        <AppButton variant="primary" size="lg" @click="showCreateSession = true">
          <Plus class="w-4 h-4" />
          <span>Create Stacking Session</span>
        </AppButton>
      </template>
    </EmptyState>

    <!-- Active Session Dashboard -->
    <template v-else>
      <!-- Active Session Banner Card -->
      <div
        class="bg-[#14213D] text-white rounded-2xl p-5 sm:p-6 shadow-md flex flex-col lg:flex-row lg:items-center justify-between gap-4"
      >
        <div class="space-y-1.5 min-w-0">
          <div class="flex flex-wrap items-center gap-2">
            <AppBadge :variant="sessionStatusVariant" class="uppercase">
              {{ activeSession.status }}
            </AppBadge>
            <span class="text-xs text-slate-300 font-semibold">
              Round {{ activeSession.currentRound }} · Created
              {{ formatRelativeDate(activeSession.createdAt) }}
            </span>
          </div>
          <h2 class="text-xl sm:text-2xl font-extrabold tracking-tight truncate">
            {{ activeSession.sessionName }}
          </h2>
          <p class="text-xs sm:text-sm text-slate-300">
            {{ matchmakingStore.activeMatches.length }} of {{ totalCourtsCount }} courts in play ·
            {{ matchmakingStore.winnersStack.length }} Winners ·
            {{ matchmakingStore.losersStack.length }} Losers ·
            {{ matchmakingStore.waitingQueue.length }} Waiting
          </p>
        </div>

        <div class="flex flex-wrap items-center gap-2.5 shrink-0">
          <select
            v-if="sessionsStore.sessions.length > 1"
            :value="activeSession.id"
            aria-label="Switch active session"
            class="px-3 py-2.5 rounded-xl bg-white/10 border border-white/20 text-white text-xs font-semibold focus:outline-none"
            @change="sessionsStore.selectSession(($event.target as HTMLSelectElement).value)"
          >
            <option
              v-for="b in sessionsStore.sessions"
              :key="b.session.id"
              :value="b.session.id"
              class="text-slate-900"
            >
              {{ b.session.sessionName }} ({{ b.session.status }})
            </option>
          </select>

          <AppButton
            v-if="isOrganizer && activeSession.status !== 'ended'"
            variant="winner"
            size="md"
            @click="handleStartStacking"
          >
            <Play class="w-4 h-4" />
            <span>Start Stacking</span>
          </AppButton>
        </div>
      </div>

      <!-- KPI Grid -->
      <div class="grid grid-cols-2 lg:grid-cols-4 gap-3.5 sm:gap-4">
        <StatCard
          label="Total Players"
          :value="totalPlayers"
          :subtext="`${matchmakingStore.activeMatches.length * 4} playing now`"
          :icon="Users"
          accent="navy"
        />
        <StatCard
          label="Available Courts"
          :value="`${availableCourtsCount} / ${totalCourtsCount}`"
          :subtext="availableCourtsCount === 0 ? 'All courts active' : 'Ready for next match'"
          :icon="LayoutGrid"
          accent="playing"
        />
        <StatCard
          label="Games Played"
          :value="gamesPlayedCount"
          :subtext="`Current Round ${activeSession.currentRound}`"
          :icon="Trophy"
          accent="winner"
        />
        <StatCard
          label="Players Waiting"
          :value="playersWaitingCount"
          :subtext="playersWaitingCount >= 4 ? 'Enough for a match' : 'Need 4 to start'"
          :icon="Clock"
          accent="waiting"
        />
      </div>

      <!-- Player Table + Leaderboard -->
      <div class="grid grid-cols-1 xl:grid-cols-3 gap-6 items-start">
        <div class="xl:col-span-2">
          <DashboardPlayerTable
            :players="sessionPlayers"
            @select-player="selectedProfilePlayer = $event"
          />
        </div>

        <div>
          <LeaderboardCard
            title="Session Leaderboard"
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
