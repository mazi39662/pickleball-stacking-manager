<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { ArrowLeftRight } from 'lucide-vue-next'
import AppModal from '@/components/common/AppModal.vue'
import AppButton from '@/components/common/AppButton.vue'
import type { SessionPlayer } from '@/types'

interface Props {
  open: boolean
  players: SessionPlayer[]
  preselectedPlayerId?: string | null
  loading?: boolean
}

const props = withDefaults(defineProps<Props>(), {
  preselectedPlayerId: null,
  loading: false,
})

const emit = defineEmits<{
  close: []
  confirm: [payload: { playerAId: string; playerBId: string }]
}>()

const playerAId = ref('')
const playerBId = ref('')

const eligiblePlayers = computed(() =>
  props.players
    .filter((p) => p.currentStatus !== 'Inactive')
    .sort((a, b) => a.name.localeCompare(b.name)),
)

watch(
  () => [props.open, props.preselectedPlayerId] as const,
  ([isOpen, preId]) => {
    if (isOpen) {
      playerAId.value = preId || eligiblePlayers.value[0]?.id || ''
      const other = eligiblePlayers.value.find((p) => p.id !== playerAId.value)
      playerBId.value = other?.id || ''
    }
  },
)

function handleConfirm() {
  if (!playerAId.value || !playerBId.value || playerAId.value === playerBId.value) return
  emit('confirm', { playerAId: playerAId.value, playerBId: playerBId.value })
}
</script>

<template>
  <AppModal
    :open="open"
    title="Switch Two Players"
    subtitle="Swap players between courts, teams, or stacks immediately."
    max-width="sm"
    @close="emit('close')"
  >
    <div class="space-y-4">
      <div>
        <label class="block text-xs font-bold uppercase tracking-wider text-slate-500 mb-1.5">
          First Player
        </label>
        <select
          v-model="playerAId"
          class="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm font-medium bg-white focus:outline-none focus:ring-2 focus:ring-[#14213D]/20 focus:border-[#14213D]"
        >
          <option v-for="p in eligiblePlayers" :key="p.id" :value="p.id">
            {{ p.name }} ({{ p.currentStatus }})
          </option>
        </select>
      </div>

      <div class="flex justify-center">
        <div class="w-9 h-9 rounded-full bg-slate-100 text-[#14213D] flex items-center justify-center">
          <ArrowLeftRight class="w-4 h-4" />
        </div>
      </div>

      <div>
        <label class="block text-xs font-bold uppercase tracking-wider text-slate-500 mb-1.5">
          Second Player
        </label>
        <select
          v-model="playerBId"
          class="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm font-medium bg-white focus:outline-none focus:ring-2 focus:ring-[#14213D]/20 focus:border-[#14213D]"
        >
          <option
            v-for="p in eligiblePlayers"
            :key="p.id"
            :value="p.id"
            :disabled="p.id === playerAId"
          >
            {{ p.name }} ({{ p.currentStatus }})
          </option>
        </select>
      </div>
    </div>

    <template #footer>
      <AppButton variant="outline" @click="emit('close')">Cancel</AppButton>
      <AppButton
        variant="primary"
        :disabled="!playerAId || !playerBId || playerAId === playerBId"
        :loading="loading"
        @click="handleConfirm"
      >
        Switch Players
      </AppButton>
    </template>
  </AppModal>
</template>
