import { computed, ref } from 'vue'
import { defineStore } from 'pinia'
import {
  addPlayerToSession,
  assignNextMatchToCourt,
  autoFillOpenCourts,
  cancelActiveMatch,
  createMatchOnCourt,
  editMatchResult,
  getActiveMatches,
  getAvailablePlayers,
  getCompletedMatches,
  getOpenCourtNumbers,
  getPlayersInStack,
  movePlayerToCourtSlot,
  movePlayerToStack,
  nudgePlayerInStack,
  reactivatePlayer,
  recordMatchResult,
  removePlayerFromSession,
  reorderStackQueue,
  resetSessionMatchmaking,
  rotateMatchPartners,
  setPlayerInactive,
  switchTwoPlayers,
  undoLastMatchResult,
  type MatchmakingState,
} from '@/engines/matchmakingEngine'
import {
  commitEditMatchResult,
  commitMatchResultTransaction,
  commitResetSession,
  commitUndoMatchResult,
  persistNewMatch,
  syncMatchmakingBoardState,
} from '@/services/matchService'
import { saveSessionPlayersBatch } from '@/services/sessionService'
import { useAuthStore } from '@/stores/auth'
import { usePlayersStore } from '@/stores/players'
import { useSessionsStore } from '@/stores/sessions'
import type {
  MatchOutcomeInput,
  MatchRecord,
  SessionBundle,
  SessionPlayer,
  StackType,
} from '@/types'

export const useMatchmakingStore = defineStore('matchmaking', () => {
  const authStore = useAuthStore()
  const sessionsStore = useSessionsStore()
  const playersStore = usePlayersStore()

  // Tracks in-flight result submissions to prevent double-tap duplicate commits
  const submittingMatchIds = ref<Set<string>>(new Set())
  const busy = ref(false)

  const bundle = computed(() => sessionsStore.activeBundle)

  const engineState = computed<MatchmakingState | null>(() => {
    if (!bundle.value) return null
    return {
      sessionId: bundle.value.session.id,
      numberOfCourts: bundle.value.session.numberOfCourts,
      currentRound: bundle.value.session.currentRound,
      rules: bundle.value.session.rules,
      players: bundle.value.players,
      matches: bundle.value.matches,
      matchResults: bundle.value.matchResults,
    }
  })

  const playersById = computed<Record<string, SessionPlayer>>(() => {
    const map: Record<string, SessionPlayer> = {}
    for (const p of bundle.value?.players ?? []) {
      map[p.id] = p
    }
    return map
  })

  const activeMatches = computed<MatchRecord[]>(() =>
    bundle.value ? getActiveMatches(bundle.value.matches) : [],
  )

  const completedMatches = computed<MatchRecord[]>(() =>
    bundle.value
      ? getCompletedMatches(bundle.value.matches).sort((a, b) =>
          (b.completedAt ?? b.createdAt).localeCompare(a.completedAt ?? a.createdAt),
        )
      : [],
  )

  const availablePlayers = computed<SessionPlayer[]>(() =>
    bundle.value ? getAvailablePlayers(bundle.value.players, bundle.value.matches) : [],
  )

  const winnersStack = computed<SessionPlayer[]>(() =>
    bundle.value ? getPlayersInStack(bundle.value.players, bundle.value.matches, 'winners') : [],
  )

  const losersStack = computed<SessionPlayer[]>(() =>
    bundle.value ? getPlayersInStack(bundle.value.players, bundle.value.matches, 'losers') : [],
  )

  const waitingQueue = computed<SessionPlayer[]>(() =>
    bundle.value ? getPlayersInStack(bundle.value.players, bundle.value.matches, 'waiting') : [],
  )

  const inactivePlayers = computed<SessionPlayer[]>(() =>
    (bundle.value?.players ?? []).filter((p) => p.currentStatus === 'Inactive'),
  )

  const openCourtNumbers = computed<number[]>(() =>
    bundle.value
      ? getOpenCourtNumbers(bundle.value.session.numberOfCourts, bundle.value.matches)
      : [],
  )

  const canUndoLastResult = computed<boolean>(() => completedMatches.value.length > 0)

  function buildUpdatedBundle(nextState: MatchmakingState): SessionBundle {
    const current = bundle.value!
    return {
      session: {
        ...current.session,
        currentRound: nextState.currentRound,
        rules: nextState.rules,
      },
      players: nextState.players,
      matches: nextState.matches,
      matchResults: nextState.matchResults,
    }
  }

  function requireActiveOrganizerState(): MatchmakingState {
    sessionsStore.assertOrganizer()
    if (!engineState.value) {
      throw new Error('No active session available.')
    }
    return engineState.value
  }

  function requireNotPausedOrEnded(): void {
    const status = bundle.value?.session.status
    if (status === 'ended') {
      throw new Error('This session has ended. Resume it or start a new session.')
    }
    if (status === 'paused') {
      throw new Error('Matchmaking is currently paused. Resume the session to assign matches.')
    }
  }

  async function addPlayer(input: {
    name: string
    savedPlayerId?: string | null
    isGuestPlayer?: boolean
  }): Promise<SessionPlayer> {
    const state = requireActiveOrganizerState()
    const res = addPlayerToSession(state, input)
    if (res.error || !res.data) throw new Error(res.error || 'Could not add player.')

    const nextBundle = buildUpdatedBundle(res.state)
    sessionsStore.updateLocalActiveBundle(nextBundle)

    if (!authStore.isGuest && authStore.user) {
      await saveSessionPlayersBatch(authStore.user.uid, nextBundle.session.id, nextBundle.players)
    }
    return res.data
  }

  async function removePlayer(playerId: string): Promise<void> {
    const state = requireActiveOrganizerState()
    const res = removePlayerFromSession(state, playerId)
    if (res.error) throw new Error(res.error)

    const nextBundle = buildUpdatedBundle(res.state)
    sessionsStore.updateLocalActiveBundle(nextBundle)

    if (!authStore.isGuest && authStore.user) {
      await saveSessionPlayersBatch(
        authStore.user.uid,
        nextBundle.session.id,
        nextBundle.players,
        [playerId],
      )
    }
  }

  async function assignCourt(courtNumber: number): Promise<MatchRecord> {
    const state = requireActiveOrganizerState()
    requireNotPausedOrEnded()

    const res = assignNextMatchToCourt(state, courtNumber)
    if (res.error || !res.data) throw new Error(res.error || 'Unable to assign match.')

    const nextBundle = buildUpdatedBundle(res.state)
    sessionsStore.updateLocalActiveBundle(nextBundle)

    if (!authStore.isGuest && authStore.user) {
      await persistNewMatch(authStore.user.uid, nextBundle, res.data)
    }
    return res.data
  }

  async function createManualCourtMatch(
    courtNumber: number,
    teamA: [string, string],
    teamB: [string, string],
  ): Promise<MatchRecord> {
    const state = requireActiveOrganizerState()
    requireNotPausedOrEnded()

    const res = createMatchOnCourt(state, courtNumber, teamA, teamB)
    if (res.error || !res.data) throw new Error(res.error || 'Unable to create match.')

    const nextBundle = buildUpdatedBundle(res.state)
    sessionsStore.updateLocalActiveBundle(nextBundle)

    if (!authStore.isGuest && authStore.user) {
      await persistNewMatch(authStore.user.uid, nextBundle, res.data)
    }
    return res.data
  }

  async function fillAllOpenCourts(): Promise<MatchRecord[]> {
    const state = requireActiveOrganizerState()
    requireNotPausedOrEnded()

    const res = autoFillOpenCourts(state)
    if (res.error || !res.data) throw new Error(res.error || 'Unable to fill open courts.')

    const nextBundle = buildUpdatedBundle(res.state)
    sessionsStore.updateLocalActiveBundle(nextBundle)

    if (!authStore.isGuest && authStore.user) {
      await syncMatchmakingBoardState(authStore.user.uid, nextBundle)
    }
    return res.data
  }

  async function cancelMatch(matchId: string): Promise<void> {
    const state = requireActiveOrganizerState()
    const res = cancelActiveMatch(state, matchId)
    if (res.error) throw new Error(res.error)

    const nextBundle = buildUpdatedBundle(res.state)
    sessionsStore.updateLocalActiveBundle(nextBundle)

    if (!authStore.isGuest && authStore.user) {
      await syncMatchmakingBoardState(authStore.user.uid, nextBundle)
    }
  }

  async function submitMatchResult(
    matchId: string,
    outcome: MatchOutcomeInput,
  ): Promise<{ match: MatchRecord; autoAssignedNext: boolean }> {
    if (submittingMatchIds.value.has(matchId)) {
      throw new Error('Submitting result — please wait.')
    }

    const state = requireActiveOrganizerState()
    submittingMatchIds.value.add(matchId)
    busy.value = true

    try {
      const res = recordMatchResult(state, matchId, outcome)
      if (res.error || !res.data) {
        throw new Error(res.error || 'Failed to record match result.')
      }

      let finalState = res.state
      const completedMatch = res.data.match
      const newResults = res.data.results

      const nextBundle = buildUpdatedBundle(finalState)
      sessionsStore.updateLocalActiveBundle(nextBundle)

      // Update in-memory saved player lifetime stats
      for (const r of newResults) {
        const sp = nextBundle.players.find((p) => p.id === r.playerId)
        if (sp?.savedPlayerId) {
          playersStore.applyLocalStatDelta(
            sp.savedPlayerId,
            r.result === 'win' ? 1 : 0,
            r.result === 'loss' ? 1 : 0,
            1,
          )
        }
      }

      if (!authStore.isGuest && authStore.user) {
        await commitMatchResultTransaction(
          authStore.user.uid,
          nextBundle,
          completedMatch,
          newResults,
        )
      }

      // Optionally auto-fill the newly vacated court if configured in rules
      let autoAssignedNext = false
      if (
        finalState.rules.autoFillAfterResult &&
        bundle.value?.session.status === 'active' &&
        getAvailablePlayers(finalState.players, finalState.matches).length >= 4
      ) {
        const autoRes = assignNextMatchToCourt(finalState, completedMatch.courtNumber)
        if (!autoRes.error && autoRes.data) {
          finalState = autoRes.state
          const autoBundle = buildUpdatedBundle(finalState)
          sessionsStore.updateLocalActiveBundle(autoBundle)
          if (!authStore.isGuest && authStore.user) {
            await persistNewMatch(authStore.user.uid, autoBundle, autoRes.data)
          }
          autoAssignedNext = true
        }
      }

      return { match: completedMatch, autoAssignedNext }
    } finally {
      submittingMatchIds.value.delete(matchId)
      busy.value = false
    }
  }

  async function undoLastResult(): Promise<{ restoredToCourt: boolean; courtNumber: number }> {
    const state = requireActiveOrganizerState()
    const completed = completedMatches.value
    if (completed.length === 0) {
      throw new Error('No match results to undo.')
    }
    const targetMatchId = completed[0].id
    const removedResults = state.matchResults.filter((r) => r.matchId === targetMatchId)

    const res = undoLastMatchResult(state)
    if (res.error || !res.data) throw new Error(res.error || 'Could not undo match result.')

    const nextBundle = buildUpdatedBundle(res.state)
    sessionsStore.updateLocalActiveBundle(nextBundle)

    for (const r of removedResults) {
      const sp = nextBundle.players.find((p) => p.id === r.playerId)
      if (sp?.savedPlayerId) {
        playersStore.applyLocalStatDelta(
          sp.savedPlayerId,
          r.result === 'win' ? -1 : 0,
          r.result === 'loss' ? -1 : 0,
          -1,
        )
      }
    }

    if (!authStore.isGuest && authStore.user) {
      await commitUndoMatchResult(
        authStore.user.uid,
        nextBundle,
        res.data.undoneMatch,
        removedResults,
      )
    }

    return {
      restoredToCourt: res.data.restoredToCourt,
      courtNumber: res.data.undoneMatch.courtNumber,
    }
  }

  async function updateCompletedMatchResult(
    matchId: string,
    newOutcome: MatchOutcomeInput,
  ): Promise<MatchRecord> {
    const state = requireActiveOrganizerState()
    const oldResults = state.matchResults.filter((r) => r.matchId === matchId)

    const res = editMatchResult(state, matchId, newOutcome)
    if (res.error || !res.data) throw new Error(res.error || 'Could not update match result.')

    const nextBundle = buildUpdatedBundle(res.state)
    sessionsStore.updateLocalActiveBundle(nextBundle)

    // Adjust in-memory saved player deltas
    for (const newR of res.data.results) {
      const prevR = oldResults.find((r) => r.playerId === newR.playerId)
      const sp = nextBundle.players.find((p) => p.id === newR.playerId)
      if (sp?.savedPlayerId && prevR && prevR.result !== newR.result) {
        playersStore.applyLocalStatDelta(
          sp.savedPlayerId,
          newR.result === 'win' ? 1 : -1,
          newR.result === 'loss' ? 1 : -1,
          0,
        )
      }
    }

    if (!authStore.isGuest && authStore.user) {
      await commitEditMatchResult(
        authStore.user.uid,
        nextBundle,
        res.data.match,
        oldResults,
        res.data.results,
      )
    }

    return res.data.match
  }

  async function moveToStack(playerId: string, targetStack: StackType): Promise<void> {
    const state = requireActiveOrganizerState()
    const res = movePlayerToStack(state, playerId, targetStack)
    if (res.error) throw new Error(res.error)

    const nextBundle = buildUpdatedBundle(res.state)
    sessionsStore.updateLocalActiveBundle(nextBundle)
    if (!authStore.isGuest && authStore.user) {
      await syncMatchmakingBoardState(authStore.user.uid, nextBundle)
    }
  }

  async function switchPlayers(playerAId: string, playerBId: string): Promise<void> {
    const state = requireActiveOrganizerState()
    const res = switchTwoPlayers(state, playerAId, playerBId)
    if (res.error) throw new Error(res.error)

    const nextBundle = buildUpdatedBundle(res.state)
    sessionsStore.updateLocalActiveBundle(nextBundle)
    if (!authStore.isGuest && authStore.user) {
      await syncMatchmakingBoardState(authStore.user.uid, nextBundle)
    }
  }

  async function rotatePartners(matchId: string, swapWithTeamBIndex: 0 | 1 = 0): Promise<void> {
    const state = requireActiveOrganizerState()
    const res = rotateMatchPartners(state, matchId, swapWithTeamBIndex)
    if (res.error) throw new Error(res.error)

    const nextBundle = buildUpdatedBundle(res.state)
    sessionsStore.updateLocalActiveBundle(nextBundle)
    if (!authStore.isGuest && authStore.user) {
      await syncMatchmakingBoardState(authStore.user.uid, nextBundle)
    }
  }

  async function moveToCourtSlot(
    playerId: string,
    targetMatchId: string,
    targetTeam: 'A' | 'B',
    targetSlot: 0 | 1,
  ): Promise<void> {
    const state = requireActiveOrganizerState()
    const res = movePlayerToCourtSlot(state, playerId, targetMatchId, targetTeam, targetSlot)
    if (res.error) throw new Error(res.error)

    const nextBundle = buildUpdatedBundle(res.state)
    sessionsStore.updateLocalActiveBundle(nextBundle)
    if (!authStore.isGuest && authStore.user) {
      await syncMatchmakingBoardState(authStore.user.uid, nextBundle)
    }
  }

  async function reorderStack(stack: StackType, orderedIds: string[]): Promise<void> {
    const state = requireActiveOrganizerState()
    const res = reorderStackQueue(state, stack, orderedIds)
    if (res.error) throw new Error(res.error)

    const nextBundle = buildUpdatedBundle(res.state)
    sessionsStore.updateLocalActiveBundle(nextBundle)
    if (!authStore.isGuest && authStore.user) {
      await syncMatchmakingBoardState(authStore.user.uid, nextBundle)
    }
  }

  async function nudgePlayer(playerId: string, direction: 'up' | 'down'): Promise<void> {
    const state = requireActiveOrganizerState()
    const res = nudgePlayerInStack(state, playerId, direction)
    if (res.error) throw new Error(res.error)

    const nextBundle = buildUpdatedBundle(res.state)
    sessionsStore.updateLocalActiveBundle(nextBundle)
    if (!authStore.isGuest && authStore.user) {
      await syncMatchmakingBoardState(authStore.user.uid, nextBundle)
    }
  }

  async function deactivatePlayer(playerId: string): Promise<void> {
    const state = requireActiveOrganizerState()
    const res = setPlayerInactive(state, playerId)
    if (res.error) throw new Error(res.error)

    const nextBundle = buildUpdatedBundle(res.state)
    sessionsStore.updateLocalActiveBundle(nextBundle)
    if (!authStore.isGuest && authStore.user) {
      await syncMatchmakingBoardState(authStore.user.uid, nextBundle)
    }
  }

  async function activatePlayer(playerId: string): Promise<void> {
    const state = requireActiveOrganizerState()
    const res = reactivatePlayer(state, playerId)
    if (res.error) throw new Error(res.error)

    const nextBundle = buildUpdatedBundle(res.state)
    sessionsStore.updateLocalActiveBundle(nextBundle)
    if (!authStore.isGuest && authStore.user) {
      await syncMatchmakingBoardState(authStore.user.uid, nextBundle)
    }
  }

  async function resetSession(): Promise<void> {
    const state = requireActiveOrganizerState()
    const resetState = resetSessionMatchmaking(state)
    const nextBundle: SessionBundle = {
      ...buildUpdatedBundle(resetState),
      session: {
        ...bundle.value!.session,
        currentRound: 1,
        status: 'active',
        endedAt: null,
      },
    }
    sessionsStore.updateLocalActiveBundle(nextBundle)
    if (!authStore.isGuest && authStore.user) {
      await commitResetSession(authStore.user.uid, nextBundle)
    }
  }

  return {
    bundle,
    playersById,
    activeMatches,
    completedMatches,
    availablePlayers,
    winnersStack,
    losersStack,
    waitingQueue,
    inactivePlayers,
    openCourtNumbers,
    canUndoLastResult,
    submittingMatchIds,
    busy,
    addPlayer,
    removePlayer,
    assignCourt,
    createManualCourtMatch,
    fillAllOpenCourts,
    cancelMatch,
    submitMatchResult,
    undoLastResult,
    updateCompletedMatchResult,
    moveToStack,
    switchPlayers,
    rotatePartners,
    moveToCourtSlot,
    reorderStack,
    nudgePlayer,
    deactivatePlayer,
    activatePlayer,
    resetSession,
  }
})
