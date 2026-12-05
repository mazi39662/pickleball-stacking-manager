import { describe, expect, it } from 'vitest'
import { calculateWinPercentage, formatWinPercentage, sortLeaderboard } from './stats'

describe('stats utils', () => {
  it('computes Win Percentage = (Total Wins / Total Games) * 100 safely', () => {
    expect(calculateWinPercentage(0, 0)).toBe(0)
    expect(calculateWinPercentage(3, 4)).toBe(75)
    expect(calculateWinPercentage(2, 3)).toBe(66.7)
    expect(formatWinPercentage(3, 4)).toBe('75%')
    expect(formatWinPercentage(2, 3)).toBe('66.7%')
  })

  it('sorts leaderboard by wins, winPercentage, and totalGames', () => {
    const entries = [
      { id: '1', name: 'Alex', wins: 4, losses: 4, totalGames: 8, winPercentage: 50 },
      { id: '2', name: 'Maya', wins: 3, losses: 0, totalGames: 3, winPercentage: 100 },
      { id: '3', name: 'Chris', wins: 5, losses: 1, totalGames: 6, winPercentage: 83.3 },
    ]

    expect(sortLeaderboard(entries, 'wins').map((e) => e.name)).toEqual(['Chris', 'Alex', 'Maya'])
    expect(sortLeaderboard(entries, 'winPercentage').map((e) => e.name)).toEqual([
      'Maya',
      'Chris',
      'Alex',
    ])
    expect(sortLeaderboard(entries, 'totalGames').map((e) => e.name)).toEqual([
      'Alex',
      'Chris',
      'Maya',
    ])
  })
})
