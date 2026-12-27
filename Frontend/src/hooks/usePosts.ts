'use client'

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { api } from '../lib/api'
import { unwrapList } from '../lib/utils'
import type { Comment, PaginatedResponse, Post } from '../types'

export interface PostFilters {
  category?: string
  feed?: 'all' | 'following'
  search?: string
}

export interface PostPayload {
  title: string
  description: string
  category?: string
  imageUrl?: string
  imageFile?: File | null
}

function buildPostFormData(payload: PostPayload): FormData {
  const form = new FormData()
  form.append('title', payload.title.trim())
  form.append('description', payload.description.trim())
  if (payload.category) form.append('category', payload.category)
  if (payload.imageFile) {
    form.append('image_file', payload.imageFile)
  } else if (payload.imageUrl !== undefined) {
    form.append('image_url', payload.imageUrl.trim())
  }
  return form
}

export function usePosts(filters: PostFilters = {}) {
  return useQuery({
    queryKey: ['posts', filters],
    queryFn: async () => {
      const params: Record<string, string> = {}
      if (filters.category && filters.category !== 'all') params.category = filters.category
      if (filters.feed === 'following') params.feed = 'following'
      if (filters.search?.trim()) params.search = filters.search.trim()
      const { data } = await api.get<PaginatedResponse<Post> | Post[]>('/posts/', { params })
      return unwrapList(data)
    },
    staleTime: 30 * 1000,
  })
}

export function useCreatePost() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (payload: PostPayload) => {
      const form = buildPostFormData(payload)
      const { data } = await api.post<Post>('/posts/', form, {
        headers: { 'Content-Type': 'multipart/form-data' },
      })
      return data
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['posts'] })
      queryClient.invalidateQueries({ queryKey: ['users'] })
    },
  })
}

export function useUpdatePost() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async ({ postId, payload }: { postId: number; payload: PostPayload }) => {
      const form = buildPostFormData(payload)
      const { data } = await api.patch<Post>(`/posts/${postId}/`, form, {
        headers: { 'Content-Type': 'multipart/form-data' },
      })
      return data
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['posts'] })
      queryClient.invalidateQueries({ queryKey: ['users'] })
    },
  })
}

export function useDeletePost() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (postId: number) => {
      await api.delete(`/posts/${postId}/`)
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['posts'] })
      queryClient.invalidateQueries({ queryKey: ['users'] })
    },
  })
}

export function useToggleLike() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async ({ postId, liked }: { postId: number; liked: boolean }) => {
      if (liked) {
        const { data } = await api.delete<{ post_id: number; is_liked_by_user: boolean; like_count: number }>(`/posts/${postId}/like/`)
        return data
      }
      const { data } = await api.post<{ post_id: number; is_liked_by_user: boolean; like_count: number }>(`/posts/${postId}/like/`)
      return data
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['posts'] })
      queryClient.invalidateQueries({ queryKey: ['users'] })
    },
  })
}

export function usePostComments(postId: number, enabled: boolean) {
  return useQuery({
    queryKey: ['comments', postId],
    queryFn: async () => {
      const { data } = await api.get<PaginatedResponse<Comment> | Comment[]>(`/posts/${postId}/comments/`)
      return unwrapList(data)
    },
    enabled,
  })
}

export function useAddComment(postId: number) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (text: string) => {
      const { data } = await api.post<Comment>(`/posts/${postId}/comments/`, { text })
      return data
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['comments', postId] })
      queryClient.invalidateQueries({ queryKey: ['posts'] })
      queryClient.invalidateQueries({ queryKey: ['users'] })
    },
  })
}

export function useDeleteComment(postId: number) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (commentId: number) => {
      await api.delete(`/comments/${commentId}/`)
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['comments', postId] })
      queryClient.invalidateQueries({ queryKey: ['posts'] })
      queryClient.invalidateQueries({ queryKey: ['users'] })
    },
  })
}
