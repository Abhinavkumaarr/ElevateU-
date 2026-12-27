'use client'

import { useQuery } from '@tanstack/react-query'
import { api } from '../lib/api'
import type { LeaderboardResponse } from '../types'

export function useLeaderboard(field: string, period: string) {
  return useQuery({
    queryKey: ['leaderboard', field, period],
    queryFn: async () => {
      const { data } = await api.get<LeaderboardResponse>('/leaderboard/', {
        params: { field, period, limit: 50 },
      })
      return data
    },
    staleTime: 60 * 1000,
  })
}
