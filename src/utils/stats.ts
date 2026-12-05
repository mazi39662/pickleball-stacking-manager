import type { LeaderboardEntry } from '@/types'

/**
 * Calculate win percentage using the required formula:
 * Win Percentage = (Total Wins / Total Games) * 100
 */
export function calculateWinPercentage(wins: number, totalGames: number): number {
  if (totalGames <= 0) return 0
  return Math.round((wins / totalGames) * 1000) / 10
}

export function formatWinPercentage(wins: number, totalGames: number): string {
  if (totalGames <= 0) return '0%'
  const pct = calculateWinPercentage(wins, totalGames)
  return Number.isInteger(pct) ? `${pct}%` : `${pct.toFixed(1)}%`
}

export type LeaderboardSortKey = 'wins' | 'winPercentage' | 'totalGames'

export function sortLeaderboard(
  entries: LeaderboardEntry[],
  sortBy: LeaderboardSortKey = 'wins',
): LeaderboardEntry[] {
  return [...entries].sort((a, b) => {
    if (sortBy === 'wins') {
      if (b.wins !== a.wins) return b.wins - a.wins
      if (b.winPercentage !== a.winPercentage) return b.winPercentage - a.winPercentage
      return b.totalGames - a.totalGames
    }
    if (sortBy === 'winPercentage') {
      // Players with at least 1 game rank ahead of 0-game players
      if ((a.totalGames > 0) !== (b.totalGames > 0)) {
        return b.totalGames > 0 ? 1 : -1
      }
      if (b.winPercentage !== a.winPercentage) return b.winPercentage - a.winPercentage
      if (b.wins !== a.wins) return b.wins - a.wins
      return b.totalGames - a.totalGames
    }
    // totalGames
    if (b.totalGames !== a.totalGames) return b.totalGames - a.totalGames
    if (b.wins !== a.wins) return b.wins - a.wins
    return b.winPercentage - a.winPercentage
  })
}

export function formatRelativeDate(isoDate: string | null | undefined): string {
  if (!isoDate) return '—'
  const date = new Date(isoDate)
  if (Number.isNaN(date.getTime())) return '—'
  return new Intl.DateTimeFormat('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  }).format(date)
}

export function formatShortTime(isoDate: string | null | undefined): string {
  if (!isoDate) return '—'
  const date = new Date(isoDate)
  if (Number.isNaN(date.getTime())) return '—'
  return new Intl.DateTimeFormat('en-US', {
    hour: 'numeric',
    minute: '2-digit',
  }).format(date)
}

export function generateId(prefix = 'id'): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `${prefix}_${crypto.randomUUID().replace(/-/g, '').slice(0, 12)}`
  }
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`
}
