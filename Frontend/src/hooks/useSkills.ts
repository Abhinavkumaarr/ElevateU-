'use client'

import { useMutation, useQueryClient } from '@tanstack/react-query'
import { api } from '../lib/api'
import type { Skill } from '../types'

export function useCreateSkill() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (payload: { name: string; category: Skill['category']; level: number }) => {
      const { data } = await api.post<Skill>('/skills/', payload)
      return data
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['users'] })
    },
  })
}

export function useDeleteSkill() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (skillId: number) => {
      await api.delete(`/skills/${skillId}/`)
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['users'] })
    },
  })
}

export function useEndorseSkill() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (skillId: number) => {
      const { data } = await api.post(`/skills/${skillId}/endorse/`)
      return data
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['users'] })
    },
  })
}
