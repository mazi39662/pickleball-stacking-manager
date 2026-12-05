<script setup lang="ts">
import type { PlayerStatus, SessionPlayer } from '@/types'
import AppBadge from '@/components/common/AppBadge.vue'
import { formatWinPercentage } from '@/utils/stats'

interface Props {
  players: SessionPlayer[]
}

defineProps<Props>()
const emit = defineEmits<{
  selectPlayer: [player: SessionPlayer]
}>()

function statusVariant(status: PlayerStatus) {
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

function stackLabel(stack: SessionPlayer['currentStack']) {
  if (stack === 'winners') return 'Winners Stack'
  if (stack === 'losers') return 'Losers Stack'
  return 'Waiting Queue'
}
</script>

<template>
  <div class="bg-white rounded-2xl border border-slate-200/80 shadow-sm overflow-hidden">
    <div class="px-5 py-4 border-b border-slate-100 flex items-center justify-between">
      <div>
        <h3 class="text-base font-bold text-[#14213D]">Session Players</h3>
        <p class="text-xs text-slate-500 mt-0.5">
          Tap any player to inspect their statistics and match history.
        </p>
      </div>
      <span class="text-xs font-semibold text-slate-500">{{ players.length }} total</span>
    </div>

    <div v-if="players.length === 0" class="px-5 py-10 text-center text-sm text-slate-500">
      No players in this session yet. Add players to start stacking.
    </div>

    <div v-else class="overflow-x-auto">
      <table class="w-full text-left border-collapse">
        <thead>
          <tr class="bg-slate-50/80 border-b border-slate-100 text-[11px] font-bold uppercase tracking-wider text-slate-500">
            <th class="px-4 py-3">Player</th>
            <th class="px-3 py-3 text-center">W</th>
            <th class="px-3 py-3 text-center">L</th>
            <th class="px-3 py-3 text-center hidden sm:table-cell">Games</th>
            <th class="px-3 py-3 text-center hidden md:table-cell">Win %</th>
            <th class="px-4 py-3 hidden sm:table-cell">Stack / Queue</th>
            <th class="px-4 py-3 text-right">Status</th>
          </tr>
        </thead>
        <tbody class="divide-y divide-slate-100 text-sm">
          <tr
            v-for="player in players"
            :key="player.id"
            class="hover:bg-slate-50 cursor-pointer transition-colors"
            @click="emit('selectPlayer', player)"
          >
            <td class="px-4 py-3">
              <div class="flex items-center gap-2.5">
                <div
                  class="w-8 h-8 rounded-full bg-[#14213D]/10 text-[#14213D] font-bold text-xs flex items-center justify-center shrink-0"
                >
                  {{ player.name.slice(0, 2).toUpperCase() }}
                </div>
                <div class="min-w-0">
                  <p class="font-semibold text-slate-900 truncate">{{ player.name }}</p>
                  <p class="text-[11px] text-slate-400 sm:hidden">
                    {{ stackLabel(player.currentStack) }} · #{{ player.queuePosition }}
                  </p>
                </div>
              </div>
            </td>
            <td class="px-3 py-3 text-center">
              <span class="inline-flex items-center justify-center min-w-[26px] px-1.5 py-0.5 rounded-md bg-green-50 text-[#16A34A] font-bold text-xs">
                {{ player.wins }}
              </span>
            </td>
            <td class="px-3 py-3 text-center">
              <span class="inline-flex items-center justify-center min-w-[26px] px-1.5 py-0.5 rounded-md bg-red-50 text-[#DC2626] font-bold text-xs">
                {{ player.losses }}
              </span>
            </td>
            <td class="px-3 py-3 text-center font-semibold text-slate-700 hidden sm:table-cell">
              {{ player.totalGames }}
            </td>
            <td class="px-3 py-3 text-center font-semibold text-slate-700 hidden md:table-cell">
              {{ formatWinPercentage(player.wins, player.totalGames) }}
            </td>
            <td class="px-4 py-3 hidden sm:table-cell">
              <span class="text-xs font-medium text-slate-700">{{ stackLabel(player.currentStack) }}</span>
              <span class="text-xs text-slate-400 ml-1">#{{ player.queuePosition }}</span>
            </td>
            <td class="px-4 py-3 text-right">
              <AppBadge :variant="statusVariant(player.currentStatus)">
                {{ player.currentStatus }}
              </AppBadge>
            </td>
          </tr>
        </tbody>
      </table>
    </div>
  </div>
</template>
