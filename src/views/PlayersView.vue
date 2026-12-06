<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import { useRouter } from 'vue-router'
import {
  ArrowLeftRight,
  ArrowRight,
  BarChart2,
  BookmarkPlus,
  Edit3,
  MoreHorizontal,
  Plus,
  Search,
  Sparkles,
  Trash2,
  Trophy,
  UserCheck,
  UserMinus,
  UserPlus,
  Users,
} from 'lucide-vue-next'
import AppButton from '@/components/common/AppButton.vue'
import ConfirmDialog from '@/components/common/ConfirmDialog.vue'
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
const openMenuPlayerId = ref<string | null>(null)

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

function closeMenus() {
  openMenuPlayerId.value = null
}

onMounted(() => {
  document.addEventListener('click', closeMenus)
})

onBeforeUnmount(() => {
  document.removeEventListener('click', closeMenus)
})

const activeBundle = computed(() => sessionsStore.activeBundle)
const sessionPlayers = computed(() => activeBundle.value?.players ?? [])

const statusFilterOptions: Array<{
  key: 'all' | SessionPlayer['currentStatus']
  label: string
  dot?: string
}> = [
  { key: 'all', label: 'All' },
  { key: 'Playing', label: 'On Court', dot: 'bg-sky-500' },
  { key: 'Winners', label: 'Winners', dot: 'bg-emerald-500' },
  { key: 'Waiting', label: 'Waiting', dot: 'bg-amber-500' },
  { key: 'Losers', label: 'Losers', dot: 'bg-rose-500' },
  { key: 'Inactive', label: 'Sitting Out', dot: 'bg-slate-400' },
]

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

const savedAvatarColors = [
  'bg-emerald-600 text-white',
  'bg-sky-600 text-white',
  'bg-amber-500 text-white',
  'bg-indigo-600 text-white',
  'bg-rose-500 text-white',
  'bg-teal-600 text-white',
]

function avatarColorForName(name: string) {
  let hash = 0
  for (let i = 0; i < name.length; i++) {
    hash = (hash * 31 + name.charCodeAt(i)) % savedAvatarColors.length
  }
  return savedAvatarColors[Math.abs(hash) % savedAvatarColors.length]
}

function playerInitials(name: string) {
  const trimmed = name.trim()
  if (!trimmed) return '?'
  const parts = trimmed.split(/\s+/)
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase()
  return `${parts[0][0] ?? ''}${parts[parts.length - 1][0] ?? ''}`.toUpperCase()
}

function statusTheme(status: SessionPlayer['currentStatus']) {
  switch (status) {
    case 'Playing':
      return {
        avatar: 'bg-sky-600 text-white',
        strip: 'bg-sky-500',
        pill: 'bg-sky-50 text-sky-700 border-sky-200/80',
        dot: 'bg-sky-500',
        label: 'On Court',
      }
    case 'Winners':
      return {
        avatar: 'bg-[#16A34A] text-white',
        strip: 'bg-[#16A34A]',
        pill: 'bg-emerald-50 text-emerald-700 border-emerald-200/80',
        dot: 'bg-emerald-500',
        label: 'Winners',
      }
    case 'Losers':
      return {
        avatar: 'bg-[#E11D48] text-white',
        strip: 'bg-[#E11D48]',
        pill: 'bg-rose-50 text-rose-700 border-rose-200/80',
        dot: 'bg-rose-500',
        label: 'Losers',
      }
    case 'Waiting':
      return {
        avatar: 'bg-[#F59E0B] text-white',
        strip: 'bg-[#F59E0B]',
        pill: 'bg-amber-50 text-amber-800 border-amber-200/80',
        dot: 'bg-amber-500',
        label: 'Waiting',
      }
    default:
      return {
        avatar: 'bg-slate-400 text-white',
        strip: 'bg-slate-300',
        pill: 'bg-slate-100 text-slate-600 border-slate-200',
        dot: 'bg-slate-400',
        label: 'Sitting Out',
      }
  }
}

function otherStacksFor(currentStack: StackType): Array<{ key: StackType; label: string }> {
  const all: Array<{ key: StackType; label: string }> = [
    { key: 'winners', label: 'Winners' },
    { key: 'waiting', label: 'Waiting' },
    { key: 'losers', label: 'Losers' },
  ]
  return all.filter((s) => s.key !== currentStack)
}

function togglePlayerMenu(playerId: string) {
  openMenuPlayerId.value = openMenuPlayerId.value === playerId ? null : playerId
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
    toast.success('Player moved', `Moved to ${stack} rack.`)
  } catch (err) {
    toast.error('Cannot move player', (err as Error).message)
  }
}

async function handleToggleActive(player: SessionPlayer) {
  try {
    if (player.currentStatus === 'Inactive') {
      await matchmakingStore.activatePlayer(player.id)
      toast.success('Player rejoined', `${player.name} returned to Waiting rack.`)
    } else {
      await matchmakingStore.deactivatePlayer(player.id)
      toast.info('Sitting out', `${player.name} paused from active rotation.`)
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
  <div class="space-y-4 sm:space-y-5">
    <!-- Fun Mobile-First Header -->
    <div class="flex items-center justify-between gap-3">
      <div class="flex items-center gap-2.5 min-w-0">
        <div
          class="w-9 h-9 rounded-xl bg-[#0F1D33] flex items-center justify-center shrink-0 shadow-sm"
        >
          <Users class="w-4 h-4 text-[#BEF264]" />
        </div>
        <h1 class="text-xl sm:text-2xl font-black text-[#0F1D33] tracking-tight truncate">
          Players
        </h1>
      </div>

      <div class="flex items-center gap-2 shrink-0">
        <button
          v-if="
            activeTab === 'session' &&
            activeBundle &&
            isOrganizer &&
            authStore.isRegistered &&
            playersStore.savedPlayers.length > 0
          "
          type="button"
          class="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white border border-slate-200 text-xs font-bold text-[#14213D] hover:bg-slate-50 transition-colors"
          @click="showAddSavedToSession = true"
        >
          <BookmarkPlus class="w-3.5 h-3.5 text-sky-600" />
          <span class="hidden sm:inline">From Roster</span>
          <span class="sm:hidden">Roster</span>
        </button>

        <AppButton
          v-if="activeTab === 'session' && activeBundle && isOrganizer"
          variant="winner"
          size="sm"
          @click="openAddSessionPlayer"
        >
          <UserPlus class="w-4 h-4" />
          <span>Add Player</span>
        </AppButton>

        <AppButton
          v-if="activeTab === 'saved' && authStore.isRegistered"
          variant="winner"
          size="sm"
          @click="openAddSavedPlayer"
        >
          <Plus class="w-4 h-4" />
          <span>Add Regular</span>
        </AppButton>
      </div>
    </div>

    <!-- Mobile-First Segmented Tabs -->
    <div class="grid grid-cols-3 sm:inline-flex p-1 rounded-2xl bg-slate-200/70 gap-1">
      <button
        type="button"
        class="px-3 sm:px-4 py-2 rounded-xl text-xs sm:text-sm font-extrabold flex items-center justify-center gap-1.5 transition-all"
        :class="
          activeTab === 'session'
            ? 'bg-white text-[#0F1D33] shadow-sm'
            : 'text-slate-600 hover:text-slate-900'
        "
        @click="activeTab = 'session'"
      >
        <Users class="w-3.5 h-3.5 shrink-0" />
        <span>Session</span>
        <span
          class="px-1.5 py-0.5 rounded-full text-[10px] font-black leading-none"
          :class="
            activeTab === 'session'
              ? 'bg-emerald-100 text-emerald-700'
              : 'bg-slate-300/60 text-slate-600'
          "
        >
          {{ sessionPlayers.length }}
        </span>
      </button>

      <button
        type="button"
        class="px-3 sm:px-4 py-2 rounded-xl text-xs sm:text-sm font-extrabold flex items-center justify-center gap-1.5 transition-all"
        :class="
          activeTab === 'saved'
            ? 'bg-white text-[#0F1D33] shadow-sm'
            : 'text-slate-600 hover:text-slate-900'
        "
        @click="activeTab = 'saved'"
      >
        <BookmarkPlus class="w-3.5 h-3.5 shrink-0" />
        <span>Roster</span>
        <span
          class="px-1.5 py-0.5 rounded-full text-[10px] font-black leading-none"
          :class="
            activeTab === 'saved'
              ? 'bg-sky-100 text-sky-700'
              : 'bg-slate-300/60 text-slate-600'
          "
        >
          {{ playersStore.savedPlayers.length }}
        </span>
      </button>

      <button
        type="button"
        class="px-3 sm:px-4 py-2 rounded-xl text-xs sm:text-sm font-extrabold flex items-center justify-center gap-1.5 transition-all"
        :class="
          activeTab === 'leaderboard'
            ? 'bg-white text-[#0F1D33] shadow-sm'
            : 'text-slate-600 hover:text-slate-900'
        "
        @click="activeTab = 'leaderboard'"
      >
        <Trophy class="w-3.5 h-3.5 shrink-0 text-amber-500" />
        <span>Ranks</span>
      </button>
    </div>

    <!-- Search + Playful Filter Pills -->
    <div v-if="activeTab !== 'leaderboard'" class="space-y-2.5">
      <div class="relative">
        <Search class="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
        <input
          v-model="searchQuery"
          type="text"
          placeholder="Find a player..."
          class="w-full pl-10 pr-4 py-2.5 rounded-2xl bg-white border border-slate-200/90 text-sm font-medium focus:outline-none focus:ring-2 focus:ring-[#16A34A]/20 focus:border-[#16A34A] shadow-xs"
        />
      </div>

      <!-- Scrollable Status Chips (Session Tab) -->
      <div
        v-if="activeTab === 'session' && activeBundle && sessionPlayers.length > 0"
        class="flex items-center gap-1.5 overflow-x-auto pb-0.5"
      >
        <button
          v-for="opt in statusFilterOptions"
          :key="opt.key"
          type="button"
          class="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-bold whitespace-nowrap border transition-all shrink-0"
          :class="
            statusFilter === opt.key
              ? 'bg-[#0F1D33] text-white border-[#0F1D33] shadow-xs'
              : 'bg-white text-slate-600 border-slate-200 hover:border-slate-300'
          "
          @click="statusFilter = opt.key"
        >
          <span v-if="opt.dot" class="w-2 h-2 rounded-full" :class="opt.dot" />
          <span>{{ opt.label }}</span>
        </button>
      </div>
    </div>

    <!-- TAB 1: Active Session Players -->
    <template v-if="activeTab === 'session'">
      <!-- No Session Empty Card -->
      <div
        v-if="!activeBundle"
        class="court-apron rounded-3xl p-4 sm:p-6 shadow-md border border-emerald-900/20"
      >
        <div class="rounded-2xl bg-white/95 p-6 text-center shadow-lg">
          <div
            class="w-12 h-12 rounded-2xl bg-[#0F1D33] text-[#BEF264] flex items-center justify-center mx-auto mb-3"
          >
            <Users class="w-6 h-6" />
          </div>
          <h2 class="text-lg font-black text-[#0F1D33]">No active session yet</h2>
          <p class="text-sm text-slate-500 mt-1 max-w-xs mx-auto">
            Create an open-play session first to start adding players.
          </p>
          <div class="mt-4 max-w-xs mx-auto">
            <AppButton variant="winner" size="md" full-width @click="showCreateSession = true">
              <Plus class="w-4 h-4" />
              <span>Create Session</span>
            </AppButton>
          </div>
        </div>
      </div>

      <!-- No Players / No Matches Empty Card -->
      <div
        v-else-if="filteredSessionPlayers.length === 0"
        class="rounded-3xl bg-white border-2 border-dashed border-slate-200 p-8 text-center"
      >
        <div
          class="w-12 h-12 rounded-2xl bg-emerald-50 text-[#16A34A] flex items-center justify-center mx-auto mb-3"
        >
          <Sparkles class="w-6 h-6" />
        </div>
        <h3 class="text-base font-extrabold text-[#14213D]">
          {{ sessionPlayers.length === 0 ? 'Add players to kick off!' : 'No matching players' }}
        </h3>
        <p class="text-xs sm:text-sm text-slate-500 mt-1 max-w-xs mx-auto">
          {{
            sessionPlayers.length === 0
              ? 'Drop in at least 4 players so you can fill your first pickleball court.'
              : 'Try another search or tap All above.'
          }}
        </p>
        <div v-if="sessionPlayers.length === 0 && isOrganizer" class="mt-4 flex justify-center">
          <AppButton variant="winner" size="md" @click="openAddSessionPlayer">
            <UserPlus class="w-4 h-4" />
            <span>Add First Player</span>
          </AppButton>
        </div>
      </div>

      <!-- Fun Playful Session Player Cards -->
      <div v-else class="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3">
        <div
          v-for="player in filteredSessionPlayers"
          :key="player.id"
          class="relative bg-white rounded-2xl border border-slate-200/80 shadow-sm hover:shadow-md transition-all flex items-center justify-between gap-3 p-3.5 pl-4"
        >
          <!-- Colorful Left Status Accent Bar -->
          <span
            class="absolute left-0 top-3 bottom-3 w-1 rounded-r-full"
            :class="statusTheme(player.currentStatus).strip"
          />

          <!-- Tappable Left Area -> Opens Stats Profile -->
          <button
            type="button"
            class="flex items-center gap-3 min-w-0 flex-1 text-left"
            @click="profilePlayer = player"
          >
            <div
              class="w-11 h-11 rounded-2xl font-black text-sm flex items-center justify-center shrink-0 shadow-xs"
              :class="statusTheme(player.currentStatus).avatar"
            >
              {{ playerInitials(player.name) }}
            </div>

            <div class="min-w-0">
              <div class="flex items-center gap-1.5">
                <p class="text-sm sm:text-base font-extrabold text-[#0F1D33] truncate leading-tight">
                  {{ player.name }}
                </p>
                <span
                  v-if="player.isGuestPlayer"
                  class="px-1.5 py-0.5 rounded-md bg-slate-100 text-[10px] font-bold text-slate-500 shrink-0"
                >
                  Guest
                </span>
              </div>

              <div class="flex flex-wrap items-center gap-1.5 mt-1">
                <span
                  class="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-bold border leading-none"
                  :class="statusTheme(player.currentStatus).pill"
                >
                  <span
                    class="w-1.5 h-1.5 rounded-full"
                    :class="statusTheme(player.currentStatus).dot"
                  />
                  {{ statusTheme(player.currentStatus).label }}
                </span>

                <span
                  v-if="player.totalGames > 0"
                  class="text-[11px] font-bold text-slate-500"
                >
                  <span class="text-[#16A34A]">{{ player.wins }}W</span>–<span
                    class="text-[#E11D48]"
                  >{{ player.losses }}L</span>
                  <span class="text-slate-400 font-semibold ml-1">
                    ({{ formatWinPercentage(player.wins, player.totalGames) }})
                  </span>
                </span>
                <span v-else class="text-[11px] font-semibold text-slate-400">
                  Ready
                </span>
              </div>
            </div>
          </button>

          <!-- Clean Single Action Menu Button -->
          <div v-if="isOrganizer" class="relative shrink-0">
            <button
              type="button"
              title="Player options"
              class="p-2 rounded-xl text-slate-400 hover:text-[#0F1D33] hover:bg-slate-100 transition-colors"
              :class="openMenuPlayerId === player.id ? 'bg-slate-100 text-[#0F1D33]' : ''"
              @click.stop="togglePlayerMenu(player.id)"
            >
              <MoreHorizontal class="w-4 h-4" />
            </button>

            <!-- Tidy Popover Menu -->
            <div
              v-if="openMenuPlayerId === player.id"
              class="absolute right-0 mt-1.5 w-48 rounded-2xl bg-white border border-slate-200 shadow-xl py-1.5 z-30"
              @click.stop
            >
              <button
                type="button"
                class="w-full px-3.5 py-2 text-left text-xs font-semibold text-slate-700 hover:bg-slate-50 flex items-center gap-2.5"
                @click="
                  () => {
                    closeMenus()
                    profilePlayer = player
                  }
                "
              >
                <BarChart2 class="w-3.5 h-3.5 text-sky-600" />
                <span>View Stats</span>
              </button>

              <template
                v-if="player.currentStatus !== 'Playing' && player.currentStatus !== 'Inactive'"
              >
                <div class="my-1 border-t border-slate-100" />
                <button
                  v-for="dest in otherStacksFor(player.currentStack)"
                  :key="dest.key"
                  type="button"
                  class="w-full px-3.5 py-2 text-left text-xs font-semibold text-slate-700 hover:bg-slate-50 flex items-center gap-2.5"
                  @click="
                    () => {
                      closeMenus()
                      handleMoveStack(player.id, dest.key)
                    }
                  "
                >
                  <ArrowRight class="w-3.5 h-3.5 text-slate-400" />
                  <span>Move to {{ dest.label }}</span>
                </button>
              </template>

              <div class="my-1 border-t border-slate-100" />

              <button
                v-if="player.currentStatus !== 'Inactive'"
                type="button"
                class="w-full px-3.5 py-2 text-left text-xs font-semibold text-slate-700 hover:bg-slate-50 flex items-center gap-2.5"
                @click="
                  () => {
                    closeMenus()
                    switchPreselectedId = player.id
                    showSwitchModal = true
                  }
                "
              >
                <ArrowLeftRight class="w-3.5 h-3.5 text-slate-400" />
                <span>Swap Player</span>
              </button>

              <button
                type="button"
                class="w-full px-3.5 py-2 text-left text-xs font-semibold text-slate-700 hover:bg-slate-50 flex items-center gap-2.5"
                @click="
                  () => {
                    closeMenus()
                    openEditSessionPlayer(player)
                  }
                "
              >
                <Edit3 class="w-3.5 h-3.5 text-slate-400" />
                <span>Rename</span>
              </button>

              <button
                type="button"
                class="w-full px-3.5 py-2 text-left text-xs font-semibold text-slate-700 hover:bg-slate-50 flex items-center gap-2.5"
                @click="
                  () => {
                    closeMenus()
                    handleToggleActive(player)
                  }
                "
              >
                <UserCheck
                  v-if="player.currentStatus === 'Inactive'"
                  class="w-3.5 h-3.5 text-[#16A34A]"
                />
                <UserMinus v-else class="w-3.5 h-3.5 text-amber-600" />
                <span>{{ player.currentStatus === 'Inactive' ? 'Rejoin Queue' : 'Sit Out' }}</span>
              </button>

              <div class="my-1 border-t border-slate-100" />

              <button
                type="button"
                class="w-full px-3.5 py-2 text-left text-xs font-semibold text-rose-600 hover:bg-rose-50 flex items-center gap-2.5"
                @click="
                  () => {
                    closeMenus()
                    deleteConfirm = {
                      open: true,
                      scope: 'session',
                      id: player.id,
                      name: player.name,
                    }
                  }
                "
              >
                <Trash2 class="w-3.5 h-3.5" />
                <span>Remove</span>
              </button>
            </div>
          </div>
        </div>
      </div>
    </template>

    <!-- TAB 2: Saved Player Roster (Registered Accounts) -->
    <template v-else-if="activeTab === 'saved'">
      <div
        v-if="!authStore.isRegistered"
        class="rounded-3xl bg-white border border-slate-200/90 p-6 sm:p-8 text-center shadow-sm"
      >
        <div
          class="w-12 h-12 rounded-2xl bg-amber-100 text-amber-600 flex items-center justify-center mx-auto mb-3"
        >
          <BookmarkPlus class="w-6 h-6" />
        </div>
        <h3 class="text-lg font-black text-[#0F1D33]">Save your regular crew</h3>
        <p class="text-sm text-slate-500 mt-1 max-w-sm mx-auto">
          Create a free account to save regulars once, add them to future sessions in one tap, and
          track lifetime wins.
        </p>
        <div class="mt-5 flex justify-center">
          <AppButton variant="winner" size="md" @click="router.push('/register')">
            <Plus class="w-4 h-4" />
            <span>Create Free Account</span>
          </AppButton>
        </div>
      </div>

      <div
        v-else-if="filteredSavedPlayers.length === 0"
        class="rounded-3xl bg-white border-2 border-dashed border-slate-200 p-8 text-center"
      >
        <div
          class="w-12 h-12 rounded-2xl bg-sky-50 text-sky-600 flex items-center justify-center mx-auto mb-3"
        >
          <BookmarkPlus class="w-6 h-6" />
        </div>
        <h3 class="text-base font-extrabold text-[#14213D]">
          {{ playersStore.savedPlayers.length === 0 ? 'No saved regulars yet' : 'No matching players' }}
        </h3>
        <p class="text-xs sm:text-sm text-slate-500 mt-1 max-w-xs mx-auto">
          Save your regular pickleball players so you can invite them in one tap next time.
        </p>
        <div v-if="playersStore.savedPlayers.length === 0" class="mt-4 flex justify-center">
          <AppButton variant="winner" size="md" @click="openAddSavedPlayer">
            <Plus class="w-4 h-4" />
            <span>Add First Regular</span>
          </AppButton>
        </div>
      </div>

      <!-- Fun Mobile-First Saved Roster Cards -->
      <div v-else class="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3">
        <div
          v-for="sp in filteredSavedPlayers"
          :key="sp.id"
          class="bg-white rounded-2xl border border-slate-200/80 shadow-sm hover:shadow-md transition-all p-3.5 flex items-center justify-between gap-3"
        >
          <button
            type="button"
            class="flex items-center gap-3 min-w-0 flex-1 text-left"
            @click="profilePlayer = sp"
          >
            <div
              class="w-11 h-11 rounded-2xl font-black text-sm flex items-center justify-center shrink-0 shadow-xs"
              :class="avatarColorForName(sp.name)"
            >
              {{ playerInitials(sp.name) }}
            </div>
            <div class="min-w-0">
              <p class="text-sm sm:text-base font-extrabold text-[#0F1D33] truncate leading-tight">
                {{ sp.name }}
              </p>
              <p class="text-xs font-bold text-slate-500 mt-1">
                <template v-if="sp.totalGames > 0">
                  <span class="text-[#16A34A]">{{ sp.wins }}W</span>–<span
                    class="text-[#E11D48]"
                  >{{ sp.losses }}L</span>
                  <span class="text-slate-400 font-semibold ml-1">
                    · {{ formatWinPercentage(sp.wins, sp.totalGames) }}
                  </span>
                </template>
                <template v-else>
                  <span class="text-slate-400 font-semibold">No games yet</span>
                </template>
              </p>
            </div>
          </button>

          <div class="flex items-center gap-1 shrink-0">
            <button
              type="button"
              class="p-2 rounded-xl text-slate-400 hover:bg-slate-100 hover:text-[#0F1D33] transition-colors"
              title="Rename player"
              @click="openEditSavedPlayer(sp)"
            >
              <Edit3 class="w-4 h-4" />
            </button>
            <button
              type="button"
              class="p-2 rounded-xl text-slate-400 hover:bg-rose-50 hover:text-rose-600 transition-colors"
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
        </div>
      </div>
    </template>

    <!-- TAB 3: Leaderboards -->
    <template v-else>
      <div class="grid grid-cols-1 lg:grid-cols-2 gap-4 sm:gap-5">
        <LeaderboardCard
          title="Session Top Players"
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
          title="All-Time Top Players"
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
