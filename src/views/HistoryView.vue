<script setup lang="ts">
import { computed, ref } from 'vue'
import { useRouter } from 'vue-router'
import {
  Calendar,
  CheckCircle2,
  Edit3,
  History as HistoryIcon,
  Plus,
  Trash2,
  Trophy,
} from 'lucide-vue-next'
import AppButton from '@/components/common/AppButton.vue'
import AppBadge from '@/components/common/AppBadge.vue'
import ConfirmDialog from '@/components/common/ConfirmDialog.vue'
import EmptyState from '@/components/common/EmptyState.vue'
import EditResultModal from '@/components/matchmaking/EditResultModal.vue'
import CreateSessionModal from '@/components/sessions/CreateSessionModal.vue'
import { useAuthStore } from '@/stores/auth'
import { useMatchmakingStore } from '@/stores/matchmaking'
import { useSessionsStore } from '@/stores/sessions'
import { useToast } from '@/composables/useToast'
import type { MatchOutcomeInput, MatchRecord, SessionBundle, SessionPlayer } from '@/types'
import { formatRelativeDate, formatWinPercentage } from '@/utils/stats'

const router = useRouter()
const authStore = useAuthStore()
const sessionsStore = useSessionsStore()
const matchmakingStore = useMatchmakingStore()
const toast = useToast()

const selectedSessionId = ref<string | null>(null)
const showCreateSession = ref(false)
const deleteSessionTarget = ref<SessionBundle | null>(null)
const editMatchTarget = ref<MatchRecord | null>(null)
const savingEdit = ref(false)

const inspectedBundle = computed<SessionBundle | null>(() => {
  if (selectedSessionId.value) {
    const found = sessionsStore.sessions.find((b) => b.session.id === selectedSessionId.value)
    if (found) return found
  }
  return sessionsStore.activeBundle ?? sessionsStore.sessions[0] ?? null
})

const playersMap = computed<Record<string, SessionPlayer>>(() => {
  const map: Record<string, SessionPlayer> = {}
  for (const p of inspectedBundle.value?.players ?? []) {
    map[p.id] = p
  }
  return map
})

const completedMatches = computed(() =>
  (inspectedBundle.value?.matches ?? [])
    .filter((m) => m.status === 'completed')
    .sort((a, b) => (b.completedAt ?? b.createdAt).localeCompare(a.completedAt ?? a.createdAt)),
)

const topStandings = computed(() =>
  [...(inspectedBundle.value?.players ?? [])].sort((a, b) => {
    if (b.wins !== a.wins) return b.wins - a.wins
    return b.totalGames - a.totalGames
  }),
)

function teamLabel(ids: [string, string]): string {
  return ids.map((id) => playersMap.value[id]?.name || 'Player').join(' & ')
}

function isOrganizerOf(bundle: SessionBundle): boolean {
  return Boolean(authStore.user && bundle.session.organizerId === authStore.user.uid)
}

function handleOpenInBoard(bundle: SessionBundle) {
  sessionsStore.selectSession(bundle.session.id)
  router.push('/matchmaking')
}

async function handleSaveEditedResult(payload: { matchId: string; outcome: MatchOutcomeInput }) {
  if (!inspectedBundle.value) return
  savingEdit.value = true
  try {
    // Ensure the inspected session is active in store before invoking edit
    sessionsStore.selectSession(inspectedBundle.value.session.id)
    await matchmakingStore.updateCompletedMatchResult(payload.matchId, payload.outcome)
    toast.success('Match result updated')
    editMatchTarget.value = null
  } catch (err) {
    toast.error('Edit failed', (err as Error).message)
  } finally {
    savingEdit.value = false
  }
}

async function handleDeleteSession() {
  if (!deleteSessionTarget.value) return
  try {
    const name = deleteSessionTarget.value.session.sessionName
    await sessionsStore.deleteSession(deleteSessionTarget.value.session.id)
    if (selectedSessionId.value === deleteSessionTarget.value.session.id) {
      selectedSessionId.value = null
    }
    toast.info('Session deleted', name)
  } catch (err) {
    toast.error('Delete failed', (err as Error).message)
  } finally {
    deleteSessionTarget.value = null
  }
}
</script>

<template>
  <div class="space-y-6">
    <!-- Header -->
    <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
      <div>
        <h1 class="text-2xl sm:text-3xl font-extrabold text-[#14213D] tracking-tight">History</h1>
        <p class="text-sm text-slate-500 mt-0.5">
          Review previous stacking sessions, completed matches, and final standings.
        </p>
      </div>
      <AppButton variant="primary" @click="showCreateSession = true">
        <Plus class="w-4 h-4" />
        <span>New Session</span>
      </AppButton>
    </div>

    <EmptyState
      v-if="sessionsStore.sessions.length === 0"
      :icon="HistoryIcon"
      title="No session history yet"
      description="Once you create a stacking session and record games, your full match log and past sessions will appear here."
    >
      <template #actions>
        <AppButton variant="primary" @click="showCreateSession = true">
          <Plus class="w-4 h-4" />
          <span>Create First Session</span>
        </AppButton>
      </template>
    </EmptyState>

    <div v-else class="grid grid-cols-1 lg:grid-cols-3 gap-6 items-start">
      <!-- Sessions List -->
      <div class="space-y-3">
        <h2 class="text-xs font-extrabold uppercase tracking-wider text-slate-500">
          Sessions ({{ sessionsStore.sessions.length }})
        </h2>

        <div class="space-y-2.5">
          <div
            v-for="b in sessionsStore.sessions"
            :key="b.session.id"
            class="rounded-2xl border bg-white p-4 cursor-pointer transition-all"
            :class="
              inspectedBundle?.session.id === b.session.id
                ? 'border-[#14213D] ring-2 ring-[#14213D]/15 shadow-sm'
                : 'border-slate-200 hover:border-slate-300'
            "
            @click="selectedSessionId = b.session.id"
          >
            <div class="flex items-start justify-between gap-2">
              <div class="min-w-0">
                <p class="text-sm font-bold text-[#14213D] truncate">
                  {{ b.session.sessionName }}
                </p>
                <p class="text-xs text-slate-500 flex items-center gap-1 mt-1">
                  <Calendar class="w-3.5 h-3.5" />
                  <span>{{ formatRelativeDate(b.session.createdAt) }}</span>
                </p>
              </div>
              <AppBadge
                :variant="
                  b.session.status === 'active'
                    ? 'winner'
                    : b.session.status === 'paused'
                      ? 'waiting'
                      : 'neutral'
                "
                class="uppercase"
              >
                {{ b.session.status }}
              </AppBadge>
            </div>

            <div class="mt-3 pt-2.5 border-t border-slate-100 flex items-center justify-between text-xs text-slate-500">
              <span>
                {{ b.players.length }} players ·
                {{ b.matches.filter((m) => m.status === 'completed').length }} games
              </span>

              <div class="flex items-center gap-2">
                <button
                  type="button"
                  class="font-semibold text-[#14213D] hover:underline"
                  @click.stop="handleOpenInBoard(b)"
                >
                  Open
                </button>
                <button
                  v-if="isOrganizerOf(b)"
                  type="button"
                  title="Delete session"
                  class="text-slate-400 hover:text-[#DC2626]"
                  @click.stop="deleteSessionTarget = b"
                >
                  <Trash2 class="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>

      <!-- Selected Session Details -->
      <div v-if="inspectedBundle" class="lg:col-span-2 space-y-5">
        <!-- Session Standings Summary -->
        <div class="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
          <div class="px-5 py-4 border-b border-slate-100 flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 class="text-base font-extrabold text-[#14213D]">
                {{ inspectedBundle.session.sessionName }}
              </h3>
              <p class="text-xs text-slate-500 mt-0.5">
                {{ inspectedBundle.session.numberOfCourts }} court(s) ·
                {{ completedMatches.length }} completed matches
                <template v-if="inspectedBundle.session.endedAt">
                  · Ended {{ formatRelativeDate(inspectedBundle.session.endedAt) }}
                </template>
              </p>
            </div>
            <AppButton variant="outline" size="sm" @click="handleOpenInBoard(inspectedBundle)">
              Open Matchmaking Board
            </AppButton>
          </div>

          <div class="p-4">
            <h4 class="text-xs font-bold uppercase tracking-wider text-slate-500 mb-2.5 flex items-center gap-1.5">
              <Trophy class="w-3.5 h-3.5 text-amber-500" />
              <span>Session Standings</span>
            </h4>
            <div v-if="topStandings.length === 0" class="text-sm text-slate-500 py-2">
              No players recorded in this session.
            </div>
            <div v-else class="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <div
                v-for="(p, idx) in topStandings"
                :key="p.id"
                class="flex items-center justify-between px-3 py-2 rounded-xl bg-slate-50 border border-slate-100 text-sm"
              >
                <div class="flex items-center gap-2 min-w-0">
                  <span class="text-xs font-extrabold text-slate-400 w-5">#{{ idx + 1 }}</span>
                  <span class="font-semibold text-slate-900 truncate">{{ p.name }}</span>
                </div>
                <div class="text-xs font-bold shrink-0">
                  <span class="text-[#16A34A]">{{ p.wins }}W</span>
                  –
                  <span class="text-[#DC2626]">{{ p.losses }}L</span>
                  <span class="text-slate-400 font-medium ml-1.5">
                    ({{ formatWinPercentage(p.wins, p.totalGames) }})
                  </span>
                </div>
              </div>
            </div>
          </div>
        </div>

        <!-- Match History Timeline -->
        <div class="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
          <div class="px-5 py-4 border-b border-slate-100 flex items-center justify-between">
            <h3 class="text-sm font-extrabold text-[#14213D] uppercase tracking-wide flex items-center gap-2">
              <CheckCircle2 class="w-4 h-4 text-[#16A34A]" />
              <span>Completed Matches ({{ completedMatches.length }})</span>
            </h3>
          </div>

          <div
            v-if="completedMatches.length === 0"
            class="px-5 py-10 text-center text-sm text-slate-500"
          >
            No completed matches in this session yet.
          </div>

          <div v-else class="divide-y divide-slate-100">
            <div
              v-for="m in completedMatches"
              :key="m.id"
              class="px-5 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
            >
              <div class="space-y-1 min-w-0">
                <div class="flex flex-wrap items-center gap-2">
                  <span class="text-xs font-bold text-[#14213D]">
                    Court {{ m.courtNumber }} · Round {{ m.roundNumber }}
                  </span>
                  <AppBadge :variant="m.winner === 'mixed' ? 'waiting' : 'winner'">
                    {{
                      m.winner === 'team_a'
                        ? 'Team A Won'
                        : m.winner === 'team_b'
                          ? 'Team B Won'
                          : 'Mixed'
                    }}
                  </AppBadge>
                  <span class="text-xs text-slate-400">
                    {{ formatRelativeDate(m.completedAt) }}
                  </span>
                </div>

                <p class="text-sm text-slate-700">
                  <span :class="m.winner === 'team_a' ? 'font-bold text-[#16A34A]' : ''">
                    {{ teamLabel(m.teamAPlayerIds) }}
                  </span>
                  <span class="text-slate-400 mx-2 text-xs font-bold">VS</span>
                  <span :class="m.winner === 'team_b' ? 'font-bold text-[#16A34A]' : ''">
                    {{ teamLabel(m.teamBPlayerIds) }}
                  </span>
                </p>
              </div>

              <AppButton
                v-if="isOrganizerOf(inspectedBundle)"
                variant="outline"
                size="sm"
                @click="editMatchTarget = m"
              >
                <Edit3 class="w-3.5 h-3.5" />
                <span>Edit</span>
              </AppButton>
            </div>
          </div>
        </div>
      </div>
    </div>

    <!-- Modals -->
    <EditResultModal
      v-if="inspectedBundle"
      :open="Boolean(editMatchTarget)"
      :match="editMatchTarget"
      :players-by-id="playersMap"
      :rules="inspectedBundle.session.rules"
      :loading="savingEdit"
      @close="editMatchTarget = null"
      @save="handleSaveEditedResult"
    />

    <CreateSessionModal
      :open="showCreateSession"
      @close="showCreateSession = false"
    />

    <ConfirmDialog
      :open="Boolean(deleteSessionTarget)"
      title="Delete Session?"
      :message="`Permanently delete '${deleteSessionTarget?.session.sessionName}' and all of its match records? This cannot be undone.`"
      confirm-label="Delete Session"
      danger
      @cancel="deleteSessionTarget = null"
      @confirm="handleDeleteSession"
    />
  </div>
</template>
