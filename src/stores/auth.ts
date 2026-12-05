import { computed, ref } from 'vue'
import { defineStore } from 'pinia'
import { loginUser, logoutUser, registerUser, subscribeToAuth } from '@/services/authService'
import { isFirebaseConfigured } from '@/services/firebase'
import {
  clearGuestSessionBundle,
  getGuestSessionBundle,
  hasPendingGuestSessionData,
  isGuestFlagActive,
  setGuestFlagActive,
} from '@/services/localStorageService'
import type { UserProfile } from '@/types'

const GUEST_USER: UserProfile = {
  uid: 'guest-local',
  username: 'Guest Organizer',
  email: 'guest@local.session',
  isGuest: true,
  createdAt: new Date().toISOString(),
}

export const useAuthStore = defineStore('auth', () => {
  const user = ref<UserProfile | null>(null)
  const initialized = ref(false)
  const loading = ref(false)
  const error = ref<string | null>(null)
  const hasPendingGuestMigration = ref(false)

  let unsubscribeAuth: (() => void) | null = null
  let initPromise: Promise<void> | null = null

  const isAuthenticated = computed(() => user.value !== null)
  const isGuest = computed(() => Boolean(user.value?.isGuest))
  const isRegistered = computed(() => Boolean(user.value && !user.value.isGuest))
  const firebaseEnabled = computed(() => isFirebaseConfigured)

  function refreshPendingGuestFlag() {
    hasPendingGuestMigration.value = Boolean(
      user.value && !user.value.isGuest && hasPendingGuestSessionData(),
    )
  }

  function init(): Promise<void> {
    if (initialized.value) return Promise.resolve()
    if (initPromise) return initPromise

    initPromise = new Promise<void>((resolve) => {
      unsubscribeAuth = subscribeToAuth((fbUser) => {
        if (fbUser) {
          setGuestFlagActive(false)
          user.value = fbUser
          refreshPendingGuestFlag()
        } else if (isGuestFlagActive()) {
          user.value = { ...GUEST_USER }
          hasPendingGuestMigration.value = false
        } else {
          user.value = null
          hasPendingGuestMigration.value = false
        }

        if (!initialized.value) {
          initialized.value = true
          resolve()
        }
      })
    })

    return initPromise
  }

  async function register(username: string, email: string, password: string) {
    loading.value = true
    error.value = null
    try {
      const profile = await registerUser(username, email, password)
      setGuestFlagActive(false)
      user.value = profile
      refreshPendingGuestFlag()
      return profile
    } catch (err) {
      const message = (err as Error).message || 'Registration failed.'
      error.value = message
      throw err
    } finally {
      loading.value = false
    }
  }

  async function login(email: string, password: string) {
    loading.value = true
    error.value = null
    try {
      const profile = await loginUser(email, password)
      setGuestFlagActive(false)
      user.value = profile
      refreshPendingGuestFlag()
      return profile
    } catch (err) {
      const message = (err as Error).message || 'Login failed.'
      error.value = message
      throw err
    } finally {
      loading.value = false
    }
  }

  function continueAsGuest() {
    error.value = null
    setGuestFlagActive(true)
    user.value = { ...GUEST_USER }
    hasPendingGuestMigration.value = false
  }

  async function logout() {
    loading.value = true
    error.value = null
    try {
      if (user.value?.isGuest) {
        setGuestFlagActive(false)
        user.value = null
      } else {
        await logoutUser()
        user.value = null
      }
      hasPendingGuestMigration.value = false
    } finally {
      loading.value = false
    }
  }

  function discardPendingGuestData() {
    clearGuestSessionBundle()
    hasPendingGuestMigration.value = false
  }

  function peekPendingGuestBundle() {
    return getGuestSessionBundle()
  }

  function dispose() {
    if (unsubscribeAuth) {
      unsubscribeAuth()
      unsubscribeAuth = null
    }
  }

  return {
    user,
    initialized,
    loading,
    error,
    isAuthenticated,
    isGuest,
    isRegistered,
    firebaseEnabled,
    hasPendingGuestMigration,
    init,
    register,
    login,
    continueAsGuest,
    logout,
    refreshPendingGuestFlag,
    discardPendingGuestData,
    peekPendingGuestBundle,
    dispose,
  }
})
