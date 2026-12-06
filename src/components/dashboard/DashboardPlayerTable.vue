<script setup lang="ts">
import { ChevronRight, Users } from 'lucide-vue-next'
import type { PlayerStatus, SessionPlayer } from '@/types'

interface Props {
  players: SessionPlayer[]
}

defineProps<Props>()
const emit = defineEmits<{
  selectPlayer: [player: SessionPlayer]
}>()

function playerInitials(name: string) {
  const trimmed = name.trim()
  if (!trimmed) return '?'
  const parts = trimmed.split(/\s+/)
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase()
  return `${parts[0][0] ?? ''}${parts[parts.length - 1][0] ?? ''}`.toUpperCase()
}

function statusStyle(status: PlayerStatus) {
  switch (status) {
    case 'Playing':
      return {
        avatar: 'bg-sky-600 text-white',
        pill: 'bg-sky-50 text-sky-700 border-sky-200/80',
        dot: 'bg-sky-500',
        label: 'On Court',
      }
    case 'Winners':
      return {
        avatar: 'bg-[#16A34A] text-white',
        pill: 'bg-emerald-50 text-emerald-700 border-emerald-200/80',
        dot: 'bg-emerald-500',
        label: 'Winners',
      }
    case 'Losers':
      return {
        avatar: 'bg-[#E11D48] text-white',
        pill: 'bg-rose-50 text-rose-700 border-rose-200/80',
        dot: 'bg-rose-500',
        label: 'Losers',
      }
    case 'Waiting':
      return {
        avatar: 'bg-[#F59E0B] text-white',
        pill: 'bg-amber-50 text-amber-800 border-amber-200/80',
        dot: 'bg-amber-500',
        label: 'Waiting',
      }
    default:
      return {
        avatar: 'bg-slate-400 text-white',
        pill: 'bg-slate-100 text-slate-600 border-slate-200',
        dot: 'bg-slate-400',
        label: 'Sitting Out',
      }
  }
}
</script>

<template>
  <div class="bg-white rounded-2xl border border-slate-200/80 shadow-sm overflow-hidden">
    <div class="px-4 sm:px-5 py-3.5 border-b border-slate-100 flex items-center justify-between">
      <div class="flex items-center gap-2">
        <Users class="w-4 h-4 text-[#16A34A]" />
        <h3 class="text-sm sm:text-base font-extrabold text-[#14213D]">Players</h3>
      </div>
      <span class="px-2.5 py-0.5 rounded-full bg-slate-100 text-xs font-bold text-slate-600">
        {{ players.length }}
      </span>
    </div>

    <div v-if="players.length === 0" class="px-5 py-10 text-center space-y-1">
      <p class="text-sm font-bold text-slate-600">No players yet</p>
      <p class="text-xs text-slate-400">Tap Add Player above to get people on the courts.</p>
    </div>

    <div v-else class="divide-y divide-slate-100">
      <button
        v-for="player in players"
        :key="player.id"
        type="button"
        class="w-full px-4 sm:px-5 py-3 flex items-center justify-between gap-3 text-left hover:bg-slate-50 active:bg-slate-100/80 transition-colors"
        @click="emit('selectPlayer', player)"
      >
        <div class="flex items-center gap-3 min-w-0">
          <div
            class="w-9 h-9 rounded-full font-extrabold text-xs flex items-center justify-center shrink-0 shadow-xs"
            :class="statusStyle(player.currentStatus).avatar"
          >
            {{ playerInitials(player.name) }}
          </div>

          <div class="min-w-0">
            <p class="text-sm font-bold text-slate-900 truncate leading-tight">
              {{ player.name }}
            </p>
            <div class="flex items-center gap-1.5 mt-1">
              <span
                class="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-bold border leading-none"
                :class="statusStyle(player.currentStatus).pill"
              >
                <span
                  class="w-1.5 h-1.5 rounded-full"
                  :class="statusStyle(player.currentStatus).dot"
                />
                {{ statusStyle(player.currentStatus).label }}
              </span>
            </div>
          </div>
        </div>

        <div class="flex items-center gap-2 shrink-0">
          <span
            v-if="player.totalGames > 0"
            class="px-2.5 py-1 rounded-xl bg-slate-100 text-xs font-extrabold text-slate-700"
          >
            <span class="text-[#16A34A]">{{ player.wins }}W</span>
            <span class="text-slate-400 mx-0.5">–</span>
            <span class="text-[#E11D48]">{{ player.losses }}L</span>
          </span>
          <span
            v-else
            class="px-2.5 py-1 rounded-xl bg-slate-100 text-[11px] font-bold text-slate-400"
          >
            New
          </span>
          <ChevronRight class="w-4 h-4 text-slate-300" />
        </div>
      </button>
    </div>
  </div>
</template>
