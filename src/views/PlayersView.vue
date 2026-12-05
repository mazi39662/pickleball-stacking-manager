<script setup lang="ts">
import { computed, ref } from 'vue'
import { useRouter } from 'vue-router'
import {
  ArrowLeftRight,
  BarChart2,
  BookmarkPlus,
  Edit3,
  Plus,
  Search,
  Trash2,
  UserCheck,
  UserMinus,
  UserPlus,
  Users,
} from 'lucide-vue-next'
import AppButton from '@/components/common/AppButton.vue'
import AppBadge from '@/components/common/AppBadge.vue'
import ConfirmDialog from '@/components/common/ConfirmDialog.vue'
import EmptyState from '@/components/common/EmptyState.vue'
import PlayerFormModal from '@/components/players/PlayerFormModal.vue'
import AddSavedPlayersModal from '@/components/players/AddSavedPlayersModal.vue'
import PlayerProfileModal from '@/components/players/PlayerProfileModal.vue'
import LeaderboardCard from '@/components/players/LeaderboardCard.vue'
import SwitchPlayersModal from '@/components/matchmaking/SwitchPlayersModal.vue'
import CreateSessionModal from '@/components/sessions/CreateSessionModal.vue'
import { useAuthStore } from '@/stores/auth'
import { useMatchmakingStore } from '@/stores/matchmaking'
import { usePlayersStore } from '@/stores/players'
import { useSessionsStore } from '@/stores/sessions'
import { useOrganizerGuard } from '@/composables/useOrganizerGuard'
import { useToast } from '@/composables/useToast'
import type { LeaderboardEntry, SavedPlayer, SessionPlayer, StackType } from '@/types'
import { calculateWinPercentage, formatWinPercentage } from '@/utils/stats'

const router = useRouter()
const authStore = useAuthStore()
const playersStore = usePlayersStore()
const sessionsStore = useSessionsStore()
const matchmakingStore = useMatchmakingStore()
const { isOrganizer } = useOrganizerGuard()
const toast = useToast()

const activeTab = ref<'session' | 'saved' | 'leaderboard'>('session')
const searchQuery = ref('')
const statusFilter = ref<'all' | SessionPlayer['currentStatus']>('all')

const showCreateSession = ref(false)
const showAddSavedToSession = ref(false)
const showSwitchModal = ref(false)
const switchPreselectedId = ref<string | null>(null)

const playerModalState = ref<{
  open: boolean
  mode: 'add-session' | 'edit-session' | 'add-saved' | 'edit-saved'
  targetId?: string
  initialName?: string
}>({ open: false, mode: 'add-session' })
const savingPlayer = ref(false)

const deleteConfirm = ref<{
  open: boolean
  scope: 'session' | 'saved'
  id: string
  name: string
}>({ open: false, scope: 'session', id: '', name: '' })

const profilePlayer = ref<{
  id: string
  name: string
  wins: number
  losses: number
  totalGames: number
} | null>(null)

const activeBundle = computed(() => sessionsStore.activeBundle)
const sessionPlayers = computed(() => activeBundle.value?.players ?? [])

const filteredSessionPlayers = computed(() => {
  const q = searchQuery.value.trim().toLowerCase()
  return sessionPlayers.value.filter((p) => {
    const matchesQuery = !q || p.name.toLowerCase().includes(q)
    const matchesStatus = statusFilter.value === 'all' || p.currentStatus === statusFilter.value
    return matchesQuery && matchesStatus
  })
})

const filteredSavedPlayers = computed(() => {
  const q = searchQuery.value.trim().toLowerCase()
  return playersStore.sortedSavedPlayers.filter((p) => !q || p.name.toLowerCase().includes(q))
})

const sessionLeaderboard = computed<LeaderboardEntry[]>(() =>
  sessionPlayers.value.map((p) => ({
    id: p.id,
    name: p.name,
    wins: p.wins,
    losses: p.losses,
    totalGames: p.totalGames,
    winPercentage: calculateWinPercentage(p.wins, p.totalGames),
  })),
)

const lifetimeLeaderboard = computed<LeaderboardEntry[]>(() =>
  playersStore.savedPlayers.map((p) => ({
    id: p.id,
    name: p.name,
    wins: p.wins,
    losses: p.losses,
    totalGames: p.totalGames,
    winPercentage: calculateWinPercentage(p.wins, p.totalGames),
  })),
)

function statusVariant(status: SessionPlayer['currentStatus']) {
  switch (status) {
    case 'Winners':
      return 'winner'
    case 'Losers':
      return 'loser'
    case 'Playing':
      return 'playing'
    case 'Waiting':
      return 'waiting'
    default:
      return 'neutral'
  }
}

function openAddSessionPlayer() {
  playerModalState.value = { open: true, mode: 'add-session', initialName: '' }
}

function openEditSessionPlayer(player: SessionPlayer) {
  playerModalState.value = {
    open: true,
    mode: 'edit-session',
    targetId: player.id,
    initialName: player.name,
  }
}

function openAddSavedPlayer() {
  playerModalState.value = { open: true, mode: 'add-saved', initialName: '' }
}

function openEditSavedPlayer(player: SavedPlayer) {
  playerModalState.value = {
    open: true,
    mode: 'edit-saved',
    targetId: player.id,
    initialName: player.name,
  }
}

async function handlePlayerFormSubmit(payload: { name: string; alsoSaveToRoster: boolean }) {
  savingPlayer.value = true
  try {
    const mode = playerModalState.value.mode
    if (mode === 'add-session') {
      let savedPlayerId: string | null = null
      if (payload.alsoSaveToRoster && authStore.isRegistered) {
        const existing = playersStore.savedPlayers.find(
          (p) => p.name.toLowerCase() === payload.name.toLowerCase(),
        )
        if (existing) {
          savedPlayerId = existing.id
        } else {
          const created = await playersStore.addSavedPlayer(payload.name)
          savedPlayerId = created.id
        }
      }
      await matchmakingStore.addPlayer({
        name: payload.name,
        savedPlayerId,
        isGuestPlayer: !savedPlayerId,
      })
      toast.success('Player added to session', payload.name)
    } else if (mode === 'edit-session' && playerModalState.value.targetId) {
      await sessionsStore.renameSessionPlayer(playerModalState.value.targetId, payload.name)
      toast.success('Player updated', payload.name)
    } else if (mode === 'add-saved') {
      await playersStore.addSavedPlayer(payload.name)
      toast.success('Saved player created', payload.name)
    } else if (mode === 'edit-saved' && playerModalState.value.targetId) {
      await playersStore.renameSavedPlayer(playerModalState.value.targetId, payload.name)
      toast.success('Saved player updated', payload.name)
    }
    playerModalState.value.open = false
  } catch (err) {
    toast.error('Action failed', (err as Error).message)
  } finally {
    savingPlayer.value = false
  }
}

async function handleAddSavedPlayersToSession(chosen: SavedPlayer[]) {
  let added = 0
  for (const sp of chosen) {
    try {
      await matchmakingStore.addPlayer({
        name: sp.name,
        savedPlayerId: sp.id,
        isGuestPlayer: false,
      })
      added++
    } catch {
      // skip duplicates gracefully
    }
  }
  showAddSavedToSession.value = false
  if (added > 0) {
    toast.success(`Added ${added} player${added === 1 ? '' : 's'} to session`)
  }
}

async function handleMoveStack(playerId: string, stack: StackType) {
  try {
    await matchmakingStore.moveToStack(playerId, stack)
    toast.success('Player moved', `Moved to ${stack} stack.`)
  } catch (err) {
    toast.error('Cannot move player', (err as Error).message)
  }
}

async function handleToggleActive(player: SessionPlayer) {
  try {
    if (player.currentStatus === 'Inactive') {
      await matchmakingStore.activatePlayer(player.id)
      toast.success('Player reactivated', `${player.name} returned to Waiting Queue.`)
    } else {
      await matchmakingStore.deactivatePlayer(player.id)
      toast.info('Player set to Inactive', `${player.name} removed from active queue.`)
    }
  } catch (err) {
    toast.error('Update failed', (err as Error).message)
  }
}

async function handleConfirmDelete() {
  try {
    if (deleteConfirm.value.scope === 'session') {
      await matchmakingStore.removePlayer(deleteConfirm.value.id)
      toast.info('Player removed from session', deleteConfirm.value.name)
    } else {
      await playersStore.removeSavedPlayer(deleteConfirm.value.id)
      toast.info('Saved player deleted', deleteConfirm.value.name)
    }
  } catch (err) {
    toast.error('Cannot remove player', (err as Error).message)
  } finally {
    deleteConfirm.value.open = false
  }
}

async function handleSwitchPlayers(payload: { playerAId: string; playerBId: string }) {
  try {
    await matchmakingStore.switchPlayers(payload.playerAId, payload.playerBId)
    toast.success('Players switched!')
    showSwitchModal.value = false
  } catch (err) {
    toast.error('Switch failed', (err as Error).message)
  }
}
</script>

<template>
  <div class="space-y-6">
    <!-- Header -->
    <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
      <div>
        <h1 class="text-2xl sm:text-3xl font-extrabold text-[#14213D] tracking-tight">Players</h1>
        <p class="text-sm text-slate-500 mt-0.5">
          Manage session rosters, permanent player profiles, and win/loss leaderboards.
        </p>
      </div>

      <div class="flex flex-wrap items-center gap-2">
        <AppButton
          v-if="activeTab === 'session' && activeBundle && isOrganizer"
          variant="primary"
          @click="openAddSessionPlayer"
        >
          <UserPlus class="w-4 h-4" />
          <span>Add Player</span>
        </AppButton>
        <AppButton
          v-if="
            activeTab === 'session' &&
            activeBundle &&
            isOrganizer &&
            authStore.isRegistered &&
            playersStore.savedPlayers.length > 0
          "
          variant="outline"
          @click="showAddSavedToSession = true"
        >
          <BookmarkPlus class="w-4 h-4" />
          <span>From Saved Roster</span>
        </AppButton>
        <AppButton
          v-if="activeTab === 'saved' && authStore.isRegistered"
          variant="primary"
          @click="openAddSavedPlayer"
        >
          <Plus class="w-4 h-4" />
          <span>New Saved Player</span>
        </AppButton>
      </div>
    </div>

    <!-- Navigation Tabs -->
    <div class="inline-flex rounded-xl bg-white border border-slate-200 p-1 shadow-xs">
      <button
        type="button"
        class="px-4 py-2 rounded-lg text-sm font-semibold transition-colors"
        :class="
          activeTab === 'session'
            ? 'bg-[#14213D] text-white'
            : 'text-slate-600 hover:text-slate-900'
        "
        @click="activeTab = 'session'"
      >
        Session Players ({{ sessionPlayers.length }})
      </button>
      <button
        type="button"
        class="px-4 py-2 rounded-lg text-sm font-semibold transition-colors"
        :class="
          activeTab === 'saved' ? 'bg-[#14213D] text-white' : 'text-slate-600 hover:text-slate-900'
        "
        @click="activeTab = 'saved'"
      >
        Saved Roster ({{ playersStore.savedPlayers.length }})
      </button>
      <button
        type="button"
        class="px-4 py-2 rounded-lg text-sm font-semibold transition-colors"
        :class="
          activeTab === 'leaderboard'
            ? 'bg-[#14213D] text-white'
            : 'text-slate-600 hover:text-slate-900'
        "
        @click="activeTab = 'leaderboard'"
      >
        Leaderboard
      </button>
    </div>

    <!-- Search & Filter Bar -->
    <div v-if="activeTab !== 'leaderboard'" class="flex flex-col sm:flex-row gap-3">
      <div class="relative flex-1">
        <Search class="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
        <input
          v-model="searchQuery"
          type="text"
          placeholder="Search players by name..."
          class="w-full pl-10 pr-4 py-2.5 rounded-xl bg-white border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-[#14213D]/20 focus:border-[#14213D]"
        />
      </div>

      <select
        v-if="activeTab === 'session'"
        v-model="statusFilter"
        class="px-3.5 py-2.5 rounded-xl bg-white border border-slate-200 text-sm font-medium focus:outline-none focus:ring-2 focus:ring-[#14213D]/20"
      >
        <option value="all">All Statuses</option>
        <option value="Playing">Playing</option>
        <option value="Winners">Winners</option>
        <option value="Losers">Losers</option>
        <option value="Waiting">Waiting</option>
        <option value="Inactive">Inactive</option>
      </select>
    </div>

    <!-- TAB 1: Active Session Players -->
    <template v-if="activeTab === 'session'">
      <EmptyState
        v-if="!activeBundle"
        :icon="Users"
        title="No active session selected"
        description="Create a stacking session to start adding and managing players."
      >
        <template #actions>
          <AppButton variant="primary" @click="showCreateSession = true">
            <Plus class="w-4 h-4" />
            <span>Create Session</span>
          </AppButton>
        </template>
      </EmptyState>

      <EmptyState
        v-else-if="filteredSessionPlayers.length === 0"
        :icon="Users"
        :title="sessionPlayers.length === 0 ? 'No players in this session yet' : 'No matching players'"
        :description="
          sessionPlayers.length === 0
            ? 'Add registered or guest players so the matchmaking queue can form matches.'
            : 'Try clearing your search or status filter.'
        "
      >
        <template #actions>
          <AppButton v-if="isOrganizer" variant="primary" @click="openAddSessionPlayer">
            <UserPlus class="w-4 h-4" />
            <span>Add Player</span>
          </AppButton>
        </template>
      </EmptyState>

      <div v-else class="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
        <div
          v-for="player in filteredSessionPlayers"
          :key="player.id"
          class="bg-white rounded-2xl border border-slate-200/80 shadow-sm p-4 flex flex-col justify-between gap-3"
        >
          <div class="flex items-start justify-between gap-2">
            <div class="min-w-0">
              <div class="flex items-center gap-2">
                <h3 class="text-base font-bold text-[#14213D] truncate">{{ player.name }}</h3>
                <span
                  v-if="player.isGuestPlayer"
                  class="text-[10px] font-bold uppercase px-1.5 py-0.5 rounded bg-slate-100 text-slate-500"
                >
                  Guest
                </span>
              </div>
              <p class="text-xs text-slate-500 mt-0.5">
                Queue #{{ player.queuePosition }} ·
                <span class="capitalize">{{ player.currentStack }}</span> stack
              </p>
            </div>
            <AppBadge :variant="statusVariant(player.currentStatus)">
              {{ player.currentStatus }}
            </AppBadge>
          </div>

          <!-- Stats Strip -->
          <div class="grid grid-cols-4 gap-2 text-center bg-slate-50 rounded-xl p-2.5">
            <div>
              <p class="text-sm font-extrabold text-[#16A34A]">{{ player.wins }}</p>
              <p class="text-[10px] font-semibold text-slate-500 uppercase">Wins</p>
            </div>
            <div>
              <p class="text-sm font-extrabold text-[#DC2626]">{{ player.losses }}</p>
              <p class="text-[10px] font-semibold text-slate-500 uppercase">Losses</p>
            </div>
            <div>
              <p class="text-sm font-extrabold text-[#14213D]">{{ player.totalGames }}</p>
              <p class="text-[10px] font-semibold text-slate-500 uppercase">Games</p>
            </div>
            <div>
              <p class="text-sm font-extrabold text-[#14213D]">
                {{ formatWinPercentage(player.wins, player.totalGames) }}
              </p>
              <p class="text-[10px] font-semibold text-slate-500 uppercase">Win %</p>
            </div>
          </div>

          <!-- Manual Organizer Controls -->
          <div v-if="isOrganizer" class="space-y-2 pt-1 border-t border-slate-100">
            <div
              v-if="player.currentStatus !== 'Playing' && player.currentStatus !== 'Inactive'"
              class="flex items-center gap-1.5 text-xs"
            >
              <span class="text-slate-400 font-semibold">Move:</span>
              <button
                v-for="s in (['winners', 'waiting', 'losers'] as StackType[])"
                :key="s"
                type="button"
                :disabled="player.currentStack === s"
                class="px-2 py-1 rounded-lg font-semibold capitalize transition-colors disabled:opacity-40"
                :class="
                  player.currentStack === s
                    ? 'bg-[#14213D] text-white'
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                "
                @click="handleMoveStack(player.id, s)"
              >
                {{ s }}
              </button>
            </div>

            <div class="flex items-center justify-between gap-1">
              <button
                type="button"
                class="inline-flex items-center gap-1 text-xs font-semibold text-[#14213D] hover:underline"
                @click="profilePlayer = player"
              >
                <BarChart2 class="w-3.5 h-3.5" />
                <span>Stats</span>
              </button>

              <div class="flex items-center gap-1">
                <button
                  v-if="player.currentStatus !== 'Inactive'"
                  type="button"
                  title="Switch with another player"
                  class="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 hover:text-[#14213D]"
                  @click="
                    () => {
                      switchPreselectedId = player.id
                      showSwitchModal = true
                    }
                  "
                >
                  <ArrowLeftRight class="w-4 h-4" />
                </button>
                <button
                  type="button"
                  title="Edit player name"
                  class="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 hover:text-[#14213D]"
                  @click="openEditSessionPlayer(player)"
                >
                  <Edit3 class="w-4 h-4" />
                </button>
                <button
                  type="button"
                  :title="player.currentStatus === 'Inactive' ? 'Reactivate player' : 'Sit out (Inactive)'"
                  class="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 hover:text-amber-700"
                  @click="handleToggleActive(player)"
                >
                  <UserCheck v-if="player.currentStatus === 'Inactive'" class="w-4 h-4 text-[#16A34A]" />
                  <UserMinus v-else class="w-4 h-4" />
                </button>
                <button
                  type="button"
                  title="Remove from session"
                  class="p-1.5 rounded-lg text-slate-500 hover:bg-red-50 hover:text-[#DC2626]"
                  @click="
                    deleteConfirm = {
                      open: true,
                      scope: 'session',
                      id: player.id,
                      name: player.name,
                    }
                  "
                >
                  <Trash2 class="w-4 h-4" />
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </template>

    <!-- TAB 2: Saved Player Roster (Registered Accounts) -->
    <template v-else-if="activeTab === 'saved'">
      <EmptyState
        v-if="!authStore.isRegistered"
        :icon="BookmarkPlus"
        title="Saved Roster requires a Registered Account"
        description="Guest Mode keeps players only for your current temporary session. Create an account to save permanent player profiles and track lifetime stats."
      >
        <template #actions>
          <AppButton variant="primary" @click="router.push('/register')">
            Create Account
          </AppButton>
        </template>
      </EmptyState>

      <EmptyState
        v-else-if="filteredSavedPlayers.length === 0"
        :icon="Users"
        title="No saved players yet"
        description="Save your regular pickleball players here so you can add them to future sessions with one tap."
      >
        <template #actions>
          <AppButton variant="primary" @click="openAddSavedPlayer">
            <Plus class="w-4 h-4" />
            <span>Add Saved Player</span>
          </AppButton>
        </template>
      </EmptyState>

      <div v-else class="bg-white rounded-2xl border border-slate-200/80 shadow-sm overflow-hidden">
        <div class="overflow-x-auto">
          <table class="w-full text-left border-collapse">
            <thead>
              <tr class="bg-slate-50 border-b border-slate-100 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                <th class="px-4 py-3">Player</th>
                <th class="px-3 py-3 text-center">Lifetime W</th>
                <th class="px-3 py-3 text-center">Lifetime L</th>
                <th class="px-3 py-3 text-center">Games</th>
                <th class="px-3 py-3 text-center">Win %</th>
                <th class="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody class="divide-y divide-slate-100 text-sm">
              <tr v-for="sp in filteredSavedPlayers" :key="sp.id" class="hover:bg-slate-50">
                <td class="px-4 py-3 font-semibold text-slate-900">{{ sp.name }}</td>
                <td class="px-3 py-3 text-center font-bold text-[#16A34A]">{{ sp.wins }}</td>
                <td class="px-3 py-3 text-center font-bold text-[#DC2626]">{{ sp.losses }}</td>
                <td class="px-3 py-3 text-center font-semibold text-slate-700">
                  {{ sp.totalGames }}
                </td>
                <td class="px-3 py-3 text-center font-semibold text-slate-700">
                  {{ formatWinPercentage(sp.wins, sp.totalGames) }}
                </td>
                <td class="px-4 py-3 text-right">
                  <div class="inline-flex items-center gap-1">
                    <button
                      type="button"
                      class="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 hover:text-[#14213D]"
                      title="Edit name"
                      @click="openEditSavedPlayer(sp)"
                    >
                      <Edit3 class="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      class="p-1.5 rounded-lg text-slate-500 hover:bg-red-50 hover:text-[#DC2626]"
                      title="Delete saved player"
                      @click="
                        deleteConfirm = {
                          open: true,
                          scope: 'saved',
                          id: sp.id,
                          name: sp.name,
                        }
                      "
                    >
                      <Trash2 class="w-4 h-4" />
                    </button>
                  </div>
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>
    </template>

    <!-- TAB 3: Leaderboards -->
    <template v-else>
      <div class="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <LeaderboardCard
          title="Current Session Leaderboard"
          :entries="sessionLeaderboard"
          @select="
            (entry) => {
              const found = sessionPlayers.find((p) => p.id === entry.id)
              if (found) profilePlayer = found
            }
          "
        />
        <LeaderboardCard
          v-if="authStore.isRegistered"
          title="Lifetime Roster Leaderboard"
          :entries="lifetimeLeaderboard"
          @select="
            (entry) => {
              profilePlayer = entry
            }
          "
        />
      </div>
    </template>

    <!-- Modals -->
    <PlayerFormModal
      :open="playerModalState.open"
      :mode="playerModalState.mode"
      :initial-name="playerModalState.initialName"
      :loading="savingPlayer"
      @close="playerModalState.open = false"
      @submit="handlePlayerFormSubmit"
    />

    <AddSavedPlayersModal
      :open="showAddSavedToSession"
      :saved-players="playersStore.sortedSavedPlayers"
      :existing-session-player-names="sessionPlayers.map((p) => p.name)"
      @close="showAddSavedToSession = false"
      @confirm="handleAddSavedPlayersToSession"
    />

    <SwitchPlayersModal
      :open="showSwitchModal"
      :players="sessionPlayers"
      :preselected-player-id="switchPreselectedId"
      @close="showSwitchModal = false"
      @confirm="handleSwitchPlayers"
    />

    <PlayerProfileModal
      :open="Boolean(profilePlayer)"
      :player="profilePlayer"
      :match-results="activeBundle?.matchResults ?? []"
      :matches="activeBundle?.matches ?? []"
      :players-by-id="matchmakingStore.playersById"
      @close="profilePlayer = null"
    />

    <CreateSessionModal
      :open="showCreateSession"
      @close="showCreateSession = false"
    />

    <ConfirmDialog
      :open="deleteConfirm.open"
      title="Remove Player"
      :message="`Are you sure you want to remove ${deleteConfirm.name}? This action cannot be undone.`"
      confirm-label="Remove"
      danger
      @cancel="deleteConfirm.open = false"
      @confirm="handleConfirmDelete"
    />
  </div>
</template>
