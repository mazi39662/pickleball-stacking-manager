<script setup lang="ts">
import { computed } from 'vue'
import { Trophy, XCircle, Hash, Percent } from 'lucide-vue-next'
import AppModal from '@/components/common/AppModal.vue'
import AppBadge from '@/components/common/AppBadge.vue'
import type { MatchRecord, MatchResultRecord, SessionPlayer } from '@/types'
import { formatRelativeDate, formatWinPercentage } from '@/utils/stats'

interface Props {
  open: boolean
  player: {
    id: string
    name: string
    wins: number
    losses: number
    totalGames: number
    currentStack?: SessionPlayer['currentStack']
    currentStatus?: SessionPlayer['currentStatus']
  } | null
  matchResults: MatchResultRecord[]
  matches: MatchRecord[]
  playersById: Record<string, SessionPlayer>
}

const props = defineProps<Props>()
const emit = defineEmits<{
  close: []
}>()

const winPct = computed(() =>
  props.player ? formatWinPercentage(props.player.wins, props.player.totalGames) : '0%',
)

const recentHistory = computed(() => {
  if (!props.player) return []
  return props.matchResults
    .filter((r) => r.playerId === props.player!.id)
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
    .slice(0, 12)
    .map((r) => {
      const match = props.matches.find((m) => m.id === r.matchId)
      let partnerName = ''
      let opponentNames = ''
      if (match) {
        const onTeamA = match.teamAPlayerIds.includes(r.playerId)
        const myTeam = onTeamA ? match.teamAPlayerIds : match.teamBPlayerIds
        const oppTeam = onTeamA ? match.teamBPlayerIds : match.teamAPlayerIds
        const partnerId = myTeam.find((id) => id !== r.playerId)
        partnerName = partnerId ? props.playersById[partnerId]?.name || 'Partner' : ''
        opponentNames = oppTeam.map((id) => props.playersById[id]?.name || 'Player').join(' & ')
      }
      return {
        ...r,
        courtNumber: match?.courtNumber ?? 1,
        roundNumber: match?.roundNumber ?? 1,
        partnerName,
        opponentNames,
      }
    })
})
</script>

<template>
  <AppModal
    :open="open && Boolean(player)"
    :title="player?.name || 'Player Profile'"
    subtitle="Performance statistics and recent match history"
    max-width="lg"
    @close="emit('close')"
  >
    <div v-if="player" class="space-y-5">
      <!-- KPI Grid -->
      <div class="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <div class="rounded-xl bg-green-50 border border-green-200 p-3 text-center">
          <Trophy class="w-4 h-4 text-[#16A34A] mx-auto mb-1" />
          <p class="text-xl font-extrabold text-[#16A34A]">{{ player.wins }}</p>
          <p class="text-[11px] font-semibold text-green-800 uppercase">Wins</p>
        </div>
        <div class="rounded-xl bg-red-50 border border-red-200 p-3 text-center">
          <XCircle class="w-4 h-4 text-[#DC2626] mx-auto mb-1" />
          <p class="text-xl font-extrabold text-[#DC2626]">{{ player.losses }}</p>
          <p class="text-[11px] font-semibold text-red-800 uppercase">Losses</p>
        </div>
        <div class="rounded-xl bg-slate-50 border border-slate-200 p-3 text-center">
          <Hash class="w-4 h-4 text-[#14213D] mx-auto mb-1" />
          <p class="text-xl font-extrabold text-[#14213D]">{{ player.totalGames }}</p>
          <p class="text-[11px] font-semibold text-slate-600 uppercase">Games</p>
        </div>
        <div class="rounded-xl bg-[#14213D] text-white p-3 text-center">
          <Percent class="w-4 h-4 text-amber-400 mx-auto mb-1" />
          <p class="text-xl font-extrabold">{{ winPct }}</p>
          <p class="text-[11px] font-semibold text-slate-300 uppercase">Win Rate</p>
        </div>
      </div>

      <!-- Recent Matches -->
      <div>
        <h4 class="text-xs font-bold uppercase tracking-wider text-slate-500 mb-2.5">
          Recent Match History
        </h4>
        <div
          v-if="recentHistory.length === 0"
          class="rounded-xl bg-slate-50 border border-dashed border-slate-200 py-6 text-center text-sm text-slate-500"
        >
          No completed matches recorded for this player yet.
        </div>
        <div v-else class="space-y-2 max-h-72 overflow-y-auto pr-1">
          <div
            v-for="item in recentHistory"
            :key="item.id"
            class="rounded-xl border border-slate-200 p-3 flex items-center justify-between gap-3"
          >
            <div class="min-w-0">
              <div class="flex items-center gap-2">
                <AppBadge :variant="item.result === 'win' ? 'winner' : 'loser'">
                  {{ item.result === 'win' ? 'WIN' : 'LOSS' }}
                </AppBadge>
                <span class="text-xs font-semibold text-slate-500">
                  Court {{ item.courtNumber }} · Round {{ item.roundNumber }}
                </span>
              </div>
              <p v-if="item.partnerName" class="text-xs text-slate-700 mt-1.5 truncate">
                With <span class="font-semibold">{{ item.partnerName }}</span> vs
                <span class="font-semibold">{{ item.opponentNames }}</span>
              </p>
              <p class="text-[11px] text-slate-400 mt-0.5">
                {{ formatRelativeDate(item.createdAt) }}
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  </AppModal>
</template>
