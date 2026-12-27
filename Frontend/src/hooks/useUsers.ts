'use client'

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { api } from '../lib/api'
import { unwrapList } from '../lib/utils'
import type {
  Achievement,
  PaginatedResponse,
  Post,
  Skill,
  UserPrivate,
  UserProfileDetail,
} from '../types'

export function useStudents(filters: { search?: string; field?: string } = {}) {
  return useQuery({
    queryKey: ['users', 'list', filters],
    queryFn: async () => {
      const params: Record<string, string> = {}
      if (filters.search?.trim()) params.search = filters.search.trim()
      if (filters.field && filters.field !== 'all') params.field = filters.field
      const { data } = await api.get<PaginatedResponse<UserProfileDetail> | UserProfileDetail[]>(
        '/users/',
        { params }
      )
      return unwrapList(data)
    },
    staleTime: 30 * 1000,
  })
}

export function useUserProfile(userId: number | string) {
  return useQuery({
    queryKey: ['users', 'detail', String(userId)],
    queryFn: async () => {
      const { data } = await api.get<UserProfileDetail>(`/users/${userId}/`)
      return data
    },
    enabled: Boolean(userId),
  })
}

export function useUserPosts(userId: number | string) {
  return useQuery({
    queryKey: ['users', 'posts', String(userId)],
    queryFn: async () => {
      const { data } = await api.get<PaginatedResponse<Post> | Post[]>(`/users/${userId}/posts/`)
      return unwrapList(data)
    },
    enabled: Boolean(userId),
  })
}

export function useUserAchievements(userId: number | string) {
  return useQuery({
    queryKey: ['users', 'achievements', String(userId)],
    queryFn: async () => {
      const { data } = await api.get<PaginatedResponse<Achievement> | Achievement[]>(
        `/users/${userId}/achievements/`
      )
      return unwrapList(data)
    },
    enabled: Boolean(userId),
  })
}

export function useUserSkills(userId: number | string) {
  return useQuery({
    queryKey: ['users', 'skills', String(userId)],
    queryFn: async () => {
      const { data } = await api.get<PaginatedResponse<Skill> | Skill[]>(`/users/${userId}/skills/`)
      return unwrapList(data)
    },
    enabled: Boolean(userId),
  })
}

export function useUserFollowers(userId: number | string, enabled = true) {
  return useQuery({
    queryKey: ['users', 'followers', String(userId)],
    queryFn: async () => {
      const { data } = await api.get<PaginatedResponse<UserProfileDetail> | UserProfileDetail[]>(
        `/users/${userId}/followers/`
      )
      return unwrapList(data)
    },
    enabled: Boolean(userId) && enabled,
  })
}

export function useUserFollowing(userId: number | string, enabled = true) {
  return useQuery({
    queryKey: ['users', 'following', String(userId)],
    queryFn: async () => {
      const { data } = await api.get<PaginatedResponse<UserProfileDetail> | UserProfileDetail[]>(
        `/users/${userId}/following/`
      )
      return unwrapList(data)
    },
    enabled: Boolean(userId) && enabled,
  })
}

export function useToggleFollow() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async ({ userId, isFollowing }: { userId: number; isFollowing: boolean }) => {
      if (isFollowing) {
        const { data } = await api.delete(`/users/${userId}/follow/`)
        return data
      }
      const { data } = await api.post(`/users/${userId}/follow/`)
      return data
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['users'] })
      queryClient.invalidateQueries({ queryKey: ['posts'] })
    },
  })
}

export interface UpdateProfilePayload {
  first_name?: string
  last_name?: string
  field_of_interest?: string
  department?: string
  year_of_study?: number | null
  bio?: string
  avatar?: File | null
}

export function useUpdateProfile() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (payload: UpdateProfilePayload) => {
      const form = new FormData()
      if (payload.first_name !== undefined) form.append('first_name', payload.first_name.trim())
      if (payload.last_name !== undefined) form.append('last_name', payload.last_name.trim())
      if (payload.field_of_interest !== undefined) form.append('field_of_interest', payload.field_of_interest)
      if (payload.department !== undefined) form.append('department', payload.department.trim())
      if (payload.year_of_study !== undefined) {
        form.append('year_of_study', payload.year_of_study === null ? '' : String(payload.year_of_study))
      }
      if (payload.bio !== undefined) form.append('bio', payload.bio.trim())
      if (payload.avatar) form.append('avatar', payload.avatar)

      const { data } = await api.patch<UserPrivate>('/auth/me/', form, {
        headers: { 'Content-Type': 'multipart/form-data' },
      })
      return data
    },
    onSuccess: (updated) => {
      queryClient.setQueryData(['auth', 'me'], updated)
      queryClient.invalidateQueries({ queryKey: ['users'] })
    },
  })
}
