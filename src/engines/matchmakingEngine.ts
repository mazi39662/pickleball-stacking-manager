import type {
  MatchOutcomeInput,
  MatchRecord,
  MatchResultRecord,
  PlayerMatchOutcome,
  PlayerStateSnapshot,
  PlayerStatus,
  SessionPlayer,
  StackingRules,
  StackType,
} from '@/types'
import { DEFAULT_STACKING_RULES } from '@/types'
import { generateId } from '@/utils/stats'

export interface MatchmakingState {
  sessionId: string
  numberOfCourts: number
  currentRound: number
  rules: StackingRules
  players: SessionPlayer[]
  matches: MatchRecord[]
  matchResults: MatchResultRecord[]
}

export interface EngineActionResult<T = void> {
  state: MatchmakingState
  data?: T
  error?: string
}

/**
 * Pure deep-clone helper to guarantee immutability of engine operations.
 */
function cloneState(state: MatchmakingState): MatchmakingState {
  return {
    sessionId: state.sessionId,
    numberOfCourts: state.numberOfCourts,
    currentRound: state.currentRound,
    rules: { ...state.rules },
    players: state.players.map((p) => ({ ...p })),
    matches: state.matches.map((m) => ({
      ...m,
      teamAPlayerIds: [...m.teamAPlayerIds] as [string, string],
      teamBPlayerIds: [...m.teamBPlayerIds] as [string, string],
      playerOutcomes: m.playerOutcomes ? { ...m.playerOutcomes } : undefined,
      previousPlayerStates: m.previousPlayerStates
        ? m.previousPlayerStates.map((s) => ({ ...s }))
        : undefined,
    })),
    matchResults: state.matchResults.map((r) => ({ ...r })),
  }
}

export function getActiveMatches(matches: MatchRecord[]): MatchRecord[] {
  return matches.filter((m) => m.status === 'in_progress')
}

export function getCompletedMatches(matches: MatchRecord[]): MatchRecord[] {
  return matches.filter((m) => m.status === 'completed')
}

export function getActivePlayerIds(matches: MatchRecord[]): Set<string> {
  const activeIds = new Set<string>()
  for (const match of matches) {
    if (match.status === 'in_progress') {
      activeIds.add(match.teamAPlayerIds[0])
      activeIds.add(match.teamAPlayerIds[1])
      activeIds.add(match.teamBPlayerIds[0])
      activeIds.add(match.teamBPlayerIds[1])
    }
  }
  return activeIds
}

export function getAvailablePlayers(
  players: SessionPlayer[],
  matches: MatchRecord[],
): SessionPlayer[] {
  const activeIds = getActivePlayerIds(matches)
  return players
    .filter((p) => p.currentStatus !== 'Inactive' && !activeIds.has(p.id))
    .sort((a, b) => a.queuePosition - b.queuePosition)
}

export function getPlayersInStack(
  players: SessionPlayer[],
  matches: MatchRecord[],
  stack: StackType,
): SessionPlayer[] {
  return getAvailablePlayers(players, matches).filter((p) => p.currentStack === stack)
}

export function getOpenCourtNumbers(numberOfCourts: number, matches: MatchRecord[]): number[] {
  const occupied = new Set(
    matches.filter((m) => m.status === 'in_progress').map((m) => m.courtNumber),
  )
  const open: number[] = []
  for (let c = 1; c <= numberOfCourts; c++) {
    if (!occupied.has(c)) {
      open.push(c)
    }
  }
  return open
}

export function getNextQueuePosition(players: SessionPlayer[]): number {
  if (players.length === 0) return 1
  return Math.max(...players.map((p) => p.queuePosition)) + 1
}

export function stackToDefaultStatus(stack: StackType): PlayerStatus {
  switch (stack) {
    case 'winners':
      return 'Winners'
    case 'losers':
      return 'Losers'
    case 'waiting':
    default:
      return 'Waiting'
  }
}

/**
 * Selects 4 available players and forms Team A (2) vs Team B (2)
 * respecting the configured stacking rules and partner groups.
 */
export function selectNextFourPlayers(
  availablePlayers: SessionPlayer[],
  rules: StackingRules = DEFAULT_STACKING_RULES,
): { teamA: [SessionPlayer, SessionPlayer]; teamB: [SessionPlayer, SessionPlayer] } | null {
  if (availablePlayers.length < 4) return null

  const byStack: Record<StackType, SessionPlayer[]> = {
    waiting: [],
    winners: [],
    losers: [],
  }

  for (const player of availablePlayers) {
    byStack[player.currentStack].push(player)
  }

  let selected: SessionPlayer[] = []

  if (rules.strategy === 'fifo') {
    selected = pickFourRespectingPairs(availablePlayers, rules)
  } else if (rules.strategy === 'winners-priority') {
    const order: StackType[] = ['winners', 'waiting', 'losers']
    const fullStack = order.find((s) => byStack[s].length >= 4)
    if (fullStack) {
      selected = pickFourRespectingPairs(byStack[fullStack], rules)
    } else {
      const orderedPool = [...byStack.winners, ...byStack.waiting, ...byStack.losers]
      selected = pickFourRespectingPairs(orderedPool, rules)
    }
  } else {
    // 'standard-stack' (default):
    // Prefer a full pod of 4 in waiting -> winners -> losers (so winners face winners
    // and losers face losers when 4 accumulate, while fresh waiting players never starve).
    // If multiple stacks have >= 4, pick the stack whose earliest player waited longest,
    // with waiting getting a slight priority tie-breaker.
    const candidateStacks: StackType[] = ['waiting', 'winners', 'losers'].filter(
      (s) => byStack[s as StackType].length >= 4,
    ) as StackType[]

    if (candidateStacks.length > 0) {
      candidateStacks.sort((a, b) => {
        const posA = byStack[a][0]?.queuePosition ?? Number.MAX_SAFE_INTEGER
        const posB = byStack[b][0]?.queuePosition ?? Number.MAX_SAFE_INTEGER
        if (posA !== posB) return posA - posB
        const rank: Record<StackType, number> = { waiting: 0, winners: 1, losers: 2 }
        return rank[a] - rank[b]
      })
      selected = pickFourRespectingPairs(byStack[candidateStacks[0]], rules)
    } else {
      // No single stack has 4 players; pull across stacks in queuePosition order
      selected = pickFourRespectingPairs(availablePlayers, rules)
    }
  }

  if (selected.length < 4) return null

  return formTeamsFromFour(selected, rules)
}

/**
 * Picks 4 players from an ordered candidate pool. If keeping winners/losers together
 * is enabled and picking a player would split an active partner pair (when room allows),
 * pulls their partner right alongside them.
 */
function pickFourRespectingPairs(
  pool: SessionPlayer[],
  rules: StackingRules,
): SessionPlayer[] {
  const picked: SessionPlayer[] = []
  const pickedIds = new Set<string>()

  const shouldKeepPair = (player: SessionPlayer): boolean => {
    if (!player.partnerGroupId) return false
    if (player.currentStack === 'winners' && rules.keepWinnersTogether) return true
    if (player.currentStack === 'losers' && rules.keepLosersTogether) return true
    return false
  }

  for (const player of pool) {
    if (picked.length >= 4) break
    if (pickedIds.has(player.id)) continue

    if (shouldKeepPair(player)) {
      const partner = pool.find(
        (p) =>
          p.id !== player.id &&
          !pickedIds.has(p.id) &&
          p.partnerGroupId === player.partnerGroupId,
      )
      if (partner && picked.length <= 2) {
        picked.push(player, partner)
        pickedIds.add(player.id)
        pickedIds.add(partner.id)
        continue
      }
    }

    picked.push(player)
    pickedIds.add(player.id)
  }

  // Fallback fill if skipping left fewer than 4
  if (picked.length < 4) {
    for (const player of pool) {
      if (picked.length >= 4) break
      if (!pickedIds.has(player.id)) {
        picked.push(player)
        pickedIds.add(player.id)
      }
    }
  }

  return picked
}

/**
 * Arranges 4 selected players into Team A and Team B while keeping partner pairs
 * on the same team whenever rules call for it.
 */
function formTeamsFromFour(
  four: SessionPlayer[],
  rules: StackingRules,
): { teamA: [SessionPlayer, SessionPlayer]; teamB: [SessionPlayer, SessionPlayer] } {
  const shouldKeep = (p: SessionPlayer) =>
    Boolean(p.partnerGroupId) &&
    ((p.currentStack === 'winners' && rules.keepWinnersTogether) ||
      (p.currentStack === 'losers' && rules.keepLosersTogether))

  // Group players by active partnerGroupId
  const pairs: SessionPlayer[][] = []
  const singles: SessionPlayer[] = []
  const used = new Set<string>()

  for (let i = 0; i < four.length; i++) {
    const p = four[i]
    if (used.has(p.id)) continue
    if (shouldKeep(p)) {
      const partner = four.find(
        (other, idx) => idx > i && !used.has(other.id) && other.partnerGroupId === p.partnerGroupId,
      )
      if (partner) {
        pairs.push([p, partner])
        used.add(p.id)
        used.add(partner.id)
        continue
      }
    }
    singles.push(p)
    used.add(p.id)
  }

  if (pairs.length === 2) {
    return {
      teamA: [pairs[0][0], pairs[0][1]],
      teamB: [pairs[1][0], pairs[1][1]],
    }
  }

  if (pairs.length === 1 && singles.length === 2) {
    return {
      teamA: [pairs[0][0], pairs[0][1]],
      teamB: [singles[0], singles[1]],
    }
  }

  // No locked pairs: pair [0, 1] vs [2, 3]
  return {
    teamA: [four[0], four[1]],
    teamB: [four[2], four[3]],
  }
}

/**
 * Assigns the next automatic match to a specific open court.
 */
export function assignNextMatchToCourt(
  state: MatchmakingState,
  courtNumber: number,
  nowIso = new Date().toISOString(),
): EngineActionResult<MatchRecord> {
  if (courtNumber < 1 || courtNumber > state.numberOfCourts) {
    return { state, error: `Court ${courtNumber} does not exist in this session.` }
  }

  const alreadyOccupied = state.matches.some(
    (m) => m.status === 'in_progress' && m.courtNumber === courtNumber,
  )
  if (alreadyOccupied) {
    return { state, error: `Court ${courtNumber} already has an active match.` }
  }

  const available = getAvailablePlayers(state.players, state.matches)
  if (available.length < 4) {
    return {
      state,
      error: `Not enough available players to start a match (need 4, have ${available.length}).`,
    }
  }

  const pairing = selectNextFourPlayers(available, state.rules)
  if (!pairing) {
    return { state, error: 'Unable to form a valid 4-player match.' }
  }

  return createMatchOnCourt(
    state,
    courtNumber,
    [pairing.teamA[0].id, pairing.teamA[1].id],
    [pairing.teamB[0].id, pairing.teamB[1].id],
    nowIso,
  )
}

/**
 * Creates a match on a specific court with explicit Team A & Team B player IDs.
 * Enforces that no player is already on an active court and all 4 IDs are unique & active.
 */
export function createMatchOnCourt(
  state: MatchmakingState,
  courtNumber: number,
  teamAPlayerIds: [string, string],
  teamBPlayerIds: [string, string],
  nowIso = new Date().toISOString(),
): EngineActionResult<MatchRecord> {
  if (courtNumber < 1 || courtNumber > state.numberOfCourts) {
    return { state, error: `Invalid court number: ${courtNumber}.` }
  }

  const occupied = state.matches.some(
    (m) => m.status === 'in_progress' && m.courtNumber === courtNumber,
  )
  if (occupied) {
    return { state, error: `Court ${courtNumber} is already occupied.` }
  }

  const allFourIds = [...teamAPlayerIds, ...teamBPlayerIds]
  if (new Set(allFourIds).size !== 4) {
    return { state, error: 'A match requires 4 distinct players.' }
  }

  const activeIds = getActivePlayerIds(state.matches)
  const playerMap = new Map(state.players.map((p) => [p.id, p]))

  for (const id of allFourIds) {
    const player = playerMap.get(id)
    if (!player) {
      return { state, error: 'One or more selected players were not found in this session.' }
    }
    if (player.currentStatus === 'Inactive') {
      return { state, error: `${player.name} is inactive and cannot be assigned to a court.` }
    }
    if (activeIds.has(id)) {
      return { state, error: `${player.name} is already playing on another court.` }
    }
  }

  const next = cloneState(state)
  const roundNumber = Math.max(1, next.currentRound)
  const previousPlayerStates: PlayerStateSnapshot[] = allFourIds.map((id) => {
    const p = next.players.find((pl) => pl.id === id)!
    return {
      playerId: p.id,
      wins: p.wins,
      losses: p.losses,
      totalGames: p.totalGames,
      currentStack: p.currentStack,
      currentStatus: p.currentStatus,
      queuePosition: p.queuePosition,
      partnerGroupId: p.partnerGroupId ?? null,
    }
  })

  for (const id of allFourIds) {
    const p = next.players.find((pl) => pl.id === id)!
    p.currentStatus = 'Playing'
  }

  const newMatch: MatchRecord = {
    id: generateId('match'),
    sessionId: next.sessionId,
    courtNumber,
    roundNumber,
    teamAPlayerIds: [...teamAPlayerIds] as [string, string],
    teamBPlayerIds: [...teamBPlayerIds] as [string, string],
    winner: null,
    status: 'in_progress',
    createdAt: nowIso,
    completedAt: null,
    previousPlayerStates,
  }

  next.matches.push(newMatch)
  return { state: next, data: newMatch }
}

/**
 * Automatically fills every open court while at least 4 available players remain.
 */
export function autoFillOpenCourts(
  state: MatchmakingState,
  nowIso = new Date().toISOString(),
): EngineActionResult<MatchRecord[]> {
  let current = state
  const createdMatches: MatchRecord[] = []
  const openCourts = getOpenCourtNumbers(current.numberOfCourts, current.matches)

  for (const courtNum of openCourts) {
    const available = getAvailablePlayers(current.players, current.matches)
    if (available.length < 4) break

    const res = assignNextMatchToCourt(current, courtNum, nowIso)
    if (res.error || !res.data) break
    current = res.state
    createdMatches.push(res.data)
  }

  if (createdMatches.length === 0) {
    const open = getOpenCourtNumbers(state.numberOfCourts, state.matches)
    if (open.length === 0) {
      return { state, data: [], error: 'All courts already have active matches.' }
    }
    const avail = getAvailablePlayers(state.players, state.matches).length
    return {
      state,
      data: [],
      error: `Not enough waiting players to fill a court (need 4, have ${avail}).`,
    }
  }

  return { state: current, data: createdMatches }
}

/**
 * Cancels an active match and returns all 4 players to their prior stack/status without changing stats.
 */
export function cancelActiveMatch(
  state: MatchmakingState,
  matchId: string,
): EngineActionResult<MatchRecord> {
  const match = state.matches.find((m) => m.id === matchId)
  if (!match) {
    return { state, error: 'Match not found.' }
  }
  if (match.status !== 'in_progress') {
    return { state, error: 'Only active matches can be cancelled.' }
  }

  const next = cloneState(state)
  const target = next.matches.find((m) => m.id === matchId)!
  target.status = 'cancelled'

  const allFour = [...target.teamAPlayerIds, ...target.teamBPlayerIds]
  for (const id of allFour) {
    const p = next.players.find((pl) => pl.id === id)
    if (!p) continue
    const snap = target.previousPlayerStates?.find((s) => s.playerId === id)
    if (snap) {
      p.currentStack = snap.currentStack
      p.currentStatus = snap.currentStatus === 'Playing' ? stackToDefaultStatus(snap.currentStack) : snap.currentStatus
      p.queuePosition = snap.queuePosition
      p.partnerGroupId = snap.partnerGroupId ?? null
    } else {
      p.currentStatus = stackToDefaultStatus(p.currentStack)
    }
  }

  return { state: next, data: target }
}

/**
 * Resolves per-player outcomes from a MatchOutcomeInput.
 */
function resolvePlayerOutcomes(
  match: MatchRecord,
  outcome: MatchOutcomeInput,
  rules: StackingRules,
): { outcomes: Record<string, PlayerMatchOutcome>; winner: 'team_a' | 'team_b' | 'mixed' } | { error: string } {
  const [a1, a2] = match.teamAPlayerIds
  const [b1, b2] = match.teamBPlayerIds
  const allFour = [a1, a2, b1, b2]

  if (outcome.type === 'team_a') {
    return {
      winner: 'team_a',
      outcomes: { [a1]: 'win', [a2]: 'win', [b1]: 'loss', [b2]: 'loss' },
    }
  }
  if (outcome.type === 'team_b') {
    return {
      winner: 'team_b',
      outcomes: { [a1]: 'loss', [a2]: 'loss', [b1]: 'win', [b2]: 'win' },
    }
  }

  if (!rules.allowMixedResults) {
    return { error: 'Mixed individual results are disabled in session stacking rules.' }
  }

  const outcomes: Record<string, PlayerMatchOutcome> = {}
  for (const id of allFour) {
    const val = outcome.outcomes[id]
    if (val !== 'win' && val !== 'loss') {
      return { error: 'Every player in the match must have a win or loss outcome.' }
    }
    outcomes[id] = val
  }

  const teamAWonBoth = outcomes[a1] === 'win' && outcomes[a2] === 'win' && outcomes[b1] === 'loss' && outcomes[b2] === 'loss'
  const teamBWonBoth = outcomes[b1] === 'win' && outcomes[b2] === 'win' && outcomes[a1] === 'loss' && outcomes[a2] === 'loss'
  const winner = teamAWonBoth ? 'team_a' : teamBWonBoth ? 'team_b' : 'mixed'

  return { winner, outcomes }
}

/**
 * Records a completed match result:
 * - Guards against duplicate result submission (must be 'in_progress')
 * - Updates wins, losses, totalGames
 * - Applies WIN-WIN / LOSE-LOSE / MIXED stacking rules
 * - Creates MatchResultRecord entries for each player
 * - Increments round number when appropriate
 */
export function recordMatchResult(
  state: MatchmakingState,
  matchId: string,
  outcome: MatchOutcomeInput,
  nowIso = new Date().toISOString(),
): EngineActionResult<{ match: MatchRecord; results: MatchResultRecord[] }> {
  const existing = state.matches.find((m) => m.id === matchId)
  if (!existing) {
    return { state, error: 'Match not found.' }
  }
  if (existing.status !== 'in_progress') {
    return { state, error: 'This match result has already been recorded.' }
  }

  const resolved = resolvePlayerOutcomes(existing, outcome, state.rules)
  if ('error' in resolved) {
    return { state, error: resolved.error }
  }

  const next = cloneState(state)
  const match = next.matches.find((m) => m.id === matchId)!
  const allFourIds = [...match.teamAPlayerIds, ...match.teamBPlayerIds]

  // Snapshot current state right before applying result so Undo is exact even after mid-match swaps
  match.previousPlayerStates = allFourIds.map((id) => {
    const p = next.players.find((pl) => pl.id === id)!
    return {
      playerId: p.id,
      wins: p.wins,
      losses: p.losses,
      totalGames: p.totalGames,
      currentStack: p.currentStack,
      currentStatus: p.currentStatus,
      queuePosition: p.queuePosition,
      partnerGroupId: p.partnerGroupId ?? null,
    }
  })

  const winnerIds = allFourIds.filter((id) => resolved.outcomes[id] === 'win')
  const loserIds = allFourIds.filter((id) => resolved.outcomes[id] === 'loss')

  // Partner group IDs: keep winning team together if WIN-WIN & rule enabled
  const isTeamWin = resolved.winner === 'team_a' || resolved.winner === 'team_b'
  const winnersPartnerGroupId =
    isTeamWin && next.rules.keepWinnersTogether && winnerIds.length === 2
      ? generateId('pair')
      : null
  const losersPartnerGroupId =
    isTeamWin && next.rules.keepLosersTogether && loserIds.length === 2
      ? generateId('pair')
      : null

  let nextPos = getNextQueuePosition(next.players)
  const createdResults: MatchResultRecord[] = []

  // Process winners first, then losers, placing them at the back of their respective stacks
  for (const id of winnerIds) {
    const p = next.players.find((pl) => pl.id === id)!
    p.wins += 1
    p.totalGames += 1
    p.currentStack = 'winners'
    p.currentStatus = 'Winners'
    p.queuePosition = nextPos++
    p.partnerGroupId = winnersPartnerGroupId

    createdResults.push({
      id: generateId('res'),
      matchId: match.id,
      sessionId: next.sessionId,
      playerId: p.id,
      playerName: p.name,
      result: 'win',
      createdAt: nowIso,
    })
  }

  for (const id of loserIds) {
    const p = next.players.find((pl) => pl.id === id)!
    p.losses += 1
    p.totalGames += 1
    p.currentStack = 'losers'
    p.currentStatus = 'Losers'
    p.queuePosition = nextPos++
    p.partnerGroupId = losersPartnerGroupId

    createdResults.push({
      id: generateId('res'),
      matchId: match.id,
      sessionId: next.sessionId,
      playerId: p.id,
      playerName: p.name,
      result: 'loss',
      createdAt: nowIso,
    })
  }

  match.winner = resolved.winner
  match.playerOutcomes = resolved.outcomes
  match.status = 'completed'
  match.completedAt = nowIso

  next.matchResults.push(...createdResults)

  // Advance round counter whenever completed matches cross a multiple of numberOfCourts
  const completedCount = next.matches.filter((m) => m.status === 'completed').length
  next.currentRound = Math.max(1, Math.floor(completedCount / Math.max(1, next.numberOfCourts)) + 1)

  return {
    state: next,
    data: { match, results: createdResults },
  }
}

/**
 * Safely undoes the most recently completed match result.
 * Restores player stats and restores the match back to 'in_progress' if its court & players are free.
 * If the court or players are already in a new active match, reverts the stats and marks the match cancelled
 * so no player ends up double-booked on two courts.
 */
export function undoLastMatchResult(
  state: MatchmakingState,
): EngineActionResult<{ undoneMatch: MatchRecord; restoredToCourt: boolean }> {
  const completed = state.matches
    .filter((m) => m.status === 'completed')
    .sort((a, b) => (b.completedAt ?? b.createdAt).localeCompare(a.completedAt ?? a.createdAt))

  if (completed.length === 0) {
    return { state, error: 'There are no completed match results to undo.' }
  }

  const targetMatch = completed[0]
  const next = cloneState(state)
  const match = next.matches.find((m) => m.id === targetMatch.id)!
  const allFourIds = [...match.teamAPlayerIds, ...match.teamBPlayerIds]

  const activeIds = getActivePlayerIds(next.matches)
  const courtOccupied = next.matches.some(
    (m) => m.status === 'in_progress' && m.courtNumber === match.courtNumber,
  )
  const anyPlayerCurrentlyPlaying = allFourIds.some((id) => activeIds.has(id))
  const canRestoreToCourt = !courtOccupied && !anyPlayerCurrentlyPlaying

  for (const id of allFourIds) {
    const p = next.players.find((pl) => pl.id === id)
    if (!p) continue

    const recordedOutcome = match.playerOutcomes?.[id]
    if (recordedOutcome === 'win') {
      p.wins = Math.max(0, p.wins - 1)
      p.totalGames = Math.max(0, p.totalGames - 1)
    } else if (recordedOutcome === 'loss') {
      p.losses = Math.max(0, p.losses - 1)
      p.totalGames = Math.max(0, p.totalGames - 1)
    }

    const snap = match.previousPlayerStates?.find((s) => s.playerId === id)
    if (canRestoreToCourt) {
      p.currentStatus = 'Playing'
      if (snap) {
        p.currentStack = snap.currentStack
        p.queuePosition = snap.queuePosition
        p.partnerGroupId = snap.partnerGroupId ?? null
      }
    } else if (!activeIds.has(id) && snap) {
      p.currentStack = snap.currentStack
      p.currentStatus = stackToDefaultStatus(snap.currentStack)
      p.queuePosition = snap.queuePosition
      p.partnerGroupId = snap.partnerGroupId ?? null
    }
  }

  // Remove associated matchResult records
  next.matchResults = next.matchResults.filter((r) => r.matchId !== match.id)

  if (canRestoreToCourt) {
    match.status = 'in_progress'
    match.winner = null
    match.playerOutcomes = undefined
    match.completedAt = null
  } else {
    match.status = 'cancelled'
    match.winner = null
    match.playerOutcomes = undefined
    match.completedAt = null
  }

  const remainingCompleted = next.matches.filter((m) => m.status === 'completed').length
  next.currentRound = Math.max(
    1,
    Math.floor(remainingCompleted / Math.max(1, next.numberOfCourts)) + 1,
  )

  return {
    state: next,
    data: { undoneMatch: match, restoredToCourt: canRestoreToCourt },
  }
}

/**
 * Edits the result of an already-completed match, safely updating stats deltas,
 * matchResults records, and current stacks (for players not currently playing another match).
 */
export function editMatchResult(
  state: MatchmakingState,
  matchId: string,
  newOutcome: MatchOutcomeInput,
  nowIso = new Date().toISOString(),
): EngineActionResult<{ match: MatchRecord; results: MatchResultRecord[] }> {
  const existing = state.matches.find((m) => m.id === matchId)
  if (!existing) {
    return { state, error: 'Match not found.' }
  }
  if (existing.status !== 'completed') {
    return { state, error: 'Only completed matches can be edited.' }
  }

  const resolved = resolvePlayerOutcomes(existing, newOutcome, state.rules)
  if ('error' in resolved) {
    return { state, error: resolved.error }
  }

  const next = cloneState(state)
  const match = next.matches.find((m) => m.id === matchId)!
  const activeIds = getActivePlayerIds(next.matches)
  const allFourIds = [...match.teamAPlayerIds, ...match.teamBPlayerIds]

  const isTeamWin = resolved.winner === 'team_a' || resolved.winner === 'team_b'
  const winnersPartnerGroupId =
    isTeamWin && next.rules.keepWinnersTogether ? generateId('pair') : null
  const losersPartnerGroupId =
    isTeamWin && next.rules.keepLosersTogether ? generateId('pair') : null

  for (const id of allFourIds) {
    const p = next.players.find((pl) => pl.id === id)
    if (!p) continue

    const oldResult = match.playerOutcomes?.[id]
    const newResult = resolved.outcomes[id]

    if (oldResult !== newResult) {
      if (oldResult === 'win') p.wins = Math.max(0, p.wins - 1)
      if (oldResult === 'loss') p.losses = Math.max(0, p.losses - 1)

      if (newResult === 'win') p.wins += 1
      if (newResult === 'loss') p.losses += 1
    }

    // Update stack/status if the player is not currently on a court or inactive
    if (!activeIds.has(id) && p.currentStatus !== 'Inactive') {
      p.currentStack = newResult === 'win' ? 'winners' : 'losers'
      p.currentStatus = newResult === 'win' ? 'Winners' : 'Losers'
      p.partnerGroupId = newResult === 'win' ? winnersPartnerGroupId : losersPartnerGroupId
    }
  }

  match.winner = resolved.winner
  match.playerOutcomes = resolved.outcomes

  // Replace matchResults for this match
  next.matchResults = next.matchResults.filter((r) => r.matchId !== match.id)
  const updatedResults: MatchResultRecord[] = allFourIds.map((id) => {
    const p = next.players.find((pl) => pl.id === id)
    return {
      id: generateId('res'),
      matchId: match.id,
      sessionId: next.sessionId,
      playerId: id,
      playerName: p?.name,
      result: resolved.outcomes[id],
      createdAt: nowIso,
    }
  })
  next.matchResults.push(...updatedResults)

  return {
    state: next,
    data: { match, results: updatedResults },
  }
}

/**
 * Moves a non-playing player to another stack (winners / losers / waiting) and updates their status.
 */
export function movePlayerToStack(
  state: MatchmakingState,
  playerId: string,
  targetStack: StackType,
): EngineActionResult<SessionPlayer> {
  const activeIds = getActivePlayerIds(state.matches)
  if (activeIds.has(playerId)) {
    return {
      state,
      error: 'Cannot move a player who is currently playing. Swap them off the court first.',
    }
  }

  const next = cloneState(state)
  const player = next.players.find((p) => p.id === playerId)
  if (!player) {
    return { state, error: 'Player not found.' }
  }

  player.currentStack = targetStack
  player.currentStatus = stackToDefaultStatus(targetStack)
  player.partnerGroupId = null
  player.queuePosition = getNextQueuePosition(next.players)

  return { state: next, data: player }
}

/**
 * Switches two players anywhere in the session:
 * - Stack <-> Stack (swaps stack, status, queuePosition, partnerGroupId)
 * - Stack <-> Court (waiting player enters the court; playing player moves to that stack/position)
 * - Court <-> Court (swaps court slots between two active courts or swaps teams on the same court)
 */
export function switchTwoPlayers(
  state: MatchmakingState,
  playerAId: string,
  playerBId: string,
): EngineActionResult {
  if (playerAId === playerBId) {
    return { state, error: 'Select two different players to switch.' }
  }

  const next = cloneState(state)
  const pA = next.players.find((p) => p.id === playerAId)
  const pB = next.players.find((p) => p.id === playerBId)

  if (!pA || !pB) {
    return { state, error: 'One or both players could not be found.' }
  }

  if (pA.currentStatus === 'Inactive' || pB.currentStatus === 'Inactive') {
    return { state, error: 'Cannot switch with an inactive player.' }
  }

  const findActiveSlot = (pid: string) => {
    for (const m of next.matches) {
      if (m.status !== 'in_progress') continue
      const idxA = m.teamAPlayerIds.indexOf(pid)
      if (idxA !== -1) return { match: m, team: 'A' as const, index: idxA as 0 | 1 }
      const idxB = m.teamBPlayerIds.indexOf(pid)
      if (idxB !== -1) return { match: m, team: 'B' as const, index: idxB as 0 | 1 }
    }
    return null
  }

  const slotA = findActiveSlot(playerAId)
  const slotB = findActiveSlot(playerBId)

  // Case 1: Both are on courts (same court or different courts)
  if (slotA && slotB) {
    if (slotA.team === 'A') slotA.match.teamAPlayerIds[slotA.index] = playerBId
    else slotA.match.teamBPlayerIds[slotA.index] = playerBId

    if (slotB.team === 'A') slotB.match.teamAPlayerIds[slotB.index] = playerAId
    else slotB.match.teamBPlayerIds[slotB.index] = playerAId

    return { state: next }
  }

  // Case 2: One is on court, the other is in a stack
  if (slotA && !slotB) {
    if (slotA.team === 'A') slotA.match.teamAPlayerIds[slotA.index] = playerBId
    else slotA.match.teamBPlayerIds[slotA.index] = playerBId

    pA.currentStack = pB.currentStack
    pA.currentStatus = stackToDefaultStatus(pB.currentStack)
    pA.queuePosition = pB.queuePosition
    pA.partnerGroupId = null

    pB.currentStatus = 'Playing'
    pB.partnerGroupId = null
    return { state: next }
  }

  if (!slotA && slotB) {
    if (slotB.team === 'A') slotB.match.teamAPlayerIds[slotB.index] = playerAId
    else slotB.match.teamBPlayerIds[slotB.index] = playerAId

    pB.currentStack = pA.currentStack
    pB.currentStatus = stackToDefaultStatus(pA.currentStack)
    pB.queuePosition = pA.queuePosition
    pB.partnerGroupId = null

    pA.currentStatus = 'Playing'
    pA.partnerGroupId = null
    return { state: next }
  }

  // Case 3: Both are in stacks
  const tmpStack = pA.currentStack
  const tmpStatus = pA.currentStatus
  const tmpPos = pA.queuePosition
  const tmpGroup = pA.partnerGroupId ?? null

  pA.currentStack = pB.currentStack
  pA.currentStatus = pB.currentStatus
  pA.queuePosition = pB.queuePosition
  pA.partnerGroupId = pB.partnerGroupId ?? null

  pB.currentStack = tmpStack
  pB.currentStatus = tmpStatus
  pB.queuePosition = tmpPos
  pB.partnerGroupId = tmpGroup

  return { state: next }
}

/**
 * Changes partners within an active match (rotates Team A[1] with Team B[0] or Team B[1]).
 */
export function rotateMatchPartners(
  state: MatchmakingState,
  matchId: string,
  swapWithTeamBIndex: 0 | 1 = 0,
): EngineActionResult<MatchRecord> {
  const next = cloneState(state)
  const match = next.matches.find((m) => m.id === matchId)
  if (!match || match.status !== 'in_progress') {
    return { state, error: 'Active match not found.' }
  }

  const temp = match.teamAPlayerIds[1]
  match.teamAPlayerIds[1] = match.teamBPlayerIds[swapWithTeamBIndex]
  match.teamBPlayerIds[swapWithTeamBIndex] = temp

  return { state: next, data: match }
}

/**
 * Moves a player onto a specific slot of an active match (swapping with the existing occupant).
 */
export function movePlayerToCourtSlot(
  state: MatchmakingState,
  playerId: string,
  targetMatchId: string,
  targetTeam: 'A' | 'B',
  targetSlot: 0 | 1,
): EngineActionResult {
  const match = state.matches.find((m) => m.id === targetMatchId && m.status === 'in_progress')
  if (!match) {
    return { state, error: 'Target active match not found.' }
  }

  const occupantId =
    targetTeam === 'A' ? match.teamAPlayerIds[targetSlot] : match.teamBPlayerIds[targetSlot]

  if (occupantId === playerId) {
    return { state }
  }

  return switchTwoPlayers(state, playerId, occupantId)
}

/**
 * Reorders players within a stack according to an ordered array of player IDs.
 */
export function reorderStackQueue(
  state: MatchmakingState,
  stack: StackType,
  orderedPlayerIds: string[],
): EngineActionResult {
  const next = cloneState(state)
  const activeIds = getActivePlayerIds(next.matches)

  const stackPlayers = next.players.filter(
    (p) => p.currentStack === stack && p.currentStatus !== 'Inactive' && !activeIds.has(p.id),
  )

  if (stackPlayers.length <= 1) return { state: next }

  const existingPositions = stackPlayers.map((p) => p.queuePosition).sort((a, b) => a - b)

  orderedPlayerIds.forEach((id, idx) => {
    const p = stackPlayers.find((sp) => sp.id === id)
    if (p && idx < existingPositions.length) {
      p.queuePosition = existingPositions[idx]
      p.partnerGroupId = null
    }
  })

  return { state: next }
}

/**
 * Moves a player up or down one position within their stack.
 */
export function nudgePlayerInStack(
  state: MatchmakingState,
  playerId: string,
  direction: 'up' | 'down',
): EngineActionResult {
  const player = state.players.find((p) => p.id === playerId)
  if (!player) return { state, error: 'Player not found.' }

  const inStack = getPlayersInStack(state.players, state.matches, player.currentStack)
  const idx = inStack.findIndex((p) => p.id === playerId)
  if (idx === -1) return { state }

  const targetIdx = direction === 'up' ? idx - 1 : idx + 1
  if (targetIdx < 0 || targetIdx >= inStack.length) return { state }

  const ordered = inStack.map((p) => p.id)
  const [moved] = ordered.splice(idx, 1)
  ordered.splice(targetIdx, 0, moved)

  return reorderStackQueue(state, player.currentStack, ordered)
}

/**
 * Marks a player as Inactive (removes from active queue without deleting stats).
 */
export function setPlayerInactive(
  state: MatchmakingState,
  playerId: string,
): EngineActionResult<SessionPlayer> {
  const activeIds = getActivePlayerIds(state.matches)
  if (activeIds.has(playerId)) {
    return {
      state,
      error: 'Cannot deactivate a player who is currently on court. Swap them off first.',
    }
  }

  const next = cloneState(state)
  const p = next.players.find((pl) => pl.id === playerId)
  if (!p) return { state, error: 'Player not found.' }

  p.currentStatus = 'Inactive'
  p.partnerGroupId = null
  return { state: next, data: p }
}

/**
 * Reactivates an Inactive player and appends them to the Waiting queue.
 */
export function reactivatePlayer(
  state: MatchmakingState,
  playerId: string,
): EngineActionResult<SessionPlayer> {
  const next = cloneState(state)
  const p = next.players.find((pl) => pl.id === playerId)
  if (!p) return { state, error: 'Player not found.' }

  p.currentStack = 'waiting'
  p.currentStatus = 'Waiting'
  p.queuePosition = getNextQueuePosition(next.players)
  p.partnerGroupId = null
  return { state: next, data: p }
}

/**
 * Adds a player to the middle of an ongoing session in the Waiting queue.
 */
export function addPlayerToSession(
  state: MatchmakingState,
  playerInput: {
    id?: string
    name: string
    savedPlayerId?: string | null
    isGuestPlayer?: boolean
  },
  nowIso = new Date().toISOString(),
): EngineActionResult<SessionPlayer> {
  const trimmed = playerInput.name.trim()
  if (!trimmed) {
    return { state, error: 'Player name cannot be empty.' }
  }

  const duplicate = state.players.some(
    (p) => p.name.toLowerCase() === trimmed.toLowerCase(),
  )
  if (duplicate) {
    return { state, error: `A player named "${trimmed}" is already in this session.` }
  }

  const next = cloneState(state)
  const newPlayer: SessionPlayer = {
    id: playerInput.id ?? generateId('sp'),
    savedPlayerId: playerInput.savedPlayerId ?? null,
    name: trimmed,
    isGuestPlayer: playerInput.isGuestPlayer ?? true,
    wins: 0,
    losses: 0,
    totalGames: 0,
    currentStack: 'waiting',
    currentStatus: 'Waiting',
    queuePosition: getNextQueuePosition(next.players),
    partnerGroupId: null,
    createdAt: nowIso,
  }

  next.players.push(newPlayer)
  return { state: next, data: newPlayer }
}

/**
 * Removes a player completely from the session (if not currently on an active court).
 */
export function removePlayerFromSession(
  state: MatchmakingState,
  playerId: string,
): EngineActionResult {
  const activeIds = getActivePlayerIds(state.matches)
  if (activeIds.has(playerId)) {
    return {
      state,
      error: 'Cannot remove a player who is currently playing. Cancel or swap them off the court first.',
    }
  }

  const next = cloneState(state)
  next.players = next.players.filter((p) => p.id !== playerId)
  return { state: next }
}

/**
 * Resets a session: clears all matches & match results, resets player stats to 0,
 * and returns all non-inactive players to the Waiting queue in order.
 */
export function resetSessionMatchmaking(state: MatchmakingState): MatchmakingState {
  const next = cloneState(state)
  next.currentRound = 1
  next.matches = []
  next.matchResults = []
  next.players = next.players.map((p, idx) => ({
    ...p,
    wins: 0,
    losses: 0,
    totalGames: 0,
    currentStack: 'waiting',
    currentStatus: p.currentStatus === 'Inactive' ? 'Inactive' : 'Waiting',
    queuePosition: idx + 1,
    partnerGroupId: null,
  }))
  return next
}
