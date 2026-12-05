import {
  collection,
  deleteDoc,
  doc,
  getDocs,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore'
import { db, isFirebaseConfigured } from '@/services/firebase'
import {
  getLocalDevPlayers,
  getLocalDevSessions,
  saveLocalDevPlayers,
  saveLocalDevSessions,
} from '@/services/localStorageService'
import {
  DEFAULT_STACKING_RULES,
  type MatchRecord,
  type MatchResultRecord,
  type SavedPlayer,
  type SessionBundle,
  type SessionPlayer,
  type StackingRules,
  type StackingSession,
} from '@/types'
import { generateId } from '@/utils/stats'

function toIso(val: unknown): string {
  if (!val) return new Date().toISOString()
  if (typeof val === 'string') return val
  if (typeof (val as { toDate?: () => Date }).toDate === 'function') {
    return (val as { toDate: () => Date }).toDate().toISOString()
  }
  return new Date().toISOString()
}

export async function fetchUserSessions(userId: string): Promise<SessionBundle[]> {
  if (!isFirebaseConfigured || !db) {
    return getLocalDevSessions(userId).sort((a, b) =>
      b.session.createdAt.localeCompare(a.session.createdAt),
    )
  }

  const firestore = db
  const sessionsQuery = query(
    collection(firestore, 'sessions'),
    where('organizerId', '==', userId),
    orderBy('createdAt', 'desc'),
  )
  const sessionsSnap = await getDocs(sessionsQuery)

  const bundles: SessionBundle[] = await Promise.all(
    sessionsSnap.docs.map(async (sessionDoc) => {
      const sData = sessionDoc.data()
      const sessionId = sessionDoc.id

      const [playersSnap, matchesSnap, resultsSnap] = await Promise.all([
        getDocs(collection(firestore, 'sessions', sessionId, 'players')),
        getDocs(collection(firestore, 'sessions', sessionId, 'matches')),
        getDocs(collection(firestore, 'sessions', sessionId, 'matchResults')),
      ])

      const session: StackingSession = {
        id: sessionId,
        organizerId: sData.organizerId,
        sessionName: sData.sessionName,
        numberOfCourts: Number(sData.numberOfCourts ?? 1),
        status: sData.status ?? 'active',
        currentRound: Number(sData.currentRound ?? 1),
        rules: { ...DEFAULT_STACKING_RULES, ...(sData.rules ?? {}) },
        createdAt: toIso(sData.createdAt),
        endedAt: sData.endedAt ? toIso(sData.endedAt) : null,
      }

      const players: SessionPlayer[] = playersSnap.docs
        .map((d) => {
          const pd = d.data()
          return {
            id: d.id,
            savedPlayerId: pd.savedPlayerId ?? null,
            name: pd.name,
            isGuestPlayer: Boolean(pd.isGuestPlayer ?? false),
            wins: Number(pd.wins ?? 0),
            losses: Number(pd.losses ?? 0),
            totalGames: Number(pd.totalGames ?? 0),
            currentStack: pd.currentStack ?? 'waiting',
            currentStatus: pd.currentStatus ?? 'Waiting',
            queuePosition: Number(pd.queuePosition ?? 1),
            partnerGroupId: pd.partnerGroupId ?? null,
            createdAt: toIso(pd.createdAt),
          }
        })
        .sort((a, b) => a.queuePosition - b.queuePosition)

      const matches: MatchRecord[] = matchesSnap.docs
        .map((d) => {
          const md = d.data()
          return {
            id: d.id,
            sessionId,
            courtNumber: Number(md.courtNumber ?? 1),
            roundNumber: Number(md.roundNumber ?? 1),
            teamAPlayerIds: md.teamAPlayerIds as [string, string],
            teamBPlayerIds: md.teamBPlayerIds as [string, string],
            winner: md.winner ?? null,
            playerOutcomes: md.playerOutcomes ?? undefined,
            status: md.status ?? 'in_progress',
            createdAt: toIso(md.createdAt),
            completedAt: md.completedAt ? toIso(md.completedAt) : null,
            previousPlayerStates: md.previousPlayerStates ?? undefined,
          }
        })
        .sort((a, b) => a.createdAt.localeCompare(b.createdAt))

      const matchResults: MatchResultRecord[] = resultsSnap.docs
        .map((d) => {
          const rd = d.data()
          return {
            id: d.id,
            matchId: rd.matchId,
            sessionId,
            playerId: rd.playerId,
            playerName: rd.playerName,
            result: rd.result,
            createdAt: toIso(rd.createdAt),
          }
        })
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt))

      return { session, players, matches, matchResults }
    }),
  )

  return bundles
}

export async function createSessionRecord(
  organizerId: string,
  input: {
    sessionName: string
    numberOfCourts: number
    rules?: StackingRules
    initialPlayers?: SessionPlayer[]
  },
): Promise<SessionBundle> {
  const now = new Date().toISOString()
  const sessionId = generateId('sess')
  const session: StackingSession = {
    id: sessionId,
    organizerId,
    sessionName: input.sessionName.trim(),
    numberOfCourts: input.numberOfCourts,
    status: 'active',
    currentRound: 1,
    rules: { ...DEFAULT_STACKING_RULES, ...(input.rules ?? {}) },
    createdAt: now,
    endedAt: null,
  }
  const players = input.initialPlayers ?? []
  const bundle: SessionBundle = {
    session,
    players,
    matches: [],
    matchResults: [],
  }

  if (!isFirebaseConfigured || !db) {
    const all = getLocalDevSessions(organizerId)
    all.unshift(bundle)
    saveLocalDevSessions(organizerId, all)
    return bundle
  }

  const batch = writeBatch(db)
  batch.set(doc(db, 'sessions', sessionId), {
    organizerId,
    sessionName: session.sessionName,
    numberOfCourts: session.numberOfCourts,
    status: session.status,
    currentRound: session.currentRound,
    rules: session.rules,
    createdAt: serverTimestamp(),
    endedAt: null,
  })

  for (const p of players) {
    batch.set(doc(db, 'sessions', sessionId, 'players', p.id), {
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
      createdAt: serverTimestamp(),
    })
  }

  await batch.commit()
  return bundle
}

export async function updateSessionMeta(
  organizerId: string,
  session: StackingSession,
): Promise<void> {
  if (!isFirebaseConfigured || !db) {
    const all = getLocalDevSessions(organizerId)
    const idx = all.findIndex((b) => b.session.id === session.id)
    if (idx !== -1) {
      all[idx] = { ...all[idx], session: { ...session } }
      saveLocalDevSessions(organizerId, all)
    }
    return
  }

  await updateDoc(doc(db, 'sessions', session.id), {
    sessionName: session.sessionName,
    numberOfCourts: session.numberOfCourts,
    status: session.status,
    currentRound: session.currentRound,
    rules: session.rules,
    endedAt: session.endedAt,
  })
}

export async function saveSessionPlayersBatch(
  organizerId: string,
  sessionId: string,
  players: SessionPlayer[],
  deletedPlayerIds: string[] = [],
): Promise<void> {
  if (!isFirebaseConfigured || !db) {
    const all = getLocalDevSessions(organizerId)
    const idx = all.findIndex((b) => b.session.id === sessionId)
    if (idx !== -1) {
      all[idx] = { ...all[idx], players: players.map((p) => ({ ...p })) }
      saveLocalDevSessions(organizerId, all)
    }
    return
  }

  const batch = writeBatch(db)
  for (const p of players) {
    batch.set(doc(db, 'sessions', sessionId, 'players', p.id), {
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
    })
  }
  for (const delId of deletedPlayerIds) {
    batch.delete(doc(db, 'sessions', sessionId, 'players', delId))
  }
  await batch.commit()
}

export async function persistFullSessionBundle(
  organizerId: string,
  bundle: SessionBundle,
): Promise<void> {
  if (!isFirebaseConfigured || !db) {
    const all = getLocalDevSessions(organizerId)
    const idx = all.findIndex((b) => b.session.id === bundle.session.id)
    if (idx !== -1) {
      all[idx] = bundle
    } else {
      all.unshift(bundle)
    }
    saveLocalDevSessions(organizerId, all)
    return
  }

  // Sync session doc + subcollections cleanly
  const sessionId = bundle.session.id
  const batch = writeBatch(db)
  batch.set(doc(db, 'sessions', sessionId), {
    organizerId,
    sessionName: bundle.session.sessionName,
    numberOfCourts: bundle.session.numberOfCourts,
    status: bundle.session.status,
    currentRound: bundle.session.currentRound,
    rules: bundle.session.rules,
    createdAt: bundle.session.createdAt,
    endedAt: bundle.session.endedAt,
  })

  for (const p of bundle.players) {
    batch.set(doc(db, 'sessions', sessionId, 'players', p.id), {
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
    })
  }

  for (const m of bundle.matches) {
    batch.set(doc(db, 'sessions', sessionId, 'matches', m.id), {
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
    })
  }

  for (const r of bundle.matchResults) {
    batch.set(doc(db, 'sessions', sessionId, 'matchResults', r.id), {
      matchId: r.matchId,
      playerId: r.playerId,
      playerName: r.playerName ?? '',
      result: r.result,
      createdAt: r.createdAt,
    })
  }

  await batch.commit()
}

export async function deleteSessionRecord(organizerId: string, sessionId: string): Promise<void> {
  if (!isFirebaseConfigured || !db) {
    const all = getLocalDevSessions(organizerId).filter((b) => b.session.id !== sessionId)
    saveLocalDevSessions(organizerId, all)
    return
  }

  // Delete subcollection docs first, then session doc
  const [playersSnap, matchesSnap, resultsSnap] = await Promise.all([
    getDocs(collection(db, 'sessions', sessionId, 'players')),
    getDocs(collection(db, 'sessions', sessionId, 'matches')),
    getDocs(collection(db, 'sessions', sessionId, 'matchResults')),
  ])

  const batch = writeBatch(db)
  playersSnap.docs.forEach((d) => batch.delete(d.ref))
  matchesSnap.docs.forEach((d) => batch.delete(d.ref))
  resultsSnap.docs.forEach((d) => batch.delete(d.ref))
  batch.delete(doc(db, 'sessions', sessionId))
  await batch.commit()
}

/**
 * Transfers a temporary Guest session bundle into a registered user's account
 * (Firestore when configured, Local Dev storage otherwise), also creating saved player profiles
 * for any guest players not yet in the user's saved roster.
 */
export async function migrateGuestSessionToAccount(
  userId: string,
  guestBundle: SessionBundle,
): Promise<{ migratedBundle: SessionBundle; createdPlayersCount: number }> {
  const newSessionId = generateId('sess')
  const now = new Date().toISOString()

  // Build migrated players + create saved player profiles if missing
  let existingSaved: SavedPlayer[] = []
  if (!isFirebaseConfigured || !db) {
    existingSaved = getLocalDevPlayers(userId)
  } else {
    const snap = await getDocs(query(collection(db, 'players'), where('userId', '==', userId)))
    existingSaved = snap.docs.map((d) => {
      const data = d.data()
      return {
        id: d.id,
        userId: data.userId,
        name: data.name,
        wins: Number(data.wins ?? 0),
        losses: Number(data.losses ?? 0),
        totalGames: Number(data.totalGames ?? 0),
        createdAt: toIso(data.createdAt),
      }
    })
  }

  const newSavedPlayers: SavedPlayer[] = []
  const migratedPlayers: SessionPlayer[] = guestBundle.players.map((gp) => {
    const found = existingSaved.find((sp) => sp.name.toLowerCase() === gp.name.toLowerCase())
    if (found) {
      return { ...gp, savedPlayerId: found.id, isGuestPlayer: false }
    }
    const newSavedId = generateId('pl')
    const created: SavedPlayer = {
      id: newSavedId,
      userId,
      name: gp.name,
      wins: gp.wins,
      losses: gp.losses,
      totalGames: gp.totalGames,
      createdAt: now,
    }
    newSavedPlayers.push(created)
    existingSaved.push(created)
    return { ...gp, savedPlayerId: newSavedId, isGuestPlayer: false }
  })

  const migratedBundle: SessionBundle = {
    session: {
      ...guestBundle.session,
      id: newSessionId,
      organizerId: userId,
      isGuestSession: false,
    },
    players: migratedPlayers,
    matches: guestBundle.matches.map((m) => ({
      ...m,
      sessionId: newSessionId,
    })),
    matchResults: guestBundle.matchResults.map((r) => ({
      ...r,
      sessionId: newSessionId,
    })),
  }

  if (!isFirebaseConfigured || !db) {
    saveLocalDevPlayers(userId, existingSaved)
    const existingSessions = getLocalDevSessions(userId)
    existingSessions.unshift(migratedBundle)
    saveLocalDevSessions(userId, existingSessions)
    return { migratedBundle, createdPlayersCount: newSavedPlayers.length }
  }

  // Write saved players first
  for (const sp of newSavedPlayers) {
    await setDoc(doc(db, 'players', sp.id), {
      userId,
      name: sp.name,
      wins: sp.wins,
      losses: sp.losses,
      totalGames: sp.totalGames,
      createdAt: serverTimestamp(),
    })
  }

  await persistFullSessionBundle(userId, migratedBundle)
  return { migratedBundle, createdPlayersCount: newSavedPlayers.length }
}

/**
 * Deletes a single session player subcollection document.
 */
export async function deleteSessionPlayerDoc(sessionId: string, playerId: string): Promise<void> {
  if (!isFirebaseConfigured || !db) return
  await deleteDoc(doc(db, 'sessions', sessionId, 'players', playerId))
}
