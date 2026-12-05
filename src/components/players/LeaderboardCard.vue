<script setup lang="ts">
import { computed, ref } from 'vue'
import { Trophy } from 'lucide-vue-next'
import type { LeaderboardEntry } from '@/types'
import { formatWinPercentage, sortLeaderboard, type LeaderboardSortKey } from '@/utils/stats'

interface Props {
  entries: LeaderboardEntry[]
  title?: string
}

const props = withDefaults(defineProps<Props>(), {
  title: 'Leaderboard',
})

const emit = defineEmits<{
  select: [entry: LeaderboardEntry]
}>()

const sortBy = ref<LeaderboardSortKey>('wins')

const ranked = computed(() => sortLeaderboard(props.entries, sortBy.value))

const tabs: Array<{ key: LeaderboardSortKey; label: string }> = [
  { key: 'wins', label: 'Most Wins' },
  { key: 'winPercentage', label: 'Win %' },
  { key: 'totalGames', label: 'Most Games' },
]
</script>

<template>
  <div class="bg-white rounded-2xl border border-slate-200/80 shadow-sm overflow-hidden">
    <div class="px-5 py-4 border-b border-slate-100 flex flex-wrap items-center justify-between gap-3">
      <div class="flex items-center gap-2">
        <Trophy class="w-5 h-5 text-amber-500" />
        <h3 class="text-base font-bold text-[#14213D]">{{ title }}</h3>
      </div>

      <div class="inline-flex rounded-xl bg-slate-100 p-1">
        <button
          v-for="tab in tabs"
          :key="tab.key"
          type="button"
          class="px-3 py-1 rounded-lg text-xs font-semibold transition-colors"
          :class="
            sortBy === tab.key
              ? 'bg-white text-[#14213D] shadow-sm'
              : 'text-slate-600 hover:text-slate-900'
          "
          @click="sortBy = tab.key"
        >
          {{ tab.label }}
        </button>
      </div>
    </div>

    <div v-if="ranked.length === 0" class="px-5 py-8 text-center text-sm text-slate-500">
      Play matches to populate the leaderboard.
    </div>

    <div v-else class="divide-y divide-slate-100">
      <button
        v-for="(entry, index) in ranked"
        :key="entry.id"
        type="button"
        class="w-full px-5 py-3 flex items-center justify-between gap-3 hover:bg-slate-50 transition-colors text-left"
        @click="emit('select', entry)"
      >
        <div class="flex items-center gap-3 min-w-0">
          <span
            class="w-7 h-7 rounded-full text-xs font-extrabold flex items-center justify-center shrink-0"
            :class="
              index === 0
                ? 'bg-amber-100 text-amber-800'
                : index === 1
                  ? 'bg-slate-200 text-slate-700'
                  : index === 2
                    ? 'bg-orange-100 text-orange-800'
                    : 'bg-slate-100 text-slate-500'
            "
          >
            {{ index + 1 }}
          </span>
          <div class="min-w-0">
            <p class="text-sm font-semibold text-slate-900 truncate">{{ entry.name }}</p>
            <p class="text-xs text-slate-500">
              {{ entry.wins }}W – {{ entry.losses }}L · {{ entry.totalGames }} games
            </p>
          </div>
        </div>

        <div class="text-right shrink-0">
          <p class="text-sm font-extrabold text-[#14213D]">
            <template v-if="sortBy === 'wins'">{{ entry.wins }} W</template>
            <template v-else-if="sortBy === 'winPercentage'">
              {{ formatWinPercentage(entry.wins, entry.totalGames) }}
            </template>
            <template v-else>{{ entry.totalGames }} GP</template>
          </p>
          <p class="text-[11px] text-slate-400">
            {{ formatWinPercentage(entry.wins, entry.totalGames) }} win rate
          </p>
        </div>
      </button>
    </div>
  </div>
</template>
