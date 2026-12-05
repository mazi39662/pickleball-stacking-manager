import type { SavedPlayer, SessionBundle, UserProfile } from '@/types'

const GUEST_SESSION_KEY = 'courtstack_guest_session_v1'
const GUEST_AUTH_FLAG_KEY = 'courtstack_guest_active_v1'
const LOCAL_DEV_USERS_KEY = 'courtstack_local_dev_users_v1'
const LOCAL_DEV_CURRENT_USER_KEY = 'courtstack_local_dev_current_user_v1'
const LOCAL_DEV_PLAYERS_PREFIX = 'courtstack_local_dev_players_'
const LOCAL_DEV_SESSIONS_PREFIX = 'courtstack_local_dev_sessions_'

interface LocalDevUserRecord {
  uid: string
  username: string
  email: string
  passwordHash: string
  createdAt: string
}

function safeParse<T>(raw: string | null, fallback: T): T {
  if (!raw) return fallback
  try {
    return JSON.parse(raw) as T
  } catch {
    return fallback
  }
}

// ============================================================================
// Guest Mode Storage (Temporary — never automatically persisted to Firestore)
// ============================================================================

export function isGuestFlagActive(): boolean {
  return sessionStorage.getItem(GUEST_AUTH_FLAG_KEY) === 'true'
}

export function setGuestFlagActive(active: boolean): void {
  if (active) {
    sessionStorage.setItem(GUEST_AUTH_FLAG_KEY, 'true')
  } else {
    sessionStorage.removeItem(GUEST_AUTH_FLAG_KEY)
  }
}

export function getGuestSessionBundle(): SessionBundle | null {
  return safeParse<SessionBundle | null>(localStorage.getItem(GUEST_SESSION_KEY), null)
}

export function saveGuestSessionBundle(bundle: SessionBundle | null): void {
  if (!bundle) {
    localStorage.removeItem(GUEST_SESSION_KEY)
    return
  }
  localStorage.setItem(GUEST_SESSION_KEY, JSON.stringify(bundle))
}

export function clearGuestSessionBundle(): void {
  localStorage.removeItem(GUEST_SESSION_KEY)
}

export function hasPendingGuestSessionData(): boolean {
  const bundle = getGuestSessionBundle()
  if (!bundle) return false
  return bundle.players.length > 0 || bundle.matches.length > 0 || Boolean(bundle.session.sessionName)
}

// ============================================================================
// Local Development Mode Storage (Used ONLY when Firebase env vars are absent)
// ============================================================================

export function getLocalDevUsers(): LocalDevUserRecord[] {
  return safeParse<LocalDevUserRecord[]>(localStorage.getItem(LOCAL_DEV_USERS_KEY), [])
}

export function saveLocalDevUsers(users: LocalDevUserRecord[]): void {
  localStorage.setItem(LOCAL_DEV_USERS_KEY, JSON.stringify(users))
}

export function getLocalDevCurrentUser(): UserProfile | null {
  return safeParse<UserProfile | null>(localStorage.getItem(LOCAL_DEV_CURRENT_USER_KEY), null)
}

export function saveLocalDevCurrentUser(user: UserProfile | null): void {
  if (!user) {
    localStorage.removeItem(LOCAL_DEV_CURRENT_USER_KEY)
    return
  }
  localStorage.setItem(LOCAL_DEV_CURRENT_USER_KEY, JSON.stringify(user))
}

export function getLocalDevPlayers(userId: string): SavedPlayer[] {
  return safeParse<SavedPlayer[]>(localStorage.getItem(`${LOCAL_DEV_PLAYERS_PREFIX}${userId}`), [])
}

export function saveLocalDevPlayers(userId: string, players: SavedPlayer[]): void {
  localStorage.setItem(`${LOCAL_DEV_PLAYERS_PREFIX}${userId}`, JSON.stringify(players))
}

export function getLocalDevSessions(userId: string): SessionBundle[] {
  return safeParse<SessionBundle[]>(
    localStorage.getItem(`${LOCAL_DEV_SESSIONS_PREFIX}${userId}`),
    [],
  )
}

export function saveLocalDevSessions(userId: string, bundles: SessionBundle[]): void {
  localStorage.setItem(`${LOCAL_DEV_SESSIONS_PREFIX}${userId}`, JSON.stringify(bundles))
}
