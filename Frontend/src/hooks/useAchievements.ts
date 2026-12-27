'use client'

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { api } from '../lib/api'
import { unwrapList } from '../lib/utils'
import type { Achievement, PaginatedResponse } from '../types'

export function useAchievements(filters: { category?: string; mine?: boolean } = {}) {
  return useQuery({
    queryKey: ['achievements', filters],
    queryFn: async () => {
      const params: Record<string, string> = {}
      if (filters.category && filters.category !== 'all') params.category = filters.category
      if (filters.mine) params.mine = 'true'
      const { data } = await api.get<PaginatedResponse<Achievement> | Achievement[]>(
        '/achievements/',
        { params }
      )
      return unwrapList(data)
    },
  })
}

export function useCreateAchievement() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (payload: {
      title: string
      description?: string
      category: string
      date_achieved?: string
      proof_url?: string
    }) => {
      const { data } = await api.post<Achievement>('/achievements/', {
        title: payload.title.trim(),
        description: payload.description?.trim() || '',
        category: payload.category,
        date_achieved: payload.date_achieved || null,
        proof_url: payload.proof_url?.trim() || null,
      })
      return data
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['achievements'] })
      queryClient.invalidateQueries({ queryKey: ['users'] })
    },
  })
}

export function useDeleteAchievement() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (id: number) => {
      await api.delete(`/achievements/${id}/`)
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['achievements'] })
      queryClient.invalidateQueries({ queryKey: ['users'] })
    },
  })
}
