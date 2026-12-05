<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { Check, Trophy } from 'lucide-vue-next'
import AppModal from '@/components/common/AppModal.vue'
import AppButton from '@/components/common/AppButton.vue'
import type {
  MatchOutcomeInput,
  MatchRecord,
  PlayerMatchOutcome,
  SessionPlayer,
  StackingRules,
} from '@/types'

interface Props {
  open: boolean
  match: MatchRecord | null
  preset: 'team_a' | 'team_b' | 'mixed'
  playersById: Record<string, SessionPlayer>
  rules: StackingRules
  loading?: boolean
}

const props = withDefaults(defineProps<Props>(), {
  loading: false,
})

const emit = defineEmits<{
  close: []
  confirm: [payload: { matchId: string; outcome: MatchOutcomeInput }]
}>()

const selectedMode = ref<'team_a' | 'team_b' | 'mixed'>('team_a')
const mixedOutcomes = ref<Record<string, PlayerMatchOutcome>>({})

watch(
  () => [props.open, props.match, props.preset] as const,
  ([isOpen, match, preset]) => {
    if (isOpen && match) {
      selectedMode.value = preset === 'mixed' && !props.rules.allowMixedResults ? 'team_a' : preset
      const [a1, a2] = match.teamAPlayerIds
      const [b1, b2] = match.teamBPlayerIds
      mixedOutcomes.value = {
        [a1]: preset === 'team_b' ? 'loss' : 'win',
        [a2]: preset === 'team_b' ? 'loss' : 'win',
        [b1]: preset === 'team_b' ? 'win' : 'loss',
        [b2]: preset === 'team_b' ? 'win' : 'loss',
      }
    }
  },
)

const teamANames = computed(() =>
  props.match
    ? props.match.teamAPlayerIds.map((id) => props.playersById[id]?.name || 'Player')
    : [],
)

const teamBNames = computed(() =>
  props.match
    ? props.match.teamBPlayerIds.map((id) => props.playersById[id]?.name || 'Player')
    : [],
)

const allFourIds = computed(() =>
  props.match ? [...props.match.teamAPlayerIds, ...props.match.teamBPlayerIds] : [],
)

function setPlayerOutcome(playerId: string, val: PlayerMatchOutcome) {
  mixedOutcomes.value[playerId] = val
}

function handleConfirm() {
  if (!props.match) return
  if (selectedMode.value === 'team_a') {
    emit('confirm', { matchId: props.match.id, outcome: { type: 'team_a' } })
  } else if (selectedMode.value === 'team_b') {
    emit('confirm', { matchId: props.match.id, outcome: { type: 'team_b' } })
  } else {
    emit('confirm', {
      matchId: props.match.id,
      outcome: { type: 'mixed', outcomes: { ...mixedOutcomes.value } },
    })
  }
}
</script>

<template>
  <AppModal
    :open="open && Boolean(match)"
    :title="match ? `Court ${match.courtNumber} Result` : 'Record Result'"
    subtitle="Confirm the match outcome to update player stats and stacks."
    max-width="md"
    @close="emit('close')"
  >
    <div v-if="match" class="space-y-4">
      <!-- Matchup Overview -->
      <div class="grid grid-cols-2 gap-3 text-center">
        <div class="rounded-xl bg-blue-50 border border-blue-200 p-3">
          <p class="text-[11px] font-extrabold uppercase tracking-wider text-blue-700">Team A</p>
          <p class="text-sm font-bold text-[#14213D] mt-1">{{ teamANames.join(' + ') }}</p>
        </div>
        <div class="rounded-xl bg-slate-50 border border-slate-200 p-3">
          <p class="text-[11px] font-extrabold uppercase tracking-wider text-slate-600">Team B</p>
          <p class="text-sm font-bold text-[#14213D] mt-1">{{ teamBNames.join(' + ') }}</p>
        </div>
      </div>

      <!-- Result Type Selection -->
      <div class="space-y-2">
        <label class="text-xs font-bold uppercase tracking-wider text-slate-500">
          Select Outcome
        </label>

        <button
          type="button"
          class="w-full p-3.5 rounded-xl border text-left flex items-center justify-between transition-colors"
          :class="
            selectedMode === 'team_a'
              ? 'bg-green-50 border-[#16A34A] ring-2 ring-[#16A34A]/20'
              : 'bg-white border-slate-200 hover:bg-slate-50'
          "
          @click="selectedMode = 'team_a'"
        >
          <div>
            <p class="text-sm font-bold text-[#14213D] flex items-center gap-1.5">
              <Trophy class="w-4 h-4 text-[#16A34A]" />
              <span>Team A Wins (WIN-WIN / LOSE-LOSE)</span>
            </p>
            <p class="text-xs text-slate-500 mt-0.5">
              {{ teamANames.join(' & ') }} → Winners Stack · {{ teamBNames.join(' & ') }} → Losers Stack
            </p>
          </div>
          <span
            class="w-5 h-5 rounded-full border flex items-center justify-center shrink-0"
            :class="
              selectedMode === 'team_a'
                ? 'bg-[#16A34A] border-[#16A34A] text-white'
                : 'border-slate-300'
            "
          >
            <Check v-if="selectedMode === 'team_a'" class="w-3.5 h-3.5" />
          </span>
        </button>

        <button
          type="button"
          class="w-full p-3.5 rounded-xl border text-left flex items-center justify-between transition-colors"
          :class="
            selectedMode === 'team_b'
              ? 'bg-green-50 border-[#16A34A] ring-2 ring-[#16A34A]/20'
              : 'bg-white border-slate-200 hover:bg-slate-50'
          "
          @click="selectedMode = 'team_b'"
        >
          <div>
            <p class="text-sm font-bold text-[#14213D] flex items-center gap-1.5">
              <Trophy class="w-4 h-4 text-[#16A34A]" />
              <span>Team B Wins (WIN-WIN / LOSE-LOSE)</span>
            </p>
            <p class="text-xs text-slate-500 mt-0.5">
              {{ teamBNames.join(' & ') }} → Winners Stack · {{ teamANames.join(' & ') }} → Losers Stack
            </p>
          </div>
          <span
            class="w-5 h-5 rounded-full border flex items-center justify-center shrink-0"
            :class="
              selectedMode === 'team_b'
                ? 'bg-[#16A34A] border-[#16A34A] text-white'
                : 'border-slate-300'
            "
          >
            <Check v-if="selectedMode === 'team_b'" class="w-3.5 h-3.5" />
          </span>
        </button>

        <button
          v-if="rules.allowMixedResults"
          type="button"
          class="w-full p-3.5 rounded-xl border text-left flex items-center justify-between transition-colors"
          :class="
            selectedMode === 'mixed'
              ? 'bg-amber-50 border-[#F59E0B] ring-2 ring-[#F59E0B]/20'
              : 'bg-white border-slate-200 hover:bg-slate-50'
          "
          @click="selectedMode = 'mixed'"
        >
          <div>
            <p class="text-sm font-bold text-[#14213D]">Mixed Individual Outcomes</p>
            <p class="text-xs text-slate-500 mt-0.5">
              Assign Win or Loss per player and separate them into respective stacks.
            </p>
          </div>
          <span
            class="w-5 h-5 rounded-full border flex items-center justify-center shrink-0"
            :class="
              selectedMode === 'mixed'
                ? 'bg-[#F59E0B] border-[#F59E0B] text-white'
                : 'border-slate-300'
            "
          >
            <Check v-if="selectedMode === 'mixed'" class="w-3.5 h-3.5" />
          </span>
        </button>
      </div>

      <!-- Mixed Per-Player Selector -->
      <div
        v-if="selectedMode === 'mixed' && rules.allowMixedResults"
        class="rounded-xl bg-slate-50 border border-slate-200 p-3.5 space-y-2.5"
      >
        <p class="text-xs font-bold uppercase tracking-wider text-slate-500">
          Set Individual Player Outcomes
        </p>
        <div
          v-for="pid in allFourIds"
          :key="pid"
          class="flex items-center justify-between gap-2 bg-white rounded-xl border border-slate-200 px-3 py-2"
        >
          <span class="text-sm font-semibold text-slate-900 truncate">
            {{ playersById[pid]?.name || 'Player' }}
          </span>
          <div class="inline-flex rounded-lg bg-slate-100 p-0.5 shrink-0">
            <button
              type="button"
              class="px-3 py-1 rounded-md text-xs font-bold transition-colors"
              :class="
                mixedOutcomes[pid] === 'win'
                  ? 'bg-[#16A34A] text-white'
                  : 'text-slate-600 hover:text-slate-900'
              "
              @click="setPlayerOutcome(pid, 'win')"
            >
              WIN
            </button>
            <button
              type="button"
              class="px-3 py-1 rounded-md text-xs font-bold transition-colors"
              :class="
                mixedOutcomes[pid] === 'loss'
                  ? 'bg-[#DC2626] text-white'
                  : 'text-slate-600 hover:text-slate-900'
              "
              @click="setPlayerOutcome(pid, 'loss')"
            >
              LOSS
            </button>
          </div>
        </div>
      </div>
    </div>

    <template #footer>
      <AppButton variant="outline" :disabled="loading" @click="emit('close')">Cancel</AppButton>
      <AppButton variant="winner" :loading="loading" @click="handleConfirm">
        Confirm Result
      </AppButton>
    </template>
  </AppModal>
</template>
