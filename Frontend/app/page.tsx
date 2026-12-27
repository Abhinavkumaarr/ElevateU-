'use client'

import React, { useState } from 'react'
import Link from 'next/link'
import AppShell from '../src/components/layout/AppShell'
import CreatePostModal from '../src/components/posts/CreatePostModal'
import PostCard from '../src/components/posts/PostCard'
import EmptyState from '../src/components/ui/EmptyState'
import { AwardIcon, PlusIcon, SearchIcon } from '../src/components/ui/Icons'
import { PostSkeleton } from '../src/components/ui/Skeleton'
import { useAuthContext } from '../src/context/AuthContext'
import { usePosts } from '../src/hooks/usePosts'
import { CATEGORIES } from '../src/lib/constants'
import { cn } from '../src/lib/utils'
import type { Post } from '../src/types'

export default function HomePage() {
  const { isAuthenticated } = useAuthContext()
  const [feedMode, setFeedMode] = useState<'all' | 'following'>('all')
  const [category, setCategory] = useState<string>('all')
  const [search, setSearch] = useState('')
  const [isModalOpen, setIsModalOpen] = useState(false)
  const [editingPost, setEditingPost] = useState<Post | null>(null)

  const { data: posts, isLoading, error } = usePosts({ category, feed: feedMode, search })

  const openCreate = () => {
    setEditingPost(null)
    setIsModalOpen(true)
  }

  const openEdit = (post: Post) => {
    setEditingPost(post)
    setIsModalOpen(true)
  }

  return (
    <AppShell>
      <div className="mx-auto max-w-3xl">
        {/* Page Header */}
        <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-semibold tracking-tight text-slate-900">Campus Feed</h1>
            <p className="mt-0.5 text-sm text-slate-500">
              Celebrating student milestones across academics, tech, sports, and arts.
            </p>
          </div>
          {isAuthenticated ? (
            <button
              type="button"
              onClick={openCreate}
              className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white transition hover:bg-indigo-700"
            >
              <PlusIcon className="h-4 w-4" />
              Share Achievement
            </button>
          ) : (
            <Link
              href="/register"
              className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white transition hover:bg-indigo-700"
            >
              Join ElevateU
            </Link>
          )}
        </div>

        {/* Feed Tabs & Search */}
        <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="inline-flex rounded-lg border border-slate-200 bg-white p-1">
            <button
              type="button"
              onClick={() => setFeedMode('all')}
              className={cn(
                'rounded-md px-3.5 py-1.5 text-sm font-medium transition-colors',
                feedMode === 'all' ? 'bg-slate-900 text-white' : 'text-slate-600 hover:text-slate-900'
              )}
            >
              Explore
            </button>
            {isAuthenticated && (
              <button
                type="button"
                onClick={() => setFeedMode('following')}
                className={cn(
                  'rounded-md px-3.5 py-1.5 text-sm font-medium transition-colors',
                  feedMode === 'following'
                    ? 'bg-slate-900 text-white'
                    : 'text-slate-600 hover:text-slate-900'
                )}
              >
                Following
              </button>
            )}
          </div>

          <div className="relative flex-1 sm:max-w-xs">
            <SearchIcon className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search achievements..."
              className="w-full rounded-lg border border-slate-200 bg-white py-2 pl-9 pr-3 text-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-100"
            />
          </div>
        </div>

        {/* Category Pills */}
        <div className="mb-6 flex gap-2 overflow-x-auto pb-1">
          {[{ value: 'all', label: 'All' }, ...CATEGORIES].map((cat) => (
            <button
              key={cat.value}
              type="button"
              onClick={() => setCategory(cat.value)}
              className={cn(
                'shrink-0 rounded-full border px-3 py-1 text-xs font-medium transition-colors',
                category === cat.value
                  ? 'border-indigo-600 bg-indigo-50 text-indigo-700'
                  : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
              )}
            >
              {cat.label}
            </button>
          ))}
        </div>

        {/* Posts List */}
        {isLoading ? (
          <div className="space-y-4">
            <PostSkeleton />
            <PostSkeleton />
            <PostSkeleton />
          </div>
        ) : error ? (
          <div role="alert" className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
            Could not load campus achievements right now. Please try again shortly.
          </div>
        ) : posts && posts.length > 0 ? (
          <div className="space-y-4">
            {posts.map((post) => (
              <PostCard key={post.id} post={post} onEdit={openEdit} />
            ))}
          </div>
        ) : (
          <EmptyState
            icon={<AwardIcon className="h-5 w-5" />}
            title={
              feedMode === 'following'
                ? 'Nothing in your following feed yet'
                : 'No achievements found'
            }
            description={
              feedMode === 'following'
                ? 'Follow talented classmates from Discover to see their latest milestones here.'
                : 'Share the first achievement in this category or broaden your search filter.'
            }
            action={
              feedMode === 'following' ? (
                <Link
                  href="/discover"
                  className="inline-flex rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700"
                >
                  Discover Students
                </Link>
              ) : isAuthenticated ? (
                <button
                  type="button"
                  onClick={openCreate}
                  className="inline-flex rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700"
                >
                  Share Achievement
                </button>
              ) : undefined
            }
          />
        )}
      </div>

      <CreatePostModal
        isOpen={isModalOpen}
        onClose={() => {
          setIsModalOpen(false)
          setEditingPost(null)
        }}
        initialPost={editingPost}
      />
    </AppShell>
  )
}
