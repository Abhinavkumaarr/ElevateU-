'use client'

import React, { useState } from 'react'
import Link from 'next/link'
import AppShell from '../../src/components/layout/AppShell'
import Avatar from '../../src/components/ui/Avatar'
import EmptyState from '../../src/components/ui/EmptyState'
import { CheckCircleIcon, TrophyIcon } from '../../src/components/ui/Icons'
import { Skeleton } from '../../src/components/ui/Skeleton'
import { useLeaderboard } from '../../src/hooks/useLeaderboard'
import { CATEGORIES, LEADERBOARD_PERIODS, getCategoryLabel } from '../../src/lib/constants'
import { cn } from '../../src/lib/utils'

export default function LeaderboardPage() {
  const [field, setField] = useState('all')
  const [period, setPeriod] = useState('all_time')

  const { data, isLoading, error } = useLeaderboard(field, period)
  const rankings = data?.results || []
  const weights = data?.weights || { like: 2, comment: 3, follow: 5 }
  const topThree = rankings.slice(0, 3)

  return (
    <AppShell>
      <div className="mx-auto max-w-4xl">
        <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
              Campus Leaderboard
            </h1>
            <p className="mt-0.5 text-sm text-slate-500">
              Recognizing active contributors across university disciplines.
            </p>
          </div>
          <div className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs text-slate-600">
            Score: <strong className="text-slate-900">Likes × {weights.like}</strong> +{' '}
            <strong className="text-slate-900">Comments × {weights.comment}</strong> +{' '}
            <strong className="text-slate-900">Followers × {weights.follow}</strong>
          </div>
        </div>

        {/* Period & Category Filters */}
        <div className="mb-6 space-y-3">
          <div className="inline-flex rounded-lg border border-slate-200 bg-white p-1">
            {LEADERBOARD_PERIODS.map((p) => (
              <button
                key={p.value}
                type="button"
                onClick={() => setPeriod(p.value)}
                className={cn(
                  'rounded-md px-3.5 py-1.5 text-sm font-medium transition-colors',
                  period === p.value
                    ? 'bg-slate-900 text-white'
                    : 'text-slate-600 hover:text-slate-900'
                )}
              >
                {p.label}
              </button>
            ))}
          </div>

          <div className="flex gap-2 overflow-x-auto pb-1">
            {[{ value: 'all', label: 'Overall' }, ...CATEGORIES].map((cat) => (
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
        </div>

        {isLoading ? (
          <div className="space-y-3">
            {[1, 2, 3, 4].map((i) => (
              <Skeleton key={i} className="h-16 rounded-xl" />
            ))}
          </div>
        ) : error ? (
          <div role="alert" className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
            Could not load leaderboard rankings right now.
          </div>
        ) : rankings.length === 0 ? (
          <EmptyState
            icon={<TrophyIcon className="h-5 w-5" />}
            title="No rankings calculated yet"
            description="Rankings populate automatically from real student engagement (likes, comments, and followers)."
          />
        ) : (
          <>
            {/* Top 3 Highlights */}
            {topThree.length > 0 && (
              <div className="mb-6 grid grid-cols-1 gap-4 sm:grid-cols-3">
                {topThree.map((entry) => (
                  <Link
                    key={entry.id}
                    href={`/profile/${entry.user.id}`}
                    className={cn(
                      'flex flex-col items-center rounded-xl border bg-white p-5 text-center transition hover:shadow-sm',
                      entry.rank === 1 ? 'border-amber-300' : 'border-slate-200'
                    )}
                  >
                    <span
                      className={cn(
                        'mb-3 rounded-full px-2.5 py-0.5 text-xs font-semibold',
                        entry.rank === 1 && 'bg-amber-100 text-amber-800',
                        entry.rank === 2 && 'bg-slate-100 text-slate-700',
                        entry.rank >= 3 && 'bg-orange-50 text-orange-800'
                      )}
                    >
                      Rank #{entry.rank}
                    </span>
                    <Avatar src={entry.user.avatar} name={entry.user.full_name} size="lg" />
                    <p className="mt-3 text-sm font-semibold text-slate-900">
                      {entry.user.full_name}
                    </p>
                    <p className="text-xs text-slate-500">
                      {getCategoryLabel(entry.user.field_of_interest)}
                    </p>
                    <p className="mt-2 text-lg font-bold text-indigo-600">
                      {entry.score} <span className="text-xs font-medium text-slate-500">pts</span>
                    </p>
                  </Link>
                ))}
              </div>
            )}

            {/* Rankings Table */}
            <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white">
              <table className="min-w-full divide-y divide-slate-200 text-sm">
                <thead className="bg-slate-50 text-left text-xs font-semibold uppercase tracking-wide text-slate-500">
                  <tr>
                    <th className="px-4 py-3">Rank</th>
                    <th className="px-4 py-3">Student</th>
                    <th className="hidden px-4 py-3 sm:table-cell">Likes</th>
                    <th className="hidden px-4 py-3 sm:table-cell">Comments</th>
                    <th className="hidden px-4 py-3 sm:table-cell">Followers</th>
                    <th className="px-4 py-3 text-right">Score</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {rankings.map((entry) => (
                    <tr key={entry.id} className="hover:bg-slate-50">
                      <td className="px-4 py-3 font-semibold text-slate-700">#{entry.rank}</td>
                      <td className="px-4 py-3">
                        <Link
                          href={`/profile/${entry.user.id}`}
                          className="flex items-center gap-2.5"
                        >
                          <Avatar src={entry.user.avatar} name={entry.user.full_name} size="sm" />
                          <div>
                            <p className="flex items-center gap-1 font-medium text-slate-900 hover:text-indigo-600">
                              {entry.user.full_name}
                              {entry.user.campus_verified && (
                                <CheckCircleIcon className="h-3.5 w-3.5 text-indigo-600" />
                              )}
                            </p>
                            <p className="text-xs text-slate-500">@{entry.user.username}</p>
                          </div>
                        </Link>
                      </td>
                      <td className="hidden px-4 py-3 text-slate-600 sm:table-cell">
                        {entry.total_likes}
                      </td>
                      <td className="hidden px-4 py-3 text-slate-600 sm:table-cell">
                        {entry.total_comments}
                      </td>
                      <td className="hidden px-4 py-3 text-slate-600 sm:table-cell">
                        {entry.total_follows}
                      </td>
                      <td className="px-4 py-3 text-right font-semibold text-indigo-600">
                        {entry.score}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        )}
      </div>
    </AppShell>
  )
}
