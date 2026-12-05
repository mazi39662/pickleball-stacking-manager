import { computed, ref } from 'vue'
import { defineStore } from 'pinia'
import { useAuthStore } from '@/stores/auth'
import {
  createSavedPlayer,
  deleteSavedPlayer,
  fetchSavedPlayers,
  updateSavedPlayerName,
} from '@/services/playerService'
import type { SavedPlayer } from '@/types'

export const usePlayersStore = defineStore('players', () => {
  const authStore = useAuthStore()

  const savedPlayers = ref<SavedPlayer[]>([])
  const loading = ref(false)
  const error = ref<string | null>(null)

  const sortedSavedPlayers = computed(() =>
    [...savedPlayers.value].sort((a, b) => a.name.localeCompare(b.name)),
  )

  async function loadSavedPlayers() {
    if (!authStore.isRegistered || !authStore.user) {
      savedPlayers.value = []
      return
    }
    loading.value = true
    error.value = null
    try {
      savedPlayers.value = await fetchSavedPlayers(authStore.user.uid)
    } catch (err) {
      error.value = (err as Error).message || 'Failed to load saved players.'
    } finally {
      loading.value = false
    }
  }

  async function addSavedPlayer(name: string): Promise<SavedPlayer> {
    if (!authStore.isRegistered || !authStore.user) {
      throw new Error('Sign in with a registered account to save permanent player profiles.')
    }
    const existing = savedPlayers.value.find(
      (p) => p.name.toLowerCase() === name.trim().toLowerCase(),
    )
    if (existing) {
      throw new Error(`"${name.trim()}" is already in your saved players list.`)
    }
    const created = await createSavedPlayer(authStore.user.uid, name)
    savedPlayers.value.push(created)
    return created
  }

  async function renameSavedPlayer(playerId: string, newName: string) {
    if (!authStore.isRegistered || !authStore.user) {
      throw new Error('Only registered organizers can update saved player profiles.')
    }
    await updateSavedPlayerName(authStore.user.uid, playerId, newName)
    const target = savedPlayers.value.find((p) => p.id === playerId)
    if (target) {
      target.name = newName.trim()
    }
  }

  async function removeSavedPlayer(playerId: string) {
    if (!authStore.isRegistered || !authStore.user) {
      throw new Error('Only registered organizers can delete saved player profiles.')
    }
    await deleteSavedPlayer(authStore.user.uid, playerId)
    savedPlayers.value = savedPlayers.value.filter((p) => p.id !== playerId)
  }

  function applyLocalStatDelta(
    savedPlayerId: string,
    deltaWins: number,
    deltaLosses: number,
    deltaGames: number,
  ) {
    const target = savedPlayers.value.find((p) => p.id === savedPlayerId)
    if (!target) return
    target.wins = Math.max(0, target.wins + deltaWins)
    target.losses = Math.max(0, target.losses + deltaLosses)
    target.totalGames = Math.max(0, target.totalGames + deltaGames)
  }

  function clear() {
    savedPlayers.value = []
    error.value = null
  }

  return {
    savedPlayers,
    sortedSavedPlayers,
    loading,
    error,
    loadSavedPlayers,
    addSavedPlayer,
    renameSavedPlayer,
    removeSavedPlayer,
    applyLocalStatDelta,
    clear,
  }
})
