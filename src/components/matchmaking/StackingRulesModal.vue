<script setup lang="ts">
import { ref, watch } from 'vue'
import AppModal from '@/components/common/AppModal.vue'
import AppButton from '@/components/common/AppButton.vue'
import type { StackingRules } from '@/types'

interface Props {
  open: boolean
  rules: StackingRules
  loading?: boolean
}

const props = withDefaults(defineProps<Props>(), {
  loading: false,
})

const emit = defineEmits<{
  close: []
  save: [rules: StackingRules]
}>()

const draft = ref<StackingRules>({ ...props.rules })

watch(
  () => [props.open, props.rules] as const,
  ([isOpen, rules]) => {
    if (isOpen) {
      draft.value = { ...rules }
    }
  },
)

function handleSave() {
  emit('save', { ...draft.value })
}
</script>

<template>
  <AppModal
    :open="open"
    title="Stacking & Matchmaking Rules"
    subtitle="Customize how players are paired and rotated after each game."
    max-width="md"
    @close="emit('close')"
  >
    <div class="space-y-4">
      <div>
        <label class="block text-xs font-bold uppercase tracking-wider text-slate-500 mb-1.5">
          Queue Selection Strategy
        </label>
        <select
          v-model="draft.strategy"
          class="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm font-medium bg-white focus:outline-none focus:ring-2 focus:ring-[#14213D]/20 focus:border-[#14213D]"
        >
          <option value="standard-stack">
            Standard Paddle Stacking (Balanced: Waiting / Winners / Losers pods)
          </option>
          <option value="winners-priority">
            Winners Priority (Winners stack gets next court first)
          </option>
          <option value="fifo">
            Strict First-In, First-Out (Earliest waiting players first)
          </option>
        </select>
      </div>

      <div class="space-y-2.5 rounded-xl bg-slate-50 border border-slate-200 p-4">
        <label class="flex items-start gap-3 cursor-pointer">
          <input
            v-model="draft.keepWinnersTogether"
            type="checkbox"
            class="mt-0.5 rounded border-slate-300 text-[#14213D] focus:ring-[#14213D]"
          />
          <div>
            <span class="text-sm font-semibold text-slate-900 block">
              Keep Winning Partners Together (WIN-WIN)
            </span>
            <span class="text-xs text-slate-500">
              Both winning teammates stay paired in the Winners Stack for their next match.
            </span>
          </div>
        </label>

        <label class="flex items-start gap-3 cursor-pointer">
          <input
            v-model="draft.keepLosersTogether"
            type="checkbox"
            class="mt-0.5 rounded border-slate-300 text-[#14213D] focus:ring-[#14213D]"
          />
          <div>
            <span class="text-sm font-semibold text-slate-900 block">
              Keep Losing Partners Together (LOSE-LOSE)
            </span>
            <span class="text-xs text-slate-500">
              Off by default so losing players rotate with new partners.
            </span>
          </div>
        </label>

        <label class="flex items-start gap-3 cursor-pointer">
          <input
            v-model="draft.allowMixedResults"
            type="checkbox"
            class="mt-0.5 rounded border-slate-300 text-[#14213D] focus:ring-[#14213D]"
          />
          <div>
            <span class="text-sm font-semibold text-slate-900 block">
              Allow Mixed Individual Results
            </span>
            <span class="text-xs text-slate-500">
              Enable individual Win/Loss selection when team results are not shared.
            </span>
          </div>
        </label>

        <label class="flex items-start gap-3 cursor-pointer">
          <input
            v-model="draft.autoFillAfterResult"
            type="checkbox"
            class="mt-0.5 rounded border-slate-300 text-[#14213D] focus:ring-[#14213D]"
          />
          <div>
            <span class="text-sm font-semibold text-slate-900 block">
              Auto-Assign Next Match on Result
            </span>
            <span class="text-xs text-slate-500">
              Immediately populate the court with the next 4 queued players after saving a result.
            </span>
          </div>
        </label>
      </div>
    </div>

    <template #footer>
      <AppButton variant="outline" @click="emit('close')">Cancel</AppButton>
      <AppButton variant="primary" :loading="loading" @click="handleSave">Save Rules</AppButton>
    </template>
  </AppModal>
</template>
