import {
  createUserWithEmailAndPassword,
  onAuthStateChanged,
  signInWithEmailAndPassword,
  signOut,
  updateProfile,
  type Unsubscribe,
  type User,
} from 'firebase/auth'
import { doc, getDoc, serverTimestamp, setDoc } from 'firebase/firestore'
import { auth, db, isFirebaseConfigured } from '@/services/firebase'
import {
  getLocalDevCurrentUser,
  getLocalDevUsers,
  saveLocalDevCurrentUser,
  saveLocalDevUsers,
} from '@/services/localStorageService'
import type { UserProfile } from '@/types'
import { generateId } from '@/utils/stats'

function mapFirebaseError(err: unknown): string {
  const code = (err as { code?: string })?.code ?? ''
  switch (code) {
    case 'auth/email-already-in-use':
      return 'An account with this email already exists.'
    case 'auth/invalid-email':
      return 'Please enter a valid email address.'
    case 'auth/weak-password':
      return 'Password should be at least 6 characters long.'
    case 'auth/user-not-found':
    case 'auth/wrong-password':
    case 'auth/invalid-credential':
      return 'Invalid email or password.'
    case 'auth/too-many-requests':
      return 'Too many attempts. Please wait a moment and try again.'
    case 'auth/network-request-failed':
      return 'Network error. Check your internet connection.'
    default:
      return (err as Error)?.message || 'Authentication failed. Please try again.'
  }
}

async function hydrateFirebaseUser(fbUser: User): Promise<UserProfile> {
  let username = fbUser.displayName || fbUser.email?.split('@')[0] || 'Organizer'
  let createdAt = fbUser.metadata.creationTime || new Date().toISOString()

  if (db) {
    try {
      const snap = await getDoc(doc(db, 'users', fbUser.uid))
      if (snap.exists()) {
        const data = snap.data()
        username = data.username || username
        if (data.createdAt?.toDate) {
          createdAt = data.createdAt.toDate().toISOString()
        }
      }
    } catch {
      // Fallback to Firebase Auth profile fields if user doc is not readable yet
    }
  }

  return {
    uid: fbUser.uid,
    username,
    email: fbUser.email || '',
    isGuest: false,
    createdAt,
  }
}

export async function registerUser(
  username: string,
  email: string,
  password: string,
): Promise<UserProfile> {
  const cleanName = username.trim()
  const cleanEmail = email.trim().toLowerCase()

  if (!isFirebaseConfigured || !auth || !db) {
    const users = getLocalDevUsers()
    if (users.some((u) => u.email.toLowerCase() === cleanEmail)) {
      throw new Error('An account with this email already exists.')
    }
    const now = new Date().toISOString()
    const newRecord = {
      uid: generateId('local_user'),
      username: cleanName,
      email: cleanEmail,
      passwordHash: btoa(password),
      createdAt: now,
    }
    users.push(newRecord)
    saveLocalDevUsers(users)

    const profile: UserProfile = {
      uid: newRecord.uid,
      username: newRecord.username,
      email: newRecord.email,
      isGuest: false,
      createdAt: now,
    }
    saveLocalDevCurrentUser(profile)
    return profile
  }

  try {
    const cred = await createUserWithEmailAndPassword(auth, cleanEmail, password)
    await updateProfile(cred.user, { displayName: cleanName })
    await setDoc(doc(db, 'users', cred.user.uid), {
      username: cleanName,
      email: cleanEmail,
      createdAt: serverTimestamp(),
    })

    return {
      uid: cred.user.uid,
      username: cleanName,
      email: cleanEmail,
      isGuest: false,
      createdAt: new Date().toISOString(),
    }
  } catch (err) {
    throw new Error(mapFirebaseError(err))
  }
}

export async function loginUser(email: string, password: string): Promise<UserProfile> {
  const cleanEmail = email.trim().toLowerCase()

  if (!isFirebaseConfigured || !auth) {
    const users = getLocalDevUsers()
    const match = users.find(
      (u) => u.email.toLowerCase() === cleanEmail && u.passwordHash === btoa(password),
    )
    if (!match) {
      throw new Error('Invalid email or password.')
    }
    const profile: UserProfile = {
      uid: match.uid,
      username: match.username,
      email: match.email,
      isGuest: false,
      createdAt: match.createdAt,
    }
    saveLocalDevCurrentUser(profile)
    return profile
  }

  try {
    const cred = await signInWithEmailAndPassword(auth, cleanEmail, password)
    return await hydrateFirebaseUser(cred.user)
  } catch (err) {
    throw new Error(mapFirebaseError(err))
  }
}

export async function logoutUser(): Promise<void> {
  if (!isFirebaseConfigured || !auth) {
    saveLocalDevCurrentUser(null)
    return
  }
  await signOut(auth)
}

export function subscribeToAuth(callback: (user: UserProfile | null) => void): Unsubscribe {
  if (!isFirebaseConfigured || !auth) {
    const current = getLocalDevCurrentUser()
    // Deliver asynchronously to match Firebase onAuthStateChanged behavior
    queueMicrotask(() => callback(current))
    return () => {}
  }

  return onAuthStateChanged(auth, async (fbUser) => {
    if (!fbUser) {
      callback(null)
      return
    }
    const profile = await hydrateFirebaseUser(fbUser)
    callback(profile)
  })
}
