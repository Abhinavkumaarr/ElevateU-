'use client'

import React, { useState } from 'react'
import AppShell from '../../src/components/layout/AppShell'
import Avatar from '../../src/components/ui/Avatar'
import EmptyState from '../../src/components/ui/EmptyState'
import { CheckCircleIcon, SearchIcon, UsersIcon } from '../../src/components/ui/Icons'
import { Skeleton } from '../../src/components/ui/Skeleton'
import { useAuthContext } from '../../src/context/AuthContext'
import { useStudents, useToggleFollow } from '../../src/hooks/useUsers'
import { extractApiError } from '../../src/lib/api'
import { CATEGORIES, getCategoryLabel } from '../../src/lib/constants'
import { cn } from '../../src/lib/utils'
import { useToast } from '../../src/providers/ToastProvider'
import Link from 'next/link'
import { useRouter } from 'next/navigation'

export default function DiscoverPage() {
  const { user, isAuthenticated } = useAuthContext()
  const router = useRouter()
  const { showToast } = useToast()
  const [search, setSearch] = useState('')
  const [field, setField] = useState('all')

  const { data: students, isLoading, error } = useStudents({ search, field })
  const { mutateAsync: toggleFollow, isPending } = useToggleFollow()

  const handleFollow = async (targetId: number, isFollowing: boolean) => {
    if (!isAuthenticated) {
      router.push('/login')
      return
    }
    try {
      await toggleFollow({ userId: targetId, isFollowing })
      showToast(isFollowing ? 'Unfollowed student.' : 'Now following student.', 'success')
    } catch (err) {
      showToast(extractApiError(err, 'Could not update follow status.'), 'error')
    }
  }

  return (
    <AppShell>
      <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
            Discover Students
          </h1>
          <p className="mt-0.5 text-sm text-slate-500">
            Find and connect with talented peers across disciplines.
          </p>
        </div>

        <div className="relative w-full sm:max-w-xs">
          <SearchIcon className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search name, skill, or major..."
            className="w-full rounded-lg border border-slate-200 bg-white py-2 pl-9 pr-3 text-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-100"
          />
        </div>
      </div>

      <div className="mb-6 flex gap-2 overflow-x-auto pb-1">
        {[{ value: 'all', label: 'All Fields' }, ...CATEGORIES].map((cat) => (
          <button
            key={cat.value}
            type="button"
            onClick={() => setField(cat.value)}
            className={cn(
              'shrink-0 rounded-full border px-3 py-1 text-xs font-medium transition-colors',
              field === cat.value
                ? 'border-indigo-600 bg-indigo-50 text-indigo-700'
                : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
            )}
          >
            {cat.label}
          </button>
        ))}
      </div>

      {isLoading ? (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {[1, 2, 3, 4, 5, 6].map((i) => (
            <Skeleton key={i} className="h-48 rounded-xl" />
          ))}
        </div>
      ) : error ? (
        <div role="alert" className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
          Failed to load students. Please try again.
        </div>
      ) : students && students.length > 0 ? (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {students.map((student) => {
            const isSelf = user?.id === student.id
            return (
              <div
                key={student.id}
                className="flex flex-col rounded-xl border border-slate-200 bg-white p-5 transition-shadow hover:shadow-sm"
              >
                <div className="flex items-start gap-3">
                  <Link href={`/profile/${student.id}`}>
                    <Avatar src={student.avatar} name={student.full_name} size="lg" />
                  </Link>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1">
                      <Link
                        href={`/profile/${student.id}`}
                        className="truncate text-sm font-semibold text-slate-900 hover:text-indigo-600"
                      >
                        {student.full_name}
                      </Link>
                      {student.campus_verified && (
                        <CheckCircleIcon className="h-3.5 w-3.5 shrink-0 text-indigo-600" />
                      )}
                    </div>
                    <p className="truncate text-xs text-slate-500">@{student.username}</p>
                    <span className="mt-1.5 inline-block rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-700">
                      {getCategoryLabel(student.field_of_interest)}
                    </span>
                  </div>
                </div>

                <p className="mt-3 line-clamp-2 flex-1 text-xs leading-relaxed text-slate-600">
                  {student.bio || student.department || 'Campus student on ElevateU'}
                </p>

                <div className="mt-4 flex items-center justify-between border-t border-slate-100 pt-3">
                  <div className="flex gap-3 text-xs text-slate-500">
                    <span>
                      <strong className="font-semibold text-slate-900">
                        {student.followers_count}
                      </strong>{' '}
                      followers
                    </span>
                    <span>
                      <strong className="font-semibold text-slate-900">
                        {student.posts_count}
                      </strong>{' '}
                      posts
                    </span>
                  </div>

                  {!isSelf && (
                    <button
                      type="button"
                      disabled={isPending}
                      onClick={() => handleFollow(student.id, student.is_following)}
                      className={cn(
                        'rounded-lg px-3 py-1.5 text-xs font-medium transition-colors',
                        student.is_following
                          ? 'border border-slate-300 text-slate-700 hover:bg-slate-50'
                          : 'bg-indigo-600 text-white hover:bg-indigo-700'
                      )}
                    >
                      {student.is_following ? 'Following' : 'Follow'}
                    </button>
                  )}
                </div>
              </div>
            )
          })}
        </div>
      ) : (
        <EmptyState
          icon={<UsersIcon className="h-5 w-5" />}
          title="No students match your search"
          description="Try a different keyword or select another field of interest."
        />
      )}
    </AppShell>
  )
}
