import { computed, ref } from 'vue'
import { defineStore } from 'pinia'
import { useAuthStore } from '@/stores/auth'
import { usePlayersStore } from '@/stores/players'
import {
  clearGuestSessionBundle,
  getGuestSessionBundle,
  saveGuestSessionBundle,
} from '@/services/localStorageService'
import {
  createSessionRecord,
  deleteSessionRecord,
  fetchUserSessions,
  migrateGuestSessionToAccount,
  saveSessionPlayersBatch,
  updateSessionMeta,
} from '@/services/sessionService'
import {
  DEFAULT_STACKING_RULES,
  type SessionBundle,
  type SessionPlayer,
  type StackingRules,
} from '@/types'
import { generateId } from '@/utils/stats'

export const useSessionsStore = defineStore('sessions', () => {
  const authStore = useAuthStore()
  const playersStore = usePlayersStore()

  const sessions = ref<SessionBundle[]>([])
  const activeSessionId = ref<string | null>(null)
  const loading = ref(false)
  const migrating = ref(false)
  const error = ref<string | null>(null)

  const activeBundle = computed<SessionBundle | null>(() => {
    if (!activeSessionId.value) return null
    return sessions.value.find((b) => b.session.id === activeSessionId.value) ?? null
  })

  const pastSessions = computed<SessionBundle[]>(() =>
    sessions.value
      .filter((b) => b.session.status === 'ended')
      .sort((a, b) => b.session.createdAt.localeCompare(a.session.createdAt)),
  )

  const openSessions = computed<SessionBundle[]>(() =>
    sessions.value
      .filter((b) => b.session.status !== 'ended')
      .sort((a, b) => b.session.createdAt.localeCompare(a.session.createdAt)),
  )

  const isCurrentUserOrganizer = computed<boolean>(() => {
    if (!authStore.user || !activeBundle.value) return false
    return activeBundle.value.session.organizerId === authStore.user.uid
  })

  function assertOrganizer(): void {
    if (!authStore.user) {
      throw new Error('You must be signed in or in Guest Mode to manage a session.')
    }
    if (!activeBundle.value) {
      throw new Error('No active stacking session selected.')
    }
    if (activeBundle.value.session.organizerId !== authStore.user.uid) {
      throw new Error('Permission denied: only the session organizer can perform this action.')
    }
  }

  async function loadSessions() {
    if (!authStore.user) {
      sessions.value = []
      activeSessionId.value = null
      return
    }

    loading.value = true
    error.value = null
    try {
      if (authStore.isGuest) {
        const guestBundle = getGuestSessionBundle()
        sessions.value = guestBundle ? [guestBundle] : []
        activeSessionId.value = guestBundle ? guestBundle.session.id : null
      } else {
        const loaded = await fetchUserSessions(authStore.user.uid)
        sessions.value = loaded
        // Automatically select the most recent non-ended session if none is selected
        if (!activeSessionId.value || !loaded.some((b) => b.session.id === activeSessionId.value)) {
          const running = loaded.find((b) => b.session.status !== 'ended')
          activeSessionId.value = running ? running.session.id : loaded[0]?.session.id ?? null
        }
      }
    } catch (err) {
      error.value = (err as Error).message || 'Failed to load stacking sessions.'
    } finally {
      loading.value = false
    }
  }

  async function createSession(input: {
    sessionName: string
    numberOfCourts: number
    rules?: StackingRules
    initialPlayers?: Array<{
      name: string
      savedPlayerId?: string | null
      isGuestPlayer?: boolean
    }>
  }): Promise<SessionBundle> {
    if (!authStore.user) {
      throw new Error('You must be logged in or in Guest Mode to create a session.')
    }

    const now = new Date().toISOString()
    const initialSessionPlayers: SessionPlayer[] = (input.initialPlayers ?? []).map((p, idx) => ({
      id: generateId('sp'),
      savedPlayerId: p.savedPlayerId ?? null,
      name: p.name.trim(),
      isGuestPlayer: p.isGuestPlayer ?? true,
      wins: 0,
      losses: 0,
      totalGames: 0,
      currentStack: 'waiting',
      currentStatus: 'Waiting',
      queuePosition: idx + 1,
      partnerGroupId: null,
      createdAt: now,
    }))

    if (authStore.isGuest) {
      const bundle: SessionBundle = {
        session: {
          id: generateId('guest_sess'),
          organizerId: authStore.user.uid,
          sessionName: input.sessionName.trim(),
          numberOfCourts: input.numberOfCourts,
          status: 'active',
          currentRound: 1,
          rules: { ...DEFAULT_STACKING_RULES, ...(input.rules ?? {}) },
          isGuestSession: true,
          createdAt: now,
          endedAt: null,
        },
        players: initialSessionPlayers,
        matches: [],
        matchResults: [],
      }
      sessions.value = [bundle]
      activeSessionId.value = bundle.session.id
      saveGuestSessionBundle(bundle)
      return bundle
    }

    const created = await createSessionRecord(authStore.user.uid, {
      sessionName: input.sessionName,
      numberOfCourts: input.numberOfCourts,
      rules: input.rules,
      initialPlayers: initialSessionPlayers,
    })

    sessions.value.unshift(created)
    activeSessionId.value = created.session.id
    return created
  }

  function selectSession(sessionId: string) {
    if (sessions.value.some((b) => b.session.id === sessionId)) {
      activeSessionId.value = sessionId
    }
  }

  function updateLocalActiveBundle(nextBundle: SessionBundle) {
    const idx = sessions.value.findIndex((b) => b.session.id === nextBundle.session.id)
    if (idx !== -1) {
      sessions.value[idx] = nextBundle
    } else {
      sessions.value.unshift(nextBundle)
    }

    if (authStore.isGuest) {
      saveGuestSessionBundle(nextBundle)
    }
  }

  async function pauseSession() {
    assertOrganizer()
    const bundle = activeBundle.value!
    if (bundle.session.status !== 'active') return
    const updated: SessionBundle = {
      ...bundle,
      session: { ...bundle.session, status: 'paused' },
    }
    updateLocalActiveBundle(updated)
    if (!authStore.isGuest) {
      await updateSessionMeta(authStore.user!.uid, updated.session)
    }
  }

  async function resumeSession() {
    assertOrganizer()
    const bundle = activeBundle.value!
    if (bundle.session.status === 'active') return
    const updated: SessionBundle = {
      ...bundle,
      session: { ...bundle.session, status: 'active', endedAt: null },
    }
    updateLocalActiveBundle(updated)
    if (!authStore.isGuest) {
      await updateSessionMeta(authStore.user!.uid, updated.session)
    }
  }

  async function endSession() {
    assertOrganizer()
    const bundle = activeBundle.value!
    const updated: SessionBundle = {
      ...bundle,
      session: {
        ...bundle.session,
        status: 'ended',
        endedAt: new Date().toISOString(),
      },
    }
    updateLocalActiveBundle(updated)
    if (!authStore.isGuest) {
      await updateSessionMeta(authStore.user!.uid, updated.session)
    }
  }

  async function updateSessionSettings(patch: {
    sessionName?: string
    numberOfCourts?: number
    rules?: StackingRules
  }) {
    assertOrganizer()
    const bundle = activeBundle.value!
    const updated: SessionBundle = {
      ...bundle,
      session: {
        ...bundle.session,
        sessionName: patch.sessionName?.trim() || bundle.session.sessionName,
        numberOfCourts: patch.numberOfCourts ?? bundle.session.numberOfCourts,
        rules: patch.rules ? { ...patch.rules } : bundle.session.rules,
      },
    }
    updateLocalActiveBundle(updated)
    if (!authStore.isGuest) {
      await updateSessionMeta(authStore.user!.uid, updated.session)
    }
  }

  async function renameSessionPlayer(playerId: string, newName: string) {
    assertOrganizer()
    const bundle = activeBundle.value!
    const clean = newName.trim()
    const duplicate = bundle.players.some(
      (p) => p.id !== playerId && p.name.toLowerCase() === clean.toLowerCase(),
    )
    if (duplicate) {
      throw new Error(`A player named "${clean}" already exists in this session.`)
    }
    const updatedPlayers = bundle.players.map((p) =>
      p.id === playerId ? { ...p, name: clean } : p,
    )
    const updated: SessionBundle = { ...bundle, players: updatedPlayers }
    updateLocalActiveBundle(updated)
    if (!authStore.isGuest) {
      await saveSessionPlayersBatch(authStore.user!.uid, bundle.session.id, updatedPlayers)
    }
  }

  async function deleteSession(sessionId: string) {
    if (!authStore.user) return
    const target = sessions.value.find((b) => b.session.id === sessionId)
    if (!target) return
    if (target.session.organizerId !== authStore.user.uid) {
      throw new Error('Only the session organizer can delete this session.')
    }

    if (authStore.isGuest) {
      clearGuestSessionBundle()
    } else {
      await deleteSessionRecord(authStore.user.uid, sessionId)
    }

    sessions.value = sessions.value.filter((b) => b.session.id !== sessionId)
    if (activeSessionId.value === sessionId) {
      activeSessionId.value = sessions.value[0]?.session.id ?? null
    }
  }

  async function transferGuestDataToAccount(): Promise<{
    sessionName: string
    createdPlayersCount: number
  }> {
    if (!authStore.isRegistered || !authStore.user) {
      throw new Error('You must be signed in to transfer guest session data.')
    }
    const guestBundle = getGuestSessionBundle()
    if (!guestBundle) {
      throw new Error('No temporary guest session found to transfer.')
    }

    migrating.value = true
    try {
      const { migratedBundle, createdPlayersCount } = await migrateGuestSessionToAccount(
        authStore.user.uid,
        guestBundle,
      )
      clearGuestSessionBundle()
      authStore.refreshPendingGuestFlag()
      sessions.value.unshift(migratedBundle)
      activeSessionId.value = migratedBundle.session.id
      await playersStore.loadSavedPlayers()
      return {
        sessionName: migratedBundle.session.sessionName,
        createdPlayersCount,
      }
    } finally {
      migrating.value = false
    }
  }

  function clear() {
    sessions.value = []
    activeSessionId.value = null
    error.value = null
  }

  return {
    sessions,
    activeSessionId,
    activeBundle,
    pastSessions,
    openSessions,
    isCurrentUserOrganizer,
    loading,
    migrating,
    error,
    assertOrganizer,
    loadSessions,
    createSession,
    selectSession,
    updateLocalActiveBundle,
    pauseSession,
    resumeSession,
    endSession,
    updateSessionSettings,
    renameSessionPlayer,
    deleteSession,
    transferGuestDataToAccount,
    clear,
  }
})
