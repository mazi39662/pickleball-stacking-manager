<script setup lang="ts">
import { computed, ref, watch } from 'vue'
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
  playersById: Record<string, SessionPlayer>
  rules: StackingRules
  loading?: boolean
}

const props = withDefaults(defineProps<Props>(), {
  loading: false,
})

const emit = defineEmits<{
  close: []
  save: [payload: { matchId: string; outcome: MatchOutcomeInput }]
}>()

const mode = ref<'team_a' | 'team_b' | 'mixed'>('team_a')
const outcomes = ref<Record<string, PlayerMatchOutcome>>({})

watch(
  () => [props.open, props.match] as const,
  ([isOpen, match]) => {
    if (isOpen && match) {
      mode.value = match.winner === 'team_b' ? 'team_b' : match.winner === 'mixed' ? 'mixed' : 'team_a'
      const [a1, a2] = match.teamAPlayerIds
      const [b1, b2] = match.teamBPlayerIds
      outcomes.value = {
        [a1]: match.playerOutcomes?.[a1] ?? 'win',
        [a2]: match.playerOutcomes?.[a2] ?? 'win',
        [b1]: match.playerOutcomes?.[b1] ?? 'loss',
        [b2]: match.playerOutcomes?.[b2] ?? 'loss',
      }
    }
  },
)

const teamANames = computed(() =>
  props.match ? props.match.teamAPlayerIds.map((id) => props.playersById[id]?.name || 'Player') : [],
)
const teamBNames = computed(() =>
  props.match ? props.match.teamBPlayerIds.map((id) => props.playersById[id]?.name || 'Player') : [],
)
const allFour = computed(() =>
  props.match ? [...props.match.teamAPlayerIds, ...props.match.teamBPlayerIds] : [],
)

function handleSave() {
  if (!props.match) return
  if (mode.value === 'team_a') {
    emit('save', { matchId: props.match.id, outcome: { type: 'team_a' } })
  } else if (mode.value === 'team_b') {
    emit('save', { matchId: props.match.id, outcome: { type: 'team_b' } })
  } else {
    emit('save', {
      matchId: props.match.id,
      outcome: { type: 'mixed', outcomes: { ...outcomes.value } },
    })
  }
}
</script>

<template>
  <AppModal
    :open="open && Boolean(match)"
    :title="match ? `Edit Court ${match.courtNumber} Result` : 'Edit Result'"
    subtitle="Updating this result automatically recalculates player wins, losses, and stacks."
    max-width="md"
    @close="emit('close')"
  >
    <div v-if="match" class="space-y-4">
      <div class="grid grid-cols-1 gap-2">
        <button
          type="button"
          class="p-3 rounded-xl border text-left transition-colors"
          :class="
            mode === 'team_a'
              ? 'bg-green-50 border-[#16A34A] font-bold text-[#14213D]'
              : 'bg-white border-slate-200 text-slate-700'
          "
          @click="mode = 'team_a'"
        >
          Team A Won ({{ teamANames.join(' + ') }})
        </button>
        <button
          type="button"
          class="p-3 rounded-xl border text-left transition-colors"
          :class="
            mode === 'team_b'
              ? 'bg-green-50 border-[#16A34A] font-bold text-[#14213D]'
              : 'bg-white border-slate-200 text-slate-700'
          "
          @click="mode = 'team_b'"
        >
          Team B Won ({{ teamBNames.join(' + ') }})
        </button>
        <button
          v-if="rules.allowMixedResults"
          type="button"
          class="p-3 rounded-xl border text-left transition-colors"
          :class="
            mode === 'mixed'
              ? 'bg-amber-50 border-[#F59E0B] font-bold text-[#14213D]'
              : 'bg-white border-slate-200 text-slate-700'
          "
          @click="mode = 'mixed'"
        >
          Mixed Individual Outcomes
        </button>
      </div>

      <div
        v-if="mode === 'mixed'"
        class="rounded-xl bg-slate-50 border border-slate-200 p-3 space-y-2"
      >
        <div
          v-for="pid in allFour"
          :key="pid"
          class="flex items-center justify-between bg-white rounded-lg border border-slate-200 px-3 py-2"
        >
          <span class="text-sm font-semibold text-slate-900">
            {{ playersById[pid]?.name || 'Player' }}
          </span>
          <div class="inline-flex rounded-lg bg-slate-100 p-0.5">
            <button
              type="button"
              class="px-2.5 py-1 rounded-md text-xs font-bold"
              :class="outcomes[pid] === 'win' ? 'bg-[#16A34A] text-white' : 'text-slate-600'"
              @click="outcomes[pid] = 'win'"
            >
              WIN
            </button>
            <button
              type="button"
              class="px-2.5 py-1 rounded-md text-xs font-bold"
              :class="outcomes[pid] === 'loss' ? 'bg-[#DC2626] text-white' : 'text-slate-600'"
              @click="outcomes[pid] = 'loss'"
            >
              LOSS
            </button>
          </div>
        </div>
      </div>
    </div>

    <template #footer>
      <AppButton variant="outline" @click="emit('close')">Cancel</AppButton>
      <AppButton variant="primary" :loading="loading" @click="handleSave">
        Save Corrected Result
      </AppButton>
    </template>
  </AppModal>
</template>
