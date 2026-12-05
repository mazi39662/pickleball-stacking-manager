<script setup lang="ts">
import { ref, watch } from 'vue'
import AppModal from '@/components/common/AppModal.vue'
import AppButton from '@/components/common/AppButton.vue'
import { useAuthStore } from '@/stores/auth'
import { validatePlayerName } from '@/utils/validators'

interface Props {
  open: boolean
  mode: 'add-session' | 'edit-session' | 'add-saved' | 'edit-saved'
  initialName?: string
  loading?: boolean
}

const props = withDefaults(defineProps<Props>(), {
  initialName: '',
  loading: false,
})

const emit = defineEmits<{
  close: []
  submit: [payload: { name: string; alsoSaveToRoster: boolean }]
}>()

const authStore = useAuthStore()
const name = ref('')
const alsoSaveToRoster = ref(false)
const error = ref('')

watch(
  () => props.open,
  (isOpen) => {
    if (isOpen) {
      name.value = props.initialName || ''
      alsoSaveToRoster.value = props.mode === 'add-session' && authStore.isRegistered
      error.value = ''
    }
  },
)

const titles: Record<Props['mode'], string> = {
  'add-session': 'Add Player to Session',
  'edit-session': 'Edit Session Player',
  'add-saved': 'Add Saved Player Profile',
  'edit-saved': 'Edit Saved Player',
}

function handleSubmit() {
  const res = validatePlayerName(name.value)
  if (!res.valid) {
    error.value = res.error || 'Invalid name.'
    return
  }
  error.value = ''
  emit('submit', {
    name: name.value.trim(),
    alsoSaveToRoster: alsoSaveToRoster.value,
  })
}
</script>

<template>
  <AppModal :open="open" :title="titles[mode]" max-width="sm" @close="emit('close')">
    <form id="player-form" class="space-y-4" @submit.prevent="handleSubmit">
      <div
        v-if="error"
        class="rounded-xl bg-red-50 border border-red-200 px-3 py-2 text-xs text-[#DC2626]"
      >
        {{ error }}
      </div>

      <div>
        <label class="block text-sm font-semibold text-slate-700 mb-1.5">Player Name</label>
        <input
          v-model="name"
          type="text"
          autofocus
          placeholder="e.g., Jordan Brooks"
          class="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-[#14213D]/20 focus:border-[#14213D]"
        />
      </div>

      <label
        v-if="mode === 'add-session' && authStore.isRegistered"
        class="flex items-start gap-2.5 text-sm text-slate-700 cursor-pointer rounded-xl bg-slate-50 border border-slate-200 p-3"
      >
        <input
          v-model="alsoSaveToRoster"
          type="checkbox"
          class="mt-0.5 rounded border-slate-300 text-[#14213D] focus:ring-[#14213D]"
        />
        <span>
          <span class="font-semibold block">Also save to permanent player roster</span>
          <span class="text-xs text-slate-500">
            Uncheck to add as a one-time guest player for this session only.
          </span>
        </span>
      </label>
    </form>

    <template #footer>
      <AppButton variant="outline" @click="emit('close')">Cancel</AppButton>
      <AppButton type="submit" form="player-form" :loading="loading">
        {{ mode.startsWith('edit') ? 'Save Changes' : 'Add Player' }}
      </AppButton>
    </template>
  </AppModal>
</template>
