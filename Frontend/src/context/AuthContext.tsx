'use client'

import React, { createContext, useCallback, useContext, useEffect, useState } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { api, clearTokens, getAccessToken, getRefreshToken, setTokens } from '../lib/api'
import type { AuthResponse, UserPrivate } from '../types'

interface AuthContextValue {
  user: UserPrivate | null
  isAuthenticated: boolean
  loading: boolean
  login: (identifier: string, password: string) => Promise<UserPrivate>
  logout: () => Promise<void>
  setSession: (auth: AuthResponse) => void
  refreshUser: () => Promise<void>
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined)

async function fetchMe(): Promise<UserPrivate> {
  const { data } = await api.get<UserPrivate>('/auth/me/')
  return data
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const queryClient = useQueryClient()
  const [hasToken, setHasToken] = useState(false)
  const [hydrated, setHydrated] = useState(false)

  useEffect(() => {
    setHasToken(Boolean(getAccessToken()))
    setHydrated(true)
  }, [])

  const {
    data: user,
    isLoading: isQueryLoading,
    isError,
    refetch,
  } = useQuery({
    queryKey: ['auth', 'me'],
    queryFn: fetchMe,
    enabled: hydrated && hasToken,
    retry: false,
    staleTime: 5 * 60 * 1000,
  })

  // If /auth/me/ fails (invalid/expired tokens), clear session cleanly
  useEffect(() => {
    if (isError && hasToken) {
      clearTokens()
      setHasToken(false)
      queryClient.setQueryData(['auth', 'me'], null)
    }
  }, [isError, hasToken, queryClient])

  const setSession = useCallback(
    (auth: AuthResponse) => {
      setTokens(auth.access, auth.refresh)
      setHasToken(true)
      queryClient.setQueryData(['auth', 'me'], auth.user)
    },
    [queryClient]
  )

  const login = useCallback(
    async (identifier: string, password: string): Promise<UserPrivate> => {
      const payload = identifier.includes('@')
        ? { email: identifier.trim().toLowerCase(), password }
        : { username: identifier.trim(), password }
      const { data } = await api.post<AuthResponse>('/auth/login/', payload)
      setSession(data)
      return data.user
    },
    [setSession]
  )

  const logout = useCallback(async () => {
    const refresh = getRefreshToken()
    try {
      if (refresh) {
        await api.post('/auth/logout/', { refresh })
      }
    } catch {
      // Clear local session regardless of server logout response
    } finally {
      clearTokens()
      setHasToken(false)
      queryClient.setQueryData(['auth', 'me'], null)
      queryClient.removeQueries({ queryKey: ['posts'] })
    }
  }, [queryClient])

  const refreshUser = useCallback(async () => {
    if (!getAccessToken()) return
    await refetch()
  }, [refetch])

  const loading = !hydrated || (hasToken && isQueryLoading)

  return (
    <AuthContext.Provider
      value={{
        user: user ?? null,
        isAuthenticated: Boolean(user),
        loading,
        login,
        logout,
        setSession,
        refreshUser,
      }}
    >
      {children}
    </AuthContext.Provider>
  )
}

export function useAuthContext(): AuthContextValue {
  const ctx = useContext(AuthContext)
  if (!ctx) {
    throw new Error('useAuthContext must be used within AuthProvider')
  }
  return ctx
}
