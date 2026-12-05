import { describe, expect, it } from 'vitest'
import {
  addPlayerToSession,
  assignNextMatchToCourt,
  autoFillOpenCourts,
  cancelActiveMatch,
  editMatchResult,
  getAvailablePlayers,
  getPlayersInStack,
  movePlayerToStack,
  nudgePlayerInStack,
  recordMatchResult,
  resetSessionMatchmaking,
  rotateMatchPartners,
  setPlayerInactive,
  switchTwoPlayers,
  undoLastMatchResult,
  type MatchmakingState,
} from './matchmakingEngine'
import { DEFAULT_STACKING_RULES } from '@/types'

function createBaseState(playerCount = 8, numberOfCourts = 2): MatchmakingState {
  let state: MatchmakingState = {
    sessionId: 'session_test',
    numberOfCourts,
    currentRound: 1,
    rules: { ...DEFAULT_STACKING_RULES },
    players: [],
    matches: [],
    matchResults: [],
  }

  for (let i = 1; i <= playerCount; i++) {
    const res = addPlayerToSession(state, { id: `p${i}`, name: `Player ${i}` })
    state = res.state
  }
  return state
}

describe('matchmakingEngine', () => {
  it('refuses to create a match when fewer than 4 available players exist', () => {
    const state = createBaseState(3, 1)
    const res = assignNextMatchToCourt(state, 1)
    expect(res.error).toBeDefined()
    expect(res.data).toBeUndefined()
    expect(res.state.matches).toHaveLength(0)
  })

  it('auto-fills multiple courts without assigning any player twice', () => {
    const state = createBaseState(10, 3)
    const res = autoFillOpenCourts(state)
    expect(res.error).toBeUndefined()
    // 10 players can only fill 2 courts (8 players), leaving 2 waiting
    expect(res.data).toHaveLength(2)

    const assignedIds = res.state.matches.flatMap((m) => [
      ...m.teamAPlayerIds,
      ...m.teamBPlayerIds,
    ])
    expect(new Set(assignedIds).size).toBe(8)
    expect(getAvailablePlayers(res.state.players, res.state.matches)).toHaveLength(2)
  })

  it('applies WIN-WIN and LOSE-LOSE rules and keeps winners paired by default', () => {
    let state = createBaseState(8, 2)
    const fill = autoFillOpenCourts(state)
    state = fill.state

    const court1Match = state.matches.find((m) => m.courtNumber === 1)!
    const [a1, a2] = court1Match.teamAPlayerIds
    const [b1, b2] = court1Match.teamBPlayerIds

    const res = recordMatchResult(state, court1Match.id, { type: 'team_a' })
    expect(res.error).toBeUndefined()
    state = res.state

    const pA1 = state.players.find((p) => p.id === a1)!
    const pA2 = state.players.find((p) => p.id === a2)!
    const pB1 = state.players.find((p) => p.id === b1)!
    const pB2 = state.players.find((p) => p.id === b2)!

    expect(pA1.wins).toBe(1)
    expect(pA1.totalGames).toBe(1)
    expect(pA1.currentStack).toBe('winners')
    expect(pA1.currentStatus).toBe('Winners')
    expect(pA1.partnerGroupId).toBeTruthy()
    expect(pA1.partnerGroupId).toBe(pA2.partnerGroupId)

    expect(pB1.losses).toBe(1)
    expect(pB1.totalGames).toBe(1)
    expect(pB1.currentStack).toBe('losers')
    expect(pB1.currentStatus).toBe('Losers')
    expect(pB2.currentStack).toBe('losers')

    expect(state.matchResults).toHaveLength(4)

    // Prevent duplicate result submission
    const dup = recordMatchResult(state, court1Match.id, { type: 'team_b' })
    expect(dup.error).toMatch(/already been recorded/i)
  })

  it('supports MIXED RESULTS by separating individual winners and losers into respective stacks', () => {
    let state = createBaseState(4, 1)
    state = assignNextMatchToCourt(state, 1).state
    const match = state.matches[0]
    const [a1, a2] = match.teamAPlayerIds
    const [b1, b2] = match.teamBPlayerIds

    const res = recordMatchResult(state, match.id, {
      type: 'mixed',
      outcomes: {
        [a1]: 'win',
        [a2]: 'loss',
        [b1]: 'win',
        [b2]: 'loss',
      },
    })

    expect(res.error).toBeUndefined()
    state = res.state

    expect(state.matches[0].winner).toBe('mixed')
    expect(state.players.find((p) => p.id === a1)!.currentStack).toBe('winners')
    expect(state.players.find((p) => p.id === b1)!.currentStack).toBe('winners')
    expect(state.players.find((p) => p.id === a2)!.currentStack).toBe('losers')
    expect(state.players.find((p) => p.id === b2)!.currentStack).toBe('losers')
    // Mixed winners should not share a team partnerGroupId
    expect(state.players.find((p) => p.id === a1)!.partnerGroupId).toBeNull()
  })

  it('keeps winning partners together when reassigning them to a new match', () => {
    let state = createBaseState(8, 2)
    state = autoFillOpenCourts(state).state

    // Finish both courts: Team A wins on both -> 4 winners (2 pairs) and 4 losers
    const m1 = state.matches[0]
    const m2 = state.matches[1]
    state = recordMatchResult(state, m1.id, { type: 'team_a' }).state
    state = recordMatchResult(state, m2.id, { type: 'team_a' }).state

    // Next match on Court 1 should pit Winners Pair 1 vs Winners Pair 2
    const nextMatchRes = assignNextMatchToCourt(state, 1)
    expect(nextMatchRes.error).toBeUndefined()
    const nextMatch = nextMatchRes.data!

    expect(nextMatch.teamAPlayerIds).toEqual(m1.teamAPlayerIds)
    expect(nextMatch.teamBPlayerIds).toEqual(m2.teamAPlayerIds)
  })

  it('safely undoes the last match result and restores the court & stats', () => {
    let state = createBaseState(4, 1)
    state = assignNextMatchToCourt(state, 1).state
    const matchId = state.matches[0].id

    state = recordMatchResult(state, matchId, { type: 'team_b' }).state
    expect(state.matchResults).toHaveLength(4)

    const undoRes = undoLastMatchResult(state)
    expect(undoRes.error).toBeUndefined()
    expect(undoRes.data?.restoredToCourt).toBe(true)

    state = undoRes.state
    expect(state.matches[0].status).toBe('in_progress')
    expect(state.matchResults).toHaveLength(0)
    expect(state.players.every((p) => p.wins === 0 && p.losses === 0 && p.totalGames === 0)).toBe(true)
    expect(state.players.every((p) => p.currentStatus === 'Playing')).toBe(true)
  })

  it('edits an already-completed match result and updates player stat deltas accurately', () => {
    let state = createBaseState(4, 1)
    state = assignNextMatchToCourt(state, 1).state
    const match = state.matches[0]
    const [a1, a2] = match.teamAPlayerIds
    const [b1, b2] = match.teamBPlayerIds

    state = recordMatchResult(state, match.id, { type: 'team_a' }).state
    expect(state.players.find((p) => p.id === a1)!.wins).toBe(1)
    expect(state.players.find((p) => p.id === b1)!.losses).toBe(1)

    const editRes = editMatchResult(state, match.id, { type: 'team_b' })
    expect(editRes.error).toBeUndefined()
    state = editRes.state

    expect(state.matches[0].winner).toBe('team_b')
    expect(state.players.find((p) => p.id === a1)!.wins).toBe(0)
    expect(state.players.find((p) => p.id === a1)!.losses).toBe(1)
    expect(state.players.find((p) => p.id === a1)!.totalGames).toBe(1)
    expect(state.players.find((p) => p.id === a2)!.currentStack).toBe('losers')

    expect(state.players.find((p) => p.id === b1)!.wins).toBe(1)
    expect(state.players.find((p) => p.id === b1)!.losses).toBe(0)
    expect(state.players.find((p) => p.id === b2)!.currentStack).toBe('winners')
  })

  it('allows manual player switching between court and waiting stack, partner rotation, and queue reordering', () => {
    let state = createBaseState(6, 1)
    state = assignNextMatchToCourt(state, 1).state

    // Switch p1 (on court) with p5 (waiting)
    const sw = switchTwoPlayers(state, 'p1', 'p5')
    expect(sw.error).toBeUndefined()
    state = sw.state

    expect(state.matches[0].teamAPlayerIds).toContain('p5')
    expect(state.players.find((p) => p.id === 'p5')!.currentStatus).toBe('Playing')
    expect(state.players.find((p) => p.id === 'p1')!.currentStatus).toBe('Waiting')

    // Rotate partners on Court 1
    const oldA2 = state.matches[0].teamAPlayerIds[1]
    const oldB1 = state.matches[0].teamBPlayerIds[0]
    state = rotateMatchPartners(state, state.matches[0].id, 0).state
    expect(state.matches[0].teamAPlayerIds[1]).toBe(oldB1)
    expect(state.matches[0].teamBPlayerIds[0]).toBe(oldA2)

    // Move waiting player p6 to winners stack
    state = movePlayerToStack(state, 'p6', 'winners').state
    expect(state.players.find((p) => p.id === 'p6')!.currentStack).toBe('winners')

    // Nudge & deactivate & cancel & reset
    state = movePlayerToStack(state, 'p1', 'winners').state
    const beforeOrder = getPlayersInStack(state.players, state.matches, 'winners').map((p) => p.id)
    state = nudgePlayerInStack(state, beforeOrder[1], 'up').state
    const afterOrder = getPlayersInStack(state.players, state.matches, 'winners').map((p) => p.id)
    expect(afterOrder[0]).toBe(beforeOrder[1])

    state = setPlayerInactive(state, 'p1').state
    expect(state.players.find((p) => p.id === 'p1')!.currentStatus).toBe('Inactive')

    state = cancelActiveMatch(state, state.matches[0].id).state
    expect(state.matches[0].status).toBe('cancelled')

    state = resetSessionMatchmaking(state)
    expect(state.matches).toHaveLength(0)
    expect(state.currentRound).toBe(1)
  })
})
