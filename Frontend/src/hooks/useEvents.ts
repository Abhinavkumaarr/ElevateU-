'use client'

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { api } from '../lib/api'
import { unwrapList } from '../lib/utils'
import type { CampusEvent, PaginatedResponse } from '../types'

export function useEvents(filters: { category?: string; scope?: 'all' | 'upcoming' | 'past' } = {}) {
  return useQuery({
    queryKey: ['events', filters],
    queryFn: async () => {
      const params: Record<string, string> = {}
      if (filters.category && filters.category !== 'all') params.category = filters.category
      if (filters.scope && filters.scope !== 'all') params.scope = filters.scope
      const { data } = await api.get<PaginatedResponse<CampusEvent> | CampusEvent[]>('/events/', {
        params,
      })
      return unwrapList(data)
    },
  })
}

export function useEventDetail(eventId: string | number) {
  return useQuery({
    queryKey: ['events', 'detail', String(eventId)],
    queryFn: async () => {
      const { data } = await api.get<CampusEvent>(`/events/${eventId}/`)
      return data
    },
    enabled: Boolean(eventId),
  })
}

export function useCreateEvent() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (payload: {
      title: string
      description: string
      category: string
      start_at: string
      end_at?: string
      location: string
      capacity?: number | null
      image_url?: string
    }) => {
      const { data } = await api.post<CampusEvent>('/events/', {
        ...payload,
        end_at: payload.end_at || null,
        capacity: payload.capacity || null,
        image_url: payload.image_url?.trim() || null,
      })
      return data
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['events'] })
    },
  })
}

export function useToggleEventRegistration() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async ({ eventId, isRegistered }: { eventId: number; isRegistered: boolean }) => {
      if (isRegistered) {
        const { data } = await api.delete(`/events/${eventId}/register/`)
        return data
      }
      const { data } = await api.post(`/events/${eventId}/register/`)
      return data
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['events'] })
    },
  })
}
