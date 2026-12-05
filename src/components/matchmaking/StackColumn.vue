<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref } from 'vue'
import {
  ArrowDown,
  ArrowLeftRight,
  ArrowRight,
  ArrowUp,
  Link2,
  MoreHorizontal,
  UserMinus,
} from 'lucide-vue-next'
import type { DragPayload, SessionPlayer, StackType } from '@/types'

interface Props {
  title: string
  subtitle?: string
  stack: StackType
  players: SessionPlayer[]
  canManage: boolean
}

const props = defineProps<Props>()

const emit = defineEmits<{
  dropPlayer: [payload: { playerId: string; targetStack: StackType }]
  moveToStack: [payload: { playerId: string; targetStack: StackType }]
  nudge: [payload: { playerId: string; direction: 'up' | 'down' }]
  switchPlayer: [playerId: string]
  deactivate: [playerId: string]
}>()

const isDragOver = ref(false)
const openMenuPlayerId = ref<string | null>(null)
const columnRef = ref<HTMLElement | null>(null)

function handleDocumentClick(event: MouseEvent) {
  if (
    openMenuPlayerId.value &&
    columnRef.value &&
    !columnRef.value.contains(event.target as Node)
  ) {
    openMenuPlayerId.value = null
  }
}

onMounted(() => {
  document.addEventListener('click', handleDocumentClick)
})

onBeforeUnmount(() => {
  document.removeEventListener('click', handleDocumentClick)
})

const themeMap: Record<
  StackType,
  {
    topBar: string
    headerBg: string
    border: string
    badge: string
    paddleBg: string
    paddleIcon: string
    firstSlot: string
    dropRing: string
  }
> = {
  winners: {
    topBar: 'bg-gradient-to-r from-[#16A34A] to-[#4ADE80]',
    headerBg: 'bg-emerald-50/70 border-emerald-100 text-emerald-950',
    border: 'border-emerald-200/80',
    badge: 'bg-[#16A34A] text-white',
    paddleBg: 'bg-emerald-100/90',
    paddleIcon: 'text-[#16A34A]',
    firstSlot: 'bg-[#16A34A] text-white',
    dropRing: 'ring-2 ring-[#16A34A] bg-emerald-50/40',
  },
  losers: {
    topBar: 'bg-gradient-to-r from-[#E11D48] to-[#FB7185]',
    headerBg: 'bg-rose-50/70 border-rose-100 text-rose-950',
    border: 'border-rose-200/80',
    badge: 'bg-[#E11D48] text-white',
    paddleBg: 'bg-rose-100/90',
    paddleIcon: 'text-[#E11D48]',
    firstSlot: 'bg-[#E11D48] text-white',
    dropRing: 'ring-2 ring-[#E11D48] bg-rose-50/40',
  },
  waiting: {
    topBar: 'bg-gradient-to-r from-[#F59E0B] to-[#FACC15]',
    headerBg: 'bg-amber-50/70 border-amber-100 text-amber-950',
    border: 'border-amber-200/80',
    badge: 'bg-[#F59E0B] text-white',
    paddleBg: 'bg-amber-100/90',
    paddleIcon: 'text-[#D97706]',
    firstSlot: 'bg-[#F59E0B] text-white',
    dropRing: 'ring-2 ring-[#F59E0B] bg-amber-50/40',
  },
}

const otherStacks: Record<StackType, Array<{ key: StackType; label: string }>> = {
  winners: [
    { key: 'waiting', label: 'Waiting' },
    { key: 'losers', label: 'Losers' },
  ],
  losers: [
    { key: 'waiting', label: 'Waiting' },
    { key: 'winners', label: 'Winners' },
  ],
  waiting: [
    { key: 'winners', label: 'Winners' },
    { key: 'losers', label: 'Losers' },
  ],
}

function togglePlayerMenu(playerId: string) {
  openMenuPlayerId.value = openMenuPlayerId.value === playerId ? null : playerId
}

function closeMenu() {
  openMenuPlayerId.value = null
}

function handleDragStart(event: DragEvent, playerId: string) {
  if (!props.canManage) return
  closeMenu()
  const payload: DragPayload = {
    playerId,
    sourceType: 'stack',
    sourceStack: props.stack,
  }
  event.dataTransfer?.setData('application/json', JSON.stringify(payload))
  if (event.dataTransfer) {
    event.dataTransfer.effectAllowed = 'move'
  }
}

function handleDragOver(event: DragEvent) {
  if (!props.canManage) return
  event.preventDefault()
  isDragOver.value = true
}

function handleDragLeave() {
  isDragOver.value = false
}

function handleDrop(event: DragEvent) {
  isDragOver.value = false
  if (!props.canManage) return
  const raw = event.dataTransfer?.getData('application/json')
  if (!raw) return
  try {
    const data = JSON.parse(raw) as DragPayload
    if (!data.playerId) return
    if (data.sourceType === 'stack' && data.sourceStack === props.stack) return
    emit('dropPlayer', { playerId: data.playerId, targetStack: props.stack })
  } catch {
    // ignore invalid payload
  }
}

function hasPartnerInStack(player: SessionPlayer): boolean {
  if (!player.partnerGroupId) return false
  return props.players.some(
    (other) => other.id !== player.id && other.partnerGroupId === player.partnerGroupId,
  )
}
</script>

<template>
  <div
    ref="columnRef"
    class="bg-white rounded-2xl border shadow-sm flex flex-col transition-all min-h-[210px]"
    :class="[themeMap[stack].border, isDragOver ? themeMap[stack].dropRing : '']"
    @dragover="handleDragOver"
    @dragleave="handleDragLeave"
    @drop="handleDrop"
  >
    <!-- Cheerful Top Color Strip -->
    <div class="h-1.5 w-full rounded-t-2xl" :class="themeMap[stack].topBar" />

    <!-- Simple Rack Header -->
    <div
      class="px-4 py-3 border-b flex items-center justify-between gap-2"
      :class="themeMap[stack].headerBg"
    >
      <div class="flex items-center gap-2.5 min-w-0">
        <div
          class="w-8 h-8 rounded-xl flex items-center justify-center shrink-0"
          :class="themeMap[stack].paddleBg"
        >
          <svg
            class="w-4 h-4"
            :class="themeMap[stack].paddleIcon"
            viewBox="0 0 24 24"
            fill="none"
            aria-hidden="true"
          >
            <rect x="6" y="2" width="12" height="14" rx="4.5" fill="currentColor" opacity="0.92" />
            <rect x="10.25" y="15.5" width="3.5" height="6.5" rx="1.4" fill="currentColor" />
            <circle cx="10" cy="7" r="0.95" fill="white" opacity="0.75" />
            <circle cx="14" cy="7" r="0.95" fill="white" opacity="0.75" />
            <circle cx="12" cy="10.5" r="0.95" fill="white" opacity="0.75" />
          </svg>
        </div>
        <div class="min-w-0">
          <h3 class="text-sm font-extrabold leading-tight truncate">{{ title }}</h3>
          <p v-if="subtitle" class="text-[11px] opacity-65 leading-tight mt-0.5 truncate">
            {{ subtitle }}
          </p>
        </div>
      </div>

      <span
        class="min-w-[26px] h-[26px] px-2 rounded-full text-xs font-extrabold inline-flex items-center justify-center shrink-0"
        :class="themeMap[stack].badge"
      >
        {{ players.length }}
      </span>
    </div>

    <!-- Clean Stacked Paddle Cards -->
    <div class="p-3 flex-1 space-y-2 rounded-b-2xl bg-slate-50/40">
      <div
        v-if="players.length === 0"
        class="h-full min-h-[120px] rounded-xl border-2 border-dashed border-slate-200/90 bg-white/60 flex flex-col items-center justify-center p-4 text-center gap-1"
      >
        <p class="text-xs font-bold text-slate-400">No paddles here yet</p>
        <p v-if="canManage" class="text-[11px] text-slate-400">Drag a player here to stack</p>
      </div>

      <div
        v-for="(player, idx) in players"
        :key="player.id"
        :draggable="canManage"
        class="relative rounded-xl border border-slate-200/80 bg-white px-3 py-2.5 shadow-sm hover:border-slate-300 hover:shadow transition-all flex items-center justify-between gap-2"
        :class="canManage ? 'cursor-grab active:cursor-grabbing' : ''"
        @dragstart="handleDragStart($event, player.id)"
      >
        <!-- Left: Position + Name -->
        <div class="flex items-center gap-2.5 min-w-0">
          <span
            class="w-6 h-6 rounded-full text-[11px] font-extrabold flex items-center justify-center shrink-0"
            :class="
              idx === 0
                ? themeMap[stack].firstSlot
                : 'bg-slate-100 text-slate-500'
            "
          >
            {{ idx + 1 }}
          </span>

          <div class="min-w-0">
            <div class="flex items-center gap-1.5">
              <p class="text-sm font-bold text-slate-900 truncate leading-tight">
                {{ player.name }}
              </p>
              <span
                v-if="hasPartnerInStack(player)"
                title="Paired with partner"
                class="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-full bg-emerald-50 text-emerald-700 text-[10px] font-bold shrink-0"
              >
                <Link2 class="w-2.5 h-2.5" />
                Paired
              </span>
            </div>
          </div>
        </div>

        <!-- Right: Simple Record + Single Action Menu -->
        <div class="flex items-center gap-1.5 shrink-0">
          <span
            v-if="player.totalGames > 0"
            class="px-2 py-0.5 rounded-full bg-slate-100 text-[11px] font-bold text-slate-600"
          >
            {{ player.wins }}W–{{ player.losses }}L
          </span>

          <div v-if="canManage" class="relative">
            <button
              type="button"
              title="Player actions"
              class="p-1.5 rounded-lg text-slate-400 hover:text-[#14213D] hover:bg-slate-100 transition-colors"
              :class="openMenuPlayerId === player.id ? 'bg-slate-100 text-[#14213D]' : ''"
              @click.stop="togglePlayerMenu(player.id)"
            >
              <MoreHorizontal class="w-4 h-4" />
            </button>

            <!-- Compact Player Popover Menu -->
            <div
              v-if="openMenuPlayerId === player.id"
              class="absolute right-0 mt-1.5 w-44 rounded-2xl bg-white border border-slate-200 shadow-xl py-1.5 z-30"
              @click.stop
            >
              <button
                type="button"
                :disabled="idx === 0"
                class="w-full px-3 py-1.5 text-left text-xs font-semibold text-slate-700 hover:bg-slate-50 flex items-center gap-2 disabled:opacity-35"
                @click="
                  () => {
                    closeMenu()
                    emit('nudge', { playerId: player.id, direction: 'up' })
                  }
                "
              >
                <ArrowUp class="w-3.5 h-3.5 text-slate-400" />
                <span>Move Up</span>
              </button>

              <button
                type="button"
                :disabled="idx === players.length - 1"
                class="w-full px-3 py-1.5 text-left text-xs font-semibold text-slate-700 hover:bg-slate-50 flex items-center gap-2 disabled:opacity-35"
                @click="
                  () => {
                    closeMenu()
                    emit('nudge', { playerId: player.id, direction: 'down' })
                  }
                "
              >
                <ArrowDown class="w-3.5 h-3.5 text-slate-400" />
                <span>Move Down</span>
              </button>

              <div class="my-1 border-t border-slate-100" />

              <button
                v-for="dest in otherStacks[stack]"
                :key="dest.key"
                type="button"
                class="w-full px-3 py-1.5 text-left text-xs font-semibold text-slate-700 hover:bg-slate-50 flex items-center gap-2"
                @click="
                  () => {
                    closeMenu()
                    emit('moveToStack', { playerId: player.id, targetStack: dest.key })
                  }
                "
              >
                <ArrowRight class="w-3.5 h-3.5 text-slate-400" />
                <span>Move to {{ dest.label }}</span>
              </button>

              <button
                type="button"
                class="w-full px-3 py-1.5 text-left text-xs font-semibold text-slate-700 hover:bg-slate-50 flex items-center gap-2"
                @click="
                  () => {
                    closeMenu()
                    emit('switchPlayer', player.id)
                  }
                "
              >
                <ArrowLeftRight class="w-3.5 h-3.5 text-slate-400" />
                <span>Swap Player</span>
              </button>

              <div class="my-1 border-t border-slate-100" />

              <button
                type="button"
                class="w-full px-3 py-1.5 text-left text-xs font-semibold text-rose-600 hover:bg-rose-50 flex items-center gap-2"
                @click="
                  () => {
                    closeMenu()
                    emit('deactivate', player.id)
                  }
                "
              >
                <UserMinus class="w-3.5 h-3.5" />
                <span>Sit Out</span>
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>
