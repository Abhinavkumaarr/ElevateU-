'use client'

import React, { useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useAuthContext } from '../../context/AuthContext'
import { useDeletePost, useToggleLike } from '../../hooks/usePosts'
import { extractApiError } from '../../lib/api'
import { getCategoryLabel } from '../../lib/constants'
import { cn, formatRelativeTime } from '../../lib/utils'
import { useToast } from '../../providers/ToastProvider'
import type { Post } from '../../types'
import Avatar from '../ui/Avatar'
import ConfirmDialog from '../ui/ConfirmDialog'
import { CheckCircleIcon, EditIcon, HeartIcon, MessageIcon, TrashIcon } from '../ui/Icons'
import CommentSection from './CommentSection'

interface PostCardProps {
  post: Post
  onEdit?: (post: Post) => void
}

export default function PostCard({ post, onEdit }: PostCardProps) {
  const { user, isAuthenticated } = useAuthContext()
  const router = useRouter()
  const { showToast } = useToast()
  const { mutateAsync: toggleLike, isPending: isLiking } = useToggleLike()
  const { mutateAsync: deletePost, isPending: isDeleting } = useDeletePost()

  const [showComments, setShowComments] = useState(false)
  const [confirmOpen, setConfirmOpen] = useState(false)

  const isOwner = user?.id === post.user.id

  const handleLike = async () => {
    if (!isAuthenticated) {
      router.push('/login')
      return
    }
    try {
      await toggleLike({ postId: post.id, liked: post.is_liked_by_user })
    } catch (err) {
      showToast(extractApiError(err, 'Could not update like.'), 'error')
    }
  }

  const handleDelete = async () => {
    try {
      await deletePost(post.id)
      setConfirmOpen(false)
      showToast('Post deleted.', 'success')
    } catch (err) {
      showToast(extractApiError(err, 'Could not delete post.'), 'error')
    }
  }

  return (
    <article className="rounded-xl border border-slate-200 bg-white p-5 transition-shadow hover:shadow-sm">
      {/* Header */}
      <div className="flex items-start justify-between gap-3">
        <div className="flex min-w-0 items-center gap-3">
          <Link href={`/profile/${post.user.id}`}>
            <Avatar src={post.user.avatar} name={post.user.full_name} size="md" />
          </Link>
          <div className="min-w-0">
            <div className="flex items-center gap-1.5">
              <Link
                href={`/profile/${post.user.id}`}
                className="truncate text-sm font-semibold text-slate-900 hover:text-indigo-600"
              >
                {post.user.full_name}
              </Link>
              {post.user.campus_verified && (
                <span title="Verified campus student" className="text-indigo-600">
                  <CheckCircleIcon className="h-3.5 w-3.5" />
                </span>
              )}
            </div>
            <p className="truncate text-xs text-slate-500">
              @{post.user.username} · {formatRelativeTime(post.created_at)}
            </p>
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-1.5">
          {post.category && (
            <span className="rounded-full bg-indigo-50 px-2.5 py-0.5 text-xs font-medium text-indigo-700">
              {getCategoryLabel(post.category)}
            </span>
          )}
          {isOwner && (
            <>
              {onEdit && (
                <button
                  type="button"
                  onClick={() => onEdit(post)}
                  aria-label="Edit post"
                  className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                >
                  <EditIcon className="h-4 w-4" />
                </button>
              )}
              <button
                type="button"
                onClick={() => setConfirmOpen(true)}
                aria-label="Delete post"
                className="rounded-lg p-1.5 text-slate-400 hover:bg-red-50 hover:text-red-600"
              >
                <TrashIcon className="h-4 w-4" />
              </button>
            </>
          )}
        </div>
      </div>

      {/* Body */}
      <h2 className="mt-4 text-base font-semibold text-slate-900 sm:text-lg">{post.title}</h2>
      <p className="mt-1.5 text-sm leading-relaxed text-slate-700 whitespace-pre-line">
        {post.description}
      </p>

      {post.image && (
        <div className="mt-3 overflow-hidden rounded-lg border border-slate-200 bg-slate-100">
          <img
            src={post.image}
            alt={post.title}
            loading="lazy"
            className="max-h-[420px] w-full object-cover"
          />
        </div>
      )}

      {/* Actions */}
      <div className="mt-4 flex items-center gap-2 border-t border-slate-100 pt-3">
        <button
          type="button"
          onClick={handleLike}
          disabled={isLiking}
          aria-pressed={post.is_liked_by_user}
          className={cn(
            'inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-sm font-medium transition-colors',
            post.is_liked_by_user
              ? 'bg-rose-50 text-rose-600'
              : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
          )}
        >
          <HeartIcon filled={post.is_liked_by_user} className="h-4 w-4" />
          <span>{post.like_count}</span>
        </button>

        <button
          type="button"
          onClick={() => setShowComments((s) => !s)}
          aria-expanded={showComments}
          className={cn(
            'inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-sm font-medium transition-colors',
            showComments
              ? 'bg-indigo-50 text-indigo-700'
              : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
          )}
        >
          <MessageIcon className="h-4 w-4" />
          <span>{post.comment_count}</span>
        </button>
      </div>

      <CommentSection postId={post.id} isOpen={showComments} />

      <ConfirmDialog
        isOpen={confirmOpen}
        title="Delete achievement post?"
        description="This action cannot be undone. All likes and comments on this post will also be removed."
        confirmLabel="Delete post"
        isLoading={isDeleting}
        onConfirm={handleDelete}
        onCancel={() => setConfirmOpen(false)}
      />
    </article>
  )
}
