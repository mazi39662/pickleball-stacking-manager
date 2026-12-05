<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { Check } from 'lucide-vue-next'
import AppModal from '@/components/common/AppModal.vue'
import AppButton from '@/components/common/AppButton.vue'
import type { SessionPlayer } from '@/types'

interface Props {
  open: boolean
  courtNumber: number | null
  availablePlayers: SessionPlayer[]
  loading?: boolean
}

const props = withDefaults(defineProps<Props>(), {
  loading: false,
})

const emit = defineEmits<{
  close: []
  confirm: [payload: { courtNumber: number; teamA: [string, string]; teamB: [string, string] }]
}>()

const selectedIds = ref<string[]>([])

watch(
  () => props.open,
  (isOpen) => {
    if (isOpen) {
      selectedIds.value = []
    }
  },
)

const isReady = computed(() => selectedIds.value.length === 4 && props.courtNumber !== null)

function toggle(id: string) {
  if (selectedIds.value.includes(id)) {
    selectedIds.value = selectedIds.value.filter((x) => x !== id)
  } else if (selectedIds.value.length < 4) {
    selectedIds.value.push(id)
  }
}

function slotLabel(id: string): string {
  const idx = selectedIds.value.indexOf(id)
  if (idx === -1) return ''
  return idx < 2 ? 'Team A' : 'Team B'
}

function handleConfirm() {
  if (!isReady.value || !props.courtNumber) return
  emit('confirm', {
    courtNumber: props.courtNumber,
    teamA: [selectedIds.value[0], selectedIds.value[1]],
    teamB: [selectedIds.value[2], selectedIds.value[3]],
  })
}
</script>

<template>
  <AppModal
    :open="open"
    :title="courtNumber ? `Manual Match — Court ${courtNumber}` : 'Manual Match'"
    subtitle="Tap 4 available players: first 2 form Team A, next 2 form Team B."
    max-width="md"
    @close="emit('close')"
  >
    <div class="space-y-3">
      <div class="flex items-center justify-between text-xs font-semibold">
        <span class="text-slate-500">Selected: {{ selectedIds.length }} / 4</span>
        <button
          v-if="selectedIds.length > 0"
          type="button"
          class="text-[#14213D] hover:underline"
          @click="selectedIds = []"
        >
          Clear selection
        </button>
      </div>

      <div class="space-y-1.5 max-h-72 overflow-y-auto pr-1">
        <button
          v-for="p in availablePlayers"
          :key="p.id"
          type="button"
          class="w-full px-3.5 py-2.5 rounded-xl border text-left flex items-center justify-between transition-colors"
          :class="
            selectedIds.includes(p.id)
              ? 'bg-[#14213D]/5 border-[#14213D]'
              : 'bg-white border-slate-200 hover:bg-slate-50'
          "
          @click="toggle(p.id)"
        >
          <div>
            <p class="text-sm font-semibold text-slate-900">{{ p.name }}</p>
            <p class="text-xs text-slate-500">
              {{ p.currentStatus }} · {{ p.wins }}W–{{ p.losses }}L
            </p>
          </div>
          <span
            v-if="slotLabel(p.id)"
            class="px-2.5 py-0.5 rounded-full text-xs font-bold inline-flex items-center gap-1"
            :class="
              slotLabel(p.id) === 'Team A'
                ? 'bg-blue-100 text-blue-700'
                : 'bg-[#14213D] text-white'
            "
          >
            <Check class="w-3 h-3" />
            {{ slotLabel(p.id) }}
          </span>
        </button>
      </div>
    </div>

    <template #footer>
      <AppButton variant="outline" @click="emit('close')">Cancel</AppButton>
      <AppButton variant="primary" :disabled="!isReady" :loading="loading" @click="handleConfirm">
        Start Match
      </AppButton>
    </template>
  </AppModal>
</template>
