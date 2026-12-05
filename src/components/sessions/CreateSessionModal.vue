<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { Plus, Sparkles, X, Check } from 'lucide-vue-next'
import AppModal from '@/components/common/AppModal.vue'
import AppButton from '@/components/common/AppButton.vue'
import { useAuthStore } from '@/stores/auth'
import { usePlayersStore } from '@/stores/players'
import { useSessionsStore } from '@/stores/sessions'
import { useToast } from '@/composables/useToast'
import { DEFAULT_STACKING_RULES, type StackingRules } from '@/types'
import { DEMO_PLAYER_NAMES, DEMO_SESSION_DEFAULTS } from '@/utils/demoData'
import { validateCourtCount, validatePlayerName, validateSessionName } from '@/utils/validators'

interface Props {
  open: boolean
}

const props = defineProps<Props>()
const emit = defineEmits<{
  close: []
  created: [sessionId: string]
}>()

const authStore = useAuthStore()
const playersStore = usePlayersStore()
const sessionsStore = useSessionsStore()
const toast = useToast()

const sessionName = ref('')
const numberOfCourts = ref(2)
const quickPlayerInput = ref('')
const selectedSavedIds = ref<string[]>([])
const customPlayers = ref<string[]>([])
const rules = ref<StackingRules>({ ...DEFAULT_STACKING_RULES })
const submitting = ref(false)
const formError = ref('')

const savedPlayers = computed(() => playersStore.sortedSavedPlayers)

watch(
  () => props.open,
  (isOpen) => {
    if (isOpen) {
      const today = new Date().toLocaleDateString('en-US', {
        weekday: 'short',
        month: 'short',
        day: 'numeric',
      })
      sessionName.value = `Open Play — ${today}`
      numberOfCourts.value = 2
      quickPlayerInput.value = ''
      selectedSavedIds.value = []
      customPlayers.value = []
      rules.value = { ...DEFAULT_STACKING_RULES }
      formError.value = ''
    }
  },
)

function toggleSavedPlayer(id: string) {
  if (selectedSavedIds.value.includes(id)) {
    selectedSavedIds.value = selectedSavedIds.value.filter((item) => item !== id)
  } else {
    selectedSavedIds.value.push(id)
  }
}

function selectAllSaved() {
  if (selectedSavedIds.value.length === savedPlayers.value.length) {
    selectedSavedIds.value = []
  } else {
    selectedSavedIds.value = savedPlayers.value.map((p) => p.id)
  }
}

function addQuickPlayer() {
  const res = validatePlayerName(quickPlayerInput.value)
  if (!res.valid) {
    formError.value = res.error || ''
    return
  }
  const clean = quickPlayerInput.value.trim()
  const existsInCustom = customPlayers.value.some((n) => n.toLowerCase() === clean.toLowerCase())
  const existsInSaved = savedPlayers.value.some(
    (p) => selectedSavedIds.value.includes(p.id) && p.name.toLowerCase() === clean.toLowerCase(),
  )
  if (existsInCustom || existsInSaved) {
    formError.value = `"${clean}" is already in the lineup.`
    return
  }
  customPlayers.value.push(clean)
  quickPlayerInput.value = ''
  formError.value = ''
}

function removeCustomPlayer(name: string) {
  customPlayers.value = customPlayers.value.filter((n) => n !== name)
}

function loadDemoSetup() {
  sessionName.value = DEMO_SESSION_DEFAULTS.sessionName
  numberOfCourts.value = DEMO_SESSION_DEFAULTS.numberOfCourts
  customPlayers.value = [...DEMO_PLAYER_NAMES]
  selectedSavedIds.value = []
  formError.value = ''
}

async function handleSubmit() {
  formError.value = ''
  const nameCheck = validateSessionName(sessionName.value)
  if (!nameCheck.valid) {
    formError.value = nameCheck.error || 'Invalid session name.'
    return
  }
  const courtCheck = validateCourtCount(Number(numberOfCourts.value))
  if (!courtCheck.valid) {
    formError.value = courtCheck.error || 'Invalid court count.'
    return
  }

  submitting.value = true
  try {
    const initialPlayers: Array<{
      name: string
      savedPlayerId?: string | null
      isGuestPlayer?: boolean
    }> = []

    for (const id of selectedSavedIds.value) {
      const sp = savedPlayers.value.find((p) => p.id === id)
      if (sp) {
        initialPlayers.push({
          name: sp.name,
          savedPlayerId: sp.id,
          isGuestPlayer: false,
        })
      }
    }

    for (const guestName of customPlayers.value) {
      initialPlayers.push({
        name: guestName,
        savedPlayerId: null,
        isGuestPlayer: true,
      })
    }

    const bundle = await sessionsStore.createSession({
      sessionName: sessionName.value,
      numberOfCourts: Number(numberOfCourts.value),
      rules: rules.value,
      initialPlayers,
    })

    toast.success('Session created!', `"${bundle.session.sessionName}" is ready for stacking.`)
    emit('created', bundle.session.id)
    emit('close')
  } catch (err) {
    formError.value = (err as Error).message || 'Could not create session.'
  } finally {
    submitting.value = false
  }
}
</script>

<template>
  <AppModal
    :open="open"
    title="Create Stacking Session"
    subtitle="Configure courts and add initial players to start matchmaking."
    max-width="lg"
    @close="emit('close')"
  >
    <form id="create-session-form" class="space-y-5" @submit.prevent="handleSubmit">
      <div
        v-if="formError"
        class="rounded-xl bg-red-50 border border-red-200 px-3.5 py-2.5 text-sm text-[#DC2626]"
      >
        {{ formError }}
      </div>

      <!-- Session Name -->
      <div>
        <label class="block text-sm font-semibold text-slate-700 mb-1.5">Session Name</label>
        <input
          v-model="sessionName"
          type="text"
          placeholder="e.g., Saturday Morning Open Play"
          class="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-[#14213D]/20 focus:border-[#14213D]"
        />
      </div>

      <!-- Number of Courts -->
      <div>
        <label class="block text-sm font-semibold text-slate-700 mb-1.5">Number of Courts</label>
        <div class="flex flex-wrap items-center gap-2">
          <button
            v-for="n in [1, 2, 3, 4, 6, 8]"
            :key="n"
            type="button"
            class="px-3.5 py-2 rounded-xl text-sm font-bold border transition-colors min-w-[46px]"
            :class="
              numberOfCourts === n
                ? 'bg-[#14213D] text-white border-[#14213D]'
                : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
            "
            @click="numberOfCourts = n"
          >
            {{ n }}
          </button>
          <input
            v-model.number="numberOfCourts"
            type="number"
            min="1"
            max="24"
            aria-label="Custom court count"
            class="w-20 px-3 py-2 rounded-xl border border-slate-300 text-sm font-semibold text-center focus:outline-none focus:ring-2 focus:ring-[#14213D]/20 focus:border-[#14213D]"
          />
        </div>
      </div>

      <!-- Saved Players Picker (Registered Users) -->
      <div v-if="authStore.isRegistered && savedPlayers.length > 0">
        <div class="flex items-center justify-between mb-1.5">
          <label class="text-sm font-semibold text-slate-700">
            Add from Saved Roster ({{ selectedSavedIds.length }} selected)
          </label>
          <button
            type="button"
            class="text-xs font-semibold text-[#14213D] hover:underline"
            @click="selectAllSaved"
          >
            {{ selectedSavedIds.length === savedPlayers.length ? 'Clear all' : 'Select all' }}
          </button>
        </div>
        <div class="flex flex-wrap gap-1.5 max-h-32 overflow-y-auto p-2.5 rounded-xl bg-slate-50 border border-slate-200">
          <button
            v-for="p in savedPlayers"
            :key="p.id"
            type="button"
            class="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-semibold border transition-colors"
            :class="
              selectedSavedIds.includes(p.id)
                ? 'bg-[#14213D] text-white border-[#14213D]'
                : 'bg-white text-slate-700 border-slate-200 hover:border-slate-300'
            "
            @click="toggleSavedPlayer(p.id)"
          >
            <Check v-if="selectedSavedIds.includes(p.id)" class="w-3.5 h-3.5" />
            <span>{{ p.name }}</span>
          </button>
        </div>
      </div>

      <!-- Quick Add Players -->
      <div>
        <div class="flex items-center justify-between mb-1.5">
          <label class="text-sm font-semibold text-slate-700">
            Add Guest / Walk-in Players ({{ customPlayers.length }})
          </label>
          <button
            type="button"
            class="inline-flex items-center gap-1 text-xs font-semibold text-amber-700 hover:text-amber-800 bg-amber-50 border border-amber-200 px-2.5 py-1 rounded-lg"
            @click="loadDemoSetup"
          >
            <Sparkles class="w-3.5 h-3.5" />
            <span>Load 12 Demo Players</span>
          </button>
        </div>

        <div class="flex gap-2">
          <input
            v-model="quickPlayerInput"
            type="text"
            placeholder="Enter player name and press Add"
            class="flex-1 px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-[#14213D]/20 focus:border-[#14213D]"
            @keydown.enter.prevent="addQuickPlayer"
          />
          <AppButton type="button" variant="outline" @click="addQuickPlayer">
            <Plus class="w-4 h-4" />
            <span>Add</span>
          </AppButton>
        </div>

        <div v-if="customPlayers.length > 0" class="flex flex-wrap gap-1.5 mt-2.5">
          <span
            v-for="name in customPlayers"
            :key="name"
            class="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-slate-100 text-slate-800 text-xs font-semibold"
          >
            <span>{{ name }}</span>
            <button
              type="button"
              class="text-slate-400 hover:text-[#DC2626]"
              @click="removeCustomPlayer(name)"
            >
              <X class="w-3.5 h-3.5" />
            </button>
          </span>
        </div>
      </div>

      <!-- Stacking Rules Quick Options -->
      <div class="rounded-xl bg-slate-50 border border-slate-200 p-3.5 space-y-2.5">
        <p class="text-xs font-bold uppercase tracking-wider text-slate-500">
          Default Stacking Rules
        </p>
        <label class="flex items-center gap-2.5 text-sm text-slate-700 cursor-pointer">
          <input
            v-model="rules.keepWinnersTogether"
            type="checkbox"
            class="rounded border-slate-300 text-[#14213D] focus:ring-[#14213D]"
          />
          <span>Keep winning team partners together (WIN-WIN)</span>
        </label>
        <label class="flex items-center gap-2.5 text-sm text-slate-700 cursor-pointer">
          <input
            v-model="rules.allowMixedResults"
            type="checkbox"
            class="rounded border-slate-300 text-[#14213D] focus:ring-[#14213D]"
          />
          <span>Allow mixed individual results (separate winners &amp; losers)</span>
        </label>
        <label class="flex items-center gap-2.5 text-sm text-slate-700 cursor-pointer">
          <input
            v-model="rules.autoFillAfterResult"
            type="checkbox"
            class="rounded border-slate-300 text-[#14213D] focus:ring-[#14213D]"
          />
          <span>Automatically assign next 4 players to court after saving a result</span>
        </label>
      </div>
    </form>

    <template #footer>
      <AppButton variant="outline" @click="emit('close')">Cancel</AppButton>
      <AppButton type="submit" form="create-session-form" :loading="submitting">
        Create Session
      </AppButton>
    </template>
  </AppModal>
</template>
