import {
  collection,
  doc,
  getDocs,
  increment,
  runTransaction,
  serverTimestamp,
  writeBatch,
} from 'firebase/firestore'
import { db, isFirebaseConfigured } from '@/services/firebase'
import {
  getLocalDevPlayers,
  getLocalDevSessions,
  saveLocalDevPlayers,
  saveLocalDevSessions,
} from '@/services/localStorageService'
import type {
  MatchRecord,
  MatchResultRecord,
  SessionBundle,
  SessionPlayer,
} from '@/types'

/**
 * Persists a newly created active match and updates the 4 players' status to 'Playing'
 * in an atomic batch/transaction.
 */
export async function persistNewMatch(
  organizerId: string,
  bundle: SessionBundle,
  match: MatchRecord,
): Promise<void> {
  if (!isFirebaseConfigured || !db) {
    syncLocalBundle(organizerId, bundle)
    return
  }

  const firestore = db
  const sessionId = bundle.session.id
  const allFourIds = [...match.teamAPlayerIds, ...match.teamBPlayerIds]

  await runTransaction(firestore, async (tx) => {
    const matchRef = doc(firestore, 'sessions', sessionId, 'matches', match.id)
    tx.set(matchRef, {
      courtNumber: match.courtNumber,
      roundNumber: match.roundNumber,
      teamAPlayerIds: match.teamAPlayerIds,
      teamBPlayerIds: match.teamBPlayerIds,
      winner: match.winner,
      playerOutcomes: match.playerOutcomes ?? null,
      status: match.status,
      createdAt: serverTimestamp(),
      completedAt: null,
      previousPlayerStates: match.previousPlayerStates ?? null,
    })

    for (const pid of allFourIds) {
      const p = bundle.players.find((pl) => pl.id === pid)
      if (!p) continue
      const pRef = doc(firestore, 'sessions', sessionId, 'players', pid)
      tx.set(pRef, serializeSessionPlayer(p), { merge: true })
    }
  })
}

/**
 * Atomically commits a match result using a Firestore Transaction:
 * - Verifies the match is still 'in_progress' on the server (prevents duplicate submissions!)
 * - Updates match document with winner, playerOutcomes, status = 'completed', completedAt
 * - Updates all 4 session players (wins, losses, totalGames, currentStack, currentStatus, queuePosition)
 * - Writes all 4 matchResults documents
 * - Updates session currentRound
 * - Increments lifetime stats on any linked saved player profiles (players/{savedPlayerId})
 */
export async function commitMatchResultTransaction(
  organizerId: string,
  bundle: SessionBundle,
  completedMatch: MatchRecord,
  newResults: MatchResultRecord[],
): Promise<void> {
  if (!isFirebaseConfigured || !db) {
    syncLocalBundle(organizerId, bundle)
    applyLocalLifetimeDeltas(organizerId, bundle.players, newResults, 1)
    return
  }

  const firestore = db
  const sessionId = bundle.session.id
  const matchRef = doc(firestore, 'sessions', sessionId, 'matches', completedMatch.id)
  const sessionRef = doc(firestore, 'sessions', sessionId)
  const allFourIds = [...completedMatch.teamAPlayerIds, ...completedMatch.teamBPlayerIds]

  await runTransaction(firestore, async (tx) => {
    const serverMatch = await tx.get(matchRef)
    if (serverMatch.exists() && serverMatch.data().status === 'completed') {
      throw new Error('This match result was already recorded.')
    }

    tx.set(
      matchRef,
      {
        courtNumber: completedMatch.courtNumber,
        roundNumber: completedMatch.roundNumber,
        teamAPlayerIds: completedMatch.teamAPlayerIds,
        teamBPlayerIds: completedMatch.teamBPlayerIds,
        winner: completedMatch.winner,
        playerOutcomes: completedMatch.playerOutcomes ?? null,
        status: completedMatch.status,
        createdAt: completedMatch.createdAt,
        completedAt: serverTimestamp(),
        previousPlayerStates: completedMatch.previousPlayerStates ?? null,
      },
      { merge: true },
    )

    tx.update(sessionRef, {
      currentRound: bundle.session.currentRound,
    })

    for (const pid of allFourIds) {
      const p = bundle.players.find((pl) => pl.id === pid)
      if (!p) continue
      const pRef = doc(firestore, 'sessions', sessionId, 'players', pid)
      tx.set(pRef, serializeSessionPlayer(p), { merge: true })

      if (p.savedPlayerId) {
        const outcome = completedMatch.playerOutcomes?.[pid]
        const savedRef = doc(firestore, 'players', p.savedPlayerId)
        tx.update(savedRef, {
          wins: increment(outcome === 'win' ? 1 : 0),
          losses: increment(outcome === 'loss' ? 1 : 0),
          totalGames: increment(1),
        })
      }
    }

    for (const res of newResults) {
      const resRef = doc(firestore, 'sessions', sessionId, 'matchResults', res.id)
      tx.set(resRef, {
        matchId: res.matchId,
        playerId: res.playerId,
        playerName: res.playerName ?? '',
        result: res.result,
        createdAt: serverTimestamp(),
      })
    }
  })
}

/**
 * Atomically persists an Undo of the last completed match result.
 */
export async function commitUndoMatchResult(
  organizerId: string,
  bundle: SessionBundle,
  undoneMatch: MatchRecord,
  removedResults: MatchResultRecord[],
): Promise<void> {
  if (!isFirebaseConfigured || !db) {
    syncLocalBundle(organizerId, bundle)
    applyLocalLifetimeDeltas(organizerId, bundle.players, removedResults, -1)
    return
  }

  const firestore = db
  const sessionId = bundle.session.id
  const batch = writeBatch(firestore)

  batch.set(
    doc(firestore, 'sessions', sessionId, 'matches', undoneMatch.id),
    {
      courtNumber: undoneMatch.courtNumber,
      roundNumber: undoneMatch.roundNumber,
      teamAPlayerIds: undoneMatch.teamAPlayerIds,
      teamBPlayerIds: undoneMatch.teamBPlayerIds,
      winner: undoneMatch.winner,
      playerOutcomes: null,
      status: undoneMatch.status,
      createdAt: undoneMatch.createdAt,
      completedAt: null,
      previousPlayerStates: undoneMatch.previousPlayerStates ?? null,
    },
    { merge: true },
  )

  batch.update(doc(firestore, 'sessions', sessionId), {
    currentRound: bundle.session.currentRound,
  })

  const allFourIds = [...undoneMatch.teamAPlayerIds, ...undoneMatch.teamBPlayerIds]
  for (const pid of allFourIds) {
    const p = bundle.players.find((pl) => pl.id === pid)
    if (!p) continue
    batch.set(
      doc(firestore, 'sessions', sessionId, 'players', pid),
      serializeSessionPlayer(p),
      { merge: true },
    )
  }

  for (const res of removedResults) {
    batch.delete(doc(firestore, 'sessions', sessionId, 'matchResults', res.id))
    const p = bundle.players.find((pl) => pl.id === res.playerId)
    if (p?.savedPlayerId) {
      batch.update(doc(firestore, 'players', p.savedPlayerId), {
        wins: increment(res.result === 'win' ? -1 : 0),
        losses: increment(res.result === 'loss' ? -1 : 0),
        totalGames: increment(-1),
      })
    }
  }

  await batch.commit()
}

/**
 * Atomically commits an edited match result (replaces matchResults and adjusts lifetime stat deltas).
 */
export async function commitEditMatchResult(
  organizerId: string,
  bundle: SessionBundle,
  updatedMatch: MatchRecord,
  oldResults: MatchResultRecord[],
  newResults: MatchResultRecord[],
): Promise<void> {
  if (!isFirebaseConfigured || !db) {
    syncLocalBundle(organizerId, bundle)
    applyLocalLifetimeDeltas(organizerId, bundle.players, oldResults, -1)
    applyLocalLifetimeDeltas(organizerId, bundle.players, newResults, 1)
    return
  }

  const firestore = db
  const sessionId = bundle.session.id
  const batch = writeBatch(firestore)

  batch.set(
    doc(firestore, 'sessions', sessionId, 'matches', updatedMatch.id),
    {
      winner: updatedMatch.winner,
      playerOutcomes: updatedMatch.playerOutcomes ?? null,
    },
    { merge: true },
  )

  const allFourIds = [...updatedMatch.teamAPlayerIds, ...updatedMatch.teamBPlayerIds]
  for (const pid of allFourIds) {
    const p = bundle.players.find((pl) => pl.id === pid)
    if (!p) continue
    batch.set(
      doc(firestore, 'sessions', sessionId, 'players', pid),
      serializeSessionPlayer(p),
      { merge: true },
    )

    if (p.savedPlayerId) {
      const prev = oldResults.find((r) => r.playerId === pid)?.result
      const curr = newResults.find((r) => r.playerId === pid)?.result
      if (prev && curr && prev !== curr) {
        batch.update(doc(firestore, 'players', p.savedPlayerId), {
          wins: increment(curr === 'win' ? 1 : -1),
          losses: increment(curr === 'loss' ? 1 : -1),
        })
      }
    }
  }

  for (const oldR of oldResults) {
    batch.delete(doc(firestore, 'sessions', sessionId, 'matchResults', oldR.id))
  }
  for (const newR of newResults) {
    batch.set(doc(firestore, 'sessions', sessionId, 'matchResults', newR.id), {
      matchId: newR.matchId,
      playerId: newR.playerId,
      playerName: newR.playerName ?? '',
      result: newR.result,
      createdAt: serverTimestamp(),
    })
  }

  await batch.commit()
}

/**
 * Syncs manual board changes (swaps, partner rotations, cancellations, queue reorders).
 */
export async function syncMatchmakingBoardState(
  organizerId: string,
  bundle: SessionBundle,
): Promise<void> {
  if (!isFirebaseConfigured || !db) {
    syncLocalBundle(organizerId, bundle)
    return
  }

  const firestore = db
  const sessionId = bundle.session.id
  const batch = writeBatch(firestore)

  batch.update(doc(firestore, 'sessions', sessionId), {
    currentRound: bundle.session.currentRound,
    status: bundle.session.status,
    rules: bundle.session.rules,
  })

  for (const p of bundle.players) {
    batch.set(
      doc(firestore, 'sessions', sessionId, 'players', p.id),
      serializeSessionPlayer(p),
      { merge: true },
    )
  }

  for (const m of bundle.matches) {
    batch.set(
      doc(firestore, 'sessions', sessionId, 'matches', m.id),
      {
        courtNumber: m.courtNumber,
        roundNumber: m.roundNumber,
        teamAPlayerIds: m.teamAPlayerIds,
        teamBPlayerIds: m.teamBPlayerIds,
        winner: m.winner,
        playerOutcomes: m.playerOutcomes ?? null,
        status: m.status,
        createdAt: m.createdAt,
        completedAt: m.completedAt,
        previousPlayerStates: m.previousPlayerStates ?? null,
      },
      { merge: true },
    )
  }

  await batch.commit()
}

/**
 * Clears all matches & matchResults and resets session players in Firestore on session reset.
 */
export async function commitResetSession(
  organizerId: string,
  bundle: SessionBundle,
): Promise<void> {
  if (!isFirebaseConfigured || !db) {
    syncLocalBundle(organizerId, bundle)
    return
  }

  const firestore = db
  const sessionId = bundle.session.id
  const [matchesSnap, resultsSnap] = await Promise.all([
    getDocs(collection(firestore, 'sessions', sessionId, 'matches')),
    getDocs(collection(firestore, 'sessions', sessionId, 'matchResults')),
  ])

  const batch = writeBatch(firestore)
  matchesSnap.docs.forEach((d) => batch.delete(d.ref))
  resultsSnap.docs.forEach((d) => batch.delete(d.ref))

  batch.update(doc(firestore, 'sessions', sessionId), {
    currentRound: 1,
    status: 'active',
    endedAt: null,
  })

  for (const p of bundle.players) {
    batch.set(doc(firestore, 'sessions', sessionId, 'players', p.id), serializeSessionPlayer(p))
  }

  await batch.commit()
}

function serializeSessionPlayer(p: SessionPlayer) {
  return {
    savedPlayerId: p.savedPlayerId ?? null,
    name: p.name,
    isGuestPlayer: p.isGuestPlayer,
    wins: p.wins,
    losses: p.losses,
    totalGames: p.totalGames,
    currentStack: p.currentStack,
    currentStatus: p.currentStatus,
    queuePosition: p.queuePosition,
    partnerGroupId: p.partnerGroupId ?? null,
    createdAt: p.createdAt,
  }
}

function syncLocalBundle(organizerId: string, bundle: SessionBundle) {
  const all = getLocalDevSessions(organizerId)
  const idx = all.findIndex((b) => b.session.id === bundle.session.id)
  if (idx !== -1) {
    all[idx] = bundle
  } else {
    all.unshift(bundle)
  }
  saveLocalDevSessions(organizerId, all)
}

function applyLocalLifetimeDeltas(
  organizerId: string,
  sessionPlayers: SessionPlayer[],
  results: MatchResultRecord[],
  sign: 1 | -1,
) {
  const saved = getLocalDevPlayers(organizerId)
  let changed = false
  for (const r of results) {
    const sp = sessionPlayers.find((p) => p.id === r.playerId)
    if (!sp?.savedPlayerId) continue
    const target = saved.find((s) => s.id === sp.savedPlayerId)
    if (!target) continue
    if (r.result === 'win') target.wins = Math.max(0, target.wins + sign)
    if (r.result === 'loss') target.losses = Math.max(0, target.losses + sign)
    target.totalGames = Math.max(0, target.totalGames + sign)
    changed = true
  }
  if (changed) {
    saveLocalDevPlayers(organizerId, saved)
  }
}
