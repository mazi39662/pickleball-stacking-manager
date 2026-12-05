<script setup lang="ts">
import { ref } from 'vue'
import {
  ArrowLeftRight,
  Play,
  Shuffle,
  SlidersHorizontal,
  Trophy,
  UserPlus,
  X,
} from 'lucide-vue-next'
import AppButton from '@/components/common/AppButton.vue'
import type { DragPayload, MatchRecord, SessionPlayer } from '@/types'

interface Props {
  courtNumber: number
  match: MatchRecord | null
  playersById: Record<string, SessionPlayer>
  availableCount: number
  canManage: boolean
  isPausedOrEnded: boolean
  submitting?: boolean
}

const props = withDefaults(defineProps<Props>(), {
  submitting: false,
})

const emit = defineEmits<{
  assignNext: [courtNumber: number]
  openManualPick: [courtNumber: number]
  openResultModal: [payload: { match: MatchRecord; preset: 'team_a' | 'team_b' | 'mixed' }]
  rotatePartners: [matchId: string]
  cancelMatch: [matchId: string]
  openSwitchFromPlayer: [playerId: string]
  dropPlayerOnSlot: [
    payload: {
      draggedPlayerId: string
      targetMatchId: string
      targetTeam: 'A' | 'B'
      targetSlot: 0 | 1
    },
  ]
}>()

const dragOverSlot = ref<string | null>(null)

function playerName(id: string) {
  return props.playersById[id]?.name || 'Unknown'
}

function playerInitials(id: string) {
  const name = playerName(id).trim()
  if (!name) return '?'
  const parts = name.split(/\s+/)
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase()
  return `${parts[0][0] ?? ''}${parts[parts.length - 1][0] ?? ''}`.toUpperCase()
}

function handleDragStart(
  event: DragEvent,
  playerId: string,
  team: 'A' | 'B',
  slot: 0 | 1,
) {
  if (!props.canManage || !props.match) return
  const payload: DragPayload = {
    playerId,
    sourceType: 'court',
    sourceMatchId: props.match.id,
    sourceTeam: team,
    sourceSlot: slot,
  }
  event.dataTransfer?.setData('application/json', JSON.stringify(payload))
  if (event.dataTransfer) {
    event.dataTransfer.effectAllowed = 'move'
  }
}

function handleDragOver(event: DragEvent, slotKey: string) {
  if (!props.canManage || !props.match) return
  event.preventDefault()
  dragOverSlot.value = slotKey
}

function handleDragLeave(slotKey: string) {
  if (dragOverSlot.value === slotKey) {
    dragOverSlot.value = null
  }
}

function handleDrop(event: DragEvent, targetTeam: 'A' | 'B', targetSlot: 0 | 1) {
  dragOverSlot.value = null
  if (!props.canManage || !props.match) return
  const raw = event.dataTransfer?.getData('application/json')
  if (!raw) return
  try {
    const data = JSON.parse(raw) as DragPayload
    if (!data.playerId) return
    emit('dropPlayerOnSlot', {
      draggedPlayerId: data.playerId,
      targetMatchId: props.match.id,
      targetTeam,
      targetSlot,
    })
  } catch {
    // ignore malformed drag payload
  }
}
</script>

<template>
  <div
    class="rounded-2xl overflow-hidden flex flex-col shadow-lg border bg-white transition-all"
    :class="match ? 'border-emerald-900/20' : 'border-emerald-950/20'"
  >
    <!-- Simple Court Header -->
    <div
      class="px-4 py-2.5 flex items-center justify-between gap-2 bg-[#0F1D33] text-white"
    >
      <div class="flex items-center gap-2 min-w-0">
        <span class="text-sm font-extrabold tracking-tight">Court {{ courtNumber }}</span>
        <span
          v-if="match"
          class="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-[11px] font-bold bg-emerald-500/20 text-[#BEF264]"
        >
          <span class="w-1.5 h-1.5 rounded-full bg-[#BEF264] animate-pulse" />
          Playing
        </span>
        <span
          v-else
          class="inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-semibold bg-white/10 text-slate-300"
        >
          Open
        </span>
      </div>

      <div v-if="match && canManage" class="flex items-center gap-1 shrink-0">
        <button
          type="button"
          title="Shuffle partners"
          class="p-1.5 rounded-lg text-slate-300 hover:bg-white/15 hover:text-[#BEF264] transition-colors"
          @click="emit('rotatePartners', match.id)"
        >
          <Shuffle class="w-3.5 h-3.5" />
        </button>
        <button
          type="button"
          title="Cancel match"
          class="p-1.5 rounded-lg text-slate-300 hover:bg-red-500/25 hover:text-red-200 transition-colors"
          @click="emit('cancelMatch', match.id)"
        >
          <X class="w-3.5 h-3.5" />
        </button>
      </div>
    </div>

    <!-- Clean Pickleball Court Visual -->
    <div class="court-apron px-3.5 py-3 flex-1 flex flex-col justify-between relative">
      <!-- Top Side Label -->
      <div class="flex items-center justify-center mb-1.5">
        <span
          class="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-extrabold tracking-wide bg-black/20 text-white"
        >
          <span class="w-2 h-2 rounded-full bg-[#4ADE80]" />
          Team A
        </span>
      </div>

      <!-- Regulation Court Boundary -->
      <div class="relative flex-1 flex flex-col">
        <div
          class="border-2 border-white/95 rounded-[3px] shadow-md flex-1 flex flex-col relative overflow-visible"
        >
          <!-- Team A Service Boxes (divided by centerline) -->
          <div
            class="court-service-surface grid grid-cols-2 divide-x-2 divide-white/95 min-h-[96px] flex-1"
          >
            <template v-if="match">
              <div
                v-for="(pid, idx) in match.teamAPlayerIds"
                :key="`a-${idx}-${pid}`"
                class="p-2 flex items-center justify-center transition-all"
                :class="
                  dragOverSlot === `A-${idx}`
                    ? 'bg-lime-300/35 ring-2 ring-inset ring-[#BEF264]'
                    : ''
                "
                @dragover="handleDragOver($event, `A-${idx}`)"
                @dragleave="handleDragLeave(`A-${idx}`)"
                @drop="handleDrop($event, 'A', idx as 0 | 1)"
              >
                <div
                  :draggable="canManage"
                  class="w-full rounded-xl bg-white/95 backdrop-blur-sm border px-2.5 py-2 shadow-sm transition-all flex flex-col gap-1.5"
                  :class="[
                    canManage
                      ? 'cursor-grab active:cursor-grabbing hover:shadow-md hover:-translate-y-0.5'
                      : '',
                    dragOverSlot === `A-${idx}`
                      ? 'border-[#16A34A] ring-2 ring-[#BEF264]'
                      : 'border-white',
                  ]"
                  @dragstart="handleDragStart($event, pid, 'A', idx as 0 | 1)"
                >
                  <div class="flex items-center justify-between gap-1">
                    <span
                      class="w-6 h-6 rounded-full bg-[#16A34A] text-white text-[10px] font-extrabold flex items-center justify-center shrink-0"
                    >
                      {{ playerInitials(pid) }}
                    </span>
                    <button
                      v-if="canManage"
                      type="button"
                      title="Swap player"
                      class="p-1 rounded-lg text-slate-400 hover:text-[#14213D] hover:bg-slate-100 shrink-0 transition-colors"
                      @click="emit('openSwitchFromPlayer', pid)"
                    >
                      <ArrowLeftRight class="w-3 h-3" />
                    </button>
                  </div>
                  <p class="text-xs font-bold text-slate-900 truncate leading-snug">
                    {{ playerName(pid) }}
                  </p>
                </div>
              </div>
            </template>

            <template v-else>
              <div />
              <div />
            </template>
          </div>

          <!-- Top Kitchen (No centerline) -->
          <div
            class="court-kitchen-surface border-t-2 border-white/95 h-6 flex items-center justify-center select-none"
          >
            <span class="text-[8px] font-extrabold uppercase tracking-[0.26em] text-white/30">
              Kitchen
            </span>
          </div>

          <!-- Center Net + Posts + Pickleball -->
          <div class="relative h-3.5 flex items-center justify-center z-10 select-none">
            <span
              class="absolute -left-2.5 w-2.5 h-2.5 rounded-full bg-slate-900 border-2 border-white/80 shadow-sm z-20"
            />
            <span
              class="absolute -right-2.5 w-2.5 h-2.5 rounded-full bg-slate-900 border-2 border-white/80 shadow-sm z-20"
            />

            <div class="absolute -inset-x-2 inset-y-0 flex flex-col justify-center">
              <div class="h-[3px] bg-white shadow-sm" />
              <div class="court-net-mesh h-2 border-b border-slate-900/50" />
            </div>

            <!-- Playful Perforated Pickleball -->
            <div
              v-if="match"
              class="relative z-20 w-7 h-7 rounded-full bg-[#0F1D33] border-2 border-white flex items-center justify-center shadow-md"
            >
              <svg
                class="w-4 h-4 text-[#BEF264]"
                viewBox="0 0 24 24"
                fill="none"
                aria-hidden="true"
              >
                <circle cx="12" cy="12" r="10" fill="currentColor" />
                <circle cx="9" cy="8.5" r="1.5" fill="#0F1D33" />
                <circle cx="15" cy="8.5" r="1.5" fill="#0F1D33" />
                <circle cx="7.5" cy="13.2" r="1.5" fill="#0F1D33" />
                <circle cx="12" cy="12.5" r="1.6" fill="#0F1D33" />
                <circle cx="16.5" cy="13.2" r="1.5" fill="#0F1D33" />
                <circle cx="10.2" cy="16.8" r="1.4" fill="#0F1D33" />
                <circle cx="14.2" cy="16.8" r="1.4" fill="#0F1D33" />
              </svg>
            </div>
          </div>

          <!-- Bottom Kitchen (No centerline) -->
          <div
            class="court-kitchen-surface border-b-2 border-white/95 h-6 flex items-center justify-center select-none"
          >
            <span class="text-[8px] font-extrabold uppercase tracking-[0.26em] text-white/30">
              Kitchen
            </span>
          </div>

          <!-- Team B Service Boxes (divided by centerline) -->
          <div
            class="court-service-surface grid grid-cols-2 divide-x-2 divide-white/95 min-h-[96px] flex-1"
          >
            <template v-if="match">
              <div
                v-for="(pid, idx) in match.teamBPlayerIds"
                :key="`b-${idx}-${pid}`"
                class="p-2 flex items-center justify-center transition-all"
                :class="
                  dragOverSlot === `B-${idx}`
                    ? 'bg-lime-300/35 ring-2 ring-inset ring-[#BEF264]'
                    : ''
                "
                @dragover="handleDragOver($event, `B-${idx}`)"
                @dragleave="handleDragLeave(`B-${idx}`)"
                @drop="handleDrop($event, 'B', idx as 0 | 1)"
              >
                <div
                  :draggable="canManage"
                  class="w-full rounded-xl bg-white/95 backdrop-blur-sm border px-2.5 py-2 shadow-sm transition-all flex flex-col gap-1.5"
                  :class="[
                    canManage
                      ? 'cursor-grab active:cursor-grabbing hover:shadow-md hover:-translate-y-0.5'
                      : '',
                    dragOverSlot === `B-${idx}`
                      ? 'border-[#14213D] ring-2 ring-[#BEF264]'
                      : 'border-white',
                  ]"
                  @dragstart="handleDragStart($event, pid, 'B', idx as 0 | 1)"
                >
                  <div class="flex items-center justify-between gap-1">
                    <span
                      class="w-6 h-6 rounded-full bg-[#14213D] text-white text-[10px] font-extrabold flex items-center justify-center shrink-0"
                    >
                      {{ playerInitials(pid) }}
                    </span>
                    <button
                      v-if="canManage"
                      type="button"
                      title="Swap player"
                      class="p-1 rounded-lg text-slate-400 hover:text-[#14213D] hover:bg-slate-100 shrink-0 transition-colors"
                      @click="emit('openSwitchFromPlayer', pid)"
                    >
                      <ArrowLeftRight class="w-3 h-3" />
                    </button>
                  </div>
                  <p class="text-xs font-bold text-slate-900 truncate leading-snug">
                    {{ playerName(pid) }}
                  </p>
                </div>
              </div>
            </template>

            <template v-else>
              <div />
              <div />
            </template>
          </div>

          <!-- Open Court Overlay -->
          <div
            v-if="!match"
            class="absolute inset-0 z-20 flex items-center justify-center p-3 bg-slate-950/15"
          >
            <div
              class="w-full max-w-[225px] rounded-2xl bg-white/95 backdrop-blur-md border border-white shadow-xl p-4 text-center"
            >
              <p class="text-sm font-extrabold text-[#14213D]">Court {{ courtNumber }} Open</p>
              <p class="text-xs text-slate-500 mt-1">
                <template v-if="isPausedOrEnded">Session is paused</template>
                <template v-else-if="availableCount >= 4">
                  {{ availableCount }} players ready
                </template>
                <template v-else>Need {{ 4 - availableCount }} more player{{ 4 - availableCount === 1 ? '' : 's' }}</template>
              </p>

              <div v-if="canManage" class="mt-3.5 flex flex-col gap-1.5">
                <AppButton
                  variant="winner"
                  size="sm"
                  full-width
                  :disabled="isPausedOrEnded || availableCount < 4"
                  @click="emit('assignNext', courtNumber)"
                >
                  <Play class="w-3.5 h-3.5" />
                  <span>Start Next Match</span>
                </AppButton>
                <button
                  type="button"
                  :disabled="isPausedOrEnded || availableCount < 4"
                  class="py-1 text-xs font-semibold text-slate-500 hover:text-[#14213D] disabled:opacity-40 inline-flex items-center justify-center gap-1 transition-colors"
                  @click="emit('openManualPick', courtNumber)"
                >
                  <UserPlus class="w-3.5 h-3.5" />
                  <span>Pick 4 manually</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>

      <!-- Bottom Side Label -->
      <div class="flex items-center justify-center mt-1.5">
        <span
          class="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-extrabold tracking-wide bg-black/20 text-white"
        >
          <span class="w-2 h-2 rounded-full bg-sky-300" />
          Team B
        </span>
      </div>
    </div>

    <!-- Simple Winner Buttons -->
    <div
      v-if="match && canManage"
      class="px-3.5 py-3 bg-white border-t border-slate-100 space-y-1.5"
    >
      <div class="grid grid-cols-2 gap-2">
        <AppButton
          variant="winner"
          size="sm"
          :disabled="submitting"
          @click="emit('openResultModal', { match, preset: 'team_a' })"
        >
          <Trophy class="w-3.5 h-3.5" />
          <span>Team A Won</span>
        </AppButton>
        <AppButton
          variant="primary"
          size="sm"
          :disabled="submitting"
          @click="emit('openResultModal', { match, preset: 'team_b' })"
        >
          <Trophy class="w-3.5 h-3.5" />
          <span>Team B Won</span>
        </AppButton>
      </div>

      <button
        type="button"
        class="w-full py-1 text-[11px] font-semibold text-slate-400 hover:text-[#14213D] flex items-center justify-center gap-1 rounded-lg hover:bg-slate-50 transition-colors"
        @click="emit('openResultModal', { match, preset: 'mixed' })"
      >
        <SlidersHorizontal class="w-3 h-3" />
        <span>Mixed / Custom result</span>
      </button>
    </div>
  </div>
</template>
