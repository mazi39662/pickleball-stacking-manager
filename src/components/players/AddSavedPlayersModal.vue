<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { Check, Search } from 'lucide-vue-next'
import AppModal from '@/components/common/AppModal.vue'
import AppButton from '@/components/common/AppButton.vue'
import type { SavedPlayer } from '@/types'

interface Props {
  open: boolean
  savedPlayers: SavedPlayer[]
  existingSessionPlayerNames: string[]
  loading?: boolean
}

const props = withDefaults(defineProps<Props>(), {
  loading: false,
})

const emit = defineEmits<{
  close: []
  confirm: [players: SavedPlayer[]]
}>()

const query = ref('')
const selectedIds = ref<string[]>([])

watch(
  () => props.open,
  (isOpen) => {
    if (isOpen) {
      query.value = ''
      selectedIds.value = []
    }
  },
)

const existingLower = computed(
  () => new Set(props.existingSessionPlayerNames.map((n) => n.toLowerCase())),
)

const filtered = computed(() => {
  const q = query.value.trim().toLowerCase()
  return props.savedPlayers.filter((p) => !q || p.name.toLowerCase().includes(q))
})

function toggle(id: string) {
  if (selectedIds.value.includes(id)) {
    selectedIds.value = selectedIds.value.filter((x) => x !== id)
  } else {
    selectedIds.value.push(id)
  }
}

function handleConfirm() {
  const chosen = props.savedPlayers.filter((p) => selectedIds.value.includes(p.id))
  emit('confirm', chosen)
}
</script>

<template>
  <AppModal
    :open="open"
    title="Add Saved Players to Session"
    subtitle="Select players from your permanent roster."
    max-width="md"
    @close="emit('close')"
  >
    <div class="space-y-3">
      <div class="relative">
        <Search class="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
        <input
          v-model="query"
          type="text"
          placeholder="Search saved players..."
          class="w-full pl-9 pr-3.5 py-2 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-[#14213D]/20 focus:border-[#14213D]"
        />
      </div>

      <div v-if="filtered.length === 0" class="py-8 text-center text-sm text-slate-500">
        No saved players match your search.
      </div>

      <div v-else class="space-y-1.5 max-h-72 overflow-y-auto pr-1">
        <button
          v-for="p in filtered"
          :key="p.id"
          type="button"
          :disabled="existingLower.has(p.name.toLowerCase())"
          class="w-full flex items-center justify-between px-3.5 py-2.5 rounded-xl border text-left transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
          :class="
            selectedIds.includes(p.id)
              ? 'bg-[#14213D]/5 border-[#14213D] text-[#14213D]'
              : 'bg-white border-slate-200 hover:bg-slate-50'
          "
          @click="toggle(p.id)"
        >
          <div>
            <p class="text-sm font-semibold">{{ p.name }}</p>
            <p class="text-xs text-slate-500">
              Lifetime: {{ p.wins }}W – {{ p.losses }}L ({{ p.totalGames }} games)
            </p>
          </div>
          <span
            v-if="existingLower.has(p.name.toLowerCase())"
            class="text-xs font-semibold text-slate-400"
          >
            In session
          </span>
          <div
            v-else
            class="w-5 h-5 rounded-md border flex items-center justify-center"
            :class="
              selectedIds.includes(p.id)
                ? 'bg-[#14213D] border-[#14213D] text-white'
                : 'border-slate-300 bg-white'
            "
          >
            <Check v-if="selectedIds.includes(p.id)" class="w-3.5 h-3.5" />
          </div>
        </button>
      </div>
    </div>

    <template #footer>
      <AppButton variant="outline" @click="emit('close')">Cancel</AppButton>
      <AppButton
        :disabled="selectedIds.length === 0"
        :loading="loading"
        @click="handleConfirm"
      >
        Add {{ selectedIds.length }} Player{{ selectedIds.length === 1 ? '' : 's' }}
      </AppButton>
    </template>
  </AppModal>
</template>
