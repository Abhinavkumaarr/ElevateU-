'use client'

import React, { useEffect } from 'react'
import { useRouter } from 'next/navigation'
import { useAuthContext } from '../context/AuthContext'
import { PostSkeleton } from './ui/Skeleton'

export default function ProtectedRoute({ children }: { children: React.ReactNode }) {
  const { user, loading } = useAuthContext()
  const router = useRouter()

  useEffect(() => {
    if (!loading && !user) {
      router.replace('/login')
    }
  }, [loading, user, router])

  if (loading) {
    return (
      <div className="mx-auto max-w-3xl space-y-4 px-4 py-10">
        <PostSkeleton />
        <PostSkeleton />
      </div>
    )
  }

  if (!user) return null
  return <>{children}</>
}
