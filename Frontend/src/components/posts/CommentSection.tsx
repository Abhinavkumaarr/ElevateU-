'use client'

import React, { useState } from 'react'
import Link from 'next/link'
import { useAuthContext } from '../../context/AuthContext'
import { useAddComment, useDeleteComment, usePostComments } from '../../hooks/usePosts'
import { extractApiError } from '../../lib/api'
import { formatRelativeTime } from '../../lib/utils'
import { useToast } from '../../providers/ToastProvider'
import Avatar from '../ui/Avatar'
import { TrashIcon } from '../ui/Icons'

interface CommentSectionProps {
  postId: number
  isOpen: boolean
}

export default function CommentSection({ postId, isOpen }: CommentSectionProps) {
  const { user, isAuthenticated } = useAuthContext()
  const { showToast } = useToast()
  const { data: comments, isLoading } = usePostComments(postId, isOpen)
  const { mutateAsync: addComment, isPending: isAdding } = useAddComment(postId)
  const { mutateAsync: deleteComment } = useDeleteComment(postId)
  const [text, setText] = useState('')

  if (!isOpen) return null

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!text.trim()) return
    try {
      await addComment(text.trim())
      setText('')
    } catch (err) {
      showToast(extractApiError(err, 'Could not post comment.'), 'error')
    }
  }

  const handleDelete = async (commentId: number) => {
    try {
      await deleteComment(commentId)
      showToast('Comment removed.', 'info')
    } catch (err) {
      showToast(extractApiError(err, 'Could not delete comment.'), 'error')
    }
  }

  return (
    <div className="mt-4 space-y-3 border-t border-slate-100 pt-4">
      {isLoading ? (
        <p className="text-xs text-slate-500">Loading comments...</p>
      ) : comments && comments.length > 0 ? (
        <ul className="space-y-2.5">
          {comments.map((comment) => (
            <li key={comment.id} className="flex items-start gap-2.5">
              <Link href={`/profile/${comment.user.id}`}>
                <Avatar src={comment.user.avatar} name={comment.user.full_name} size="xs" />
              </Link>
              <div className="min-w-0 flex-1 rounded-lg bg-slate-50 px-3 py-2">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5 text-xs">
                    <Link
                      href={`/profile/${comment.user.id}`}
                      className="font-semibold text-slate-900 hover:text-indigo-600"
                    >
                      {comment.user.full_name}
                    </Link>
                    <span className="text-slate-400">{formatRelativeTime(comment.created_at)}</span>
                  </div>
                  {user?.id === comment.user.id && (
                    <button
                      type="button"
                      onClick={() => handleDelete(comment.id)}
                      aria-label="Delete comment"
                      className="text-slate-400 hover:text-red-600"
                    >
                      <TrashIcon className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>
                <p className="mt-1 text-sm text-slate-700 whitespace-pre-line">{comment.text}</p>
              </div>
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-xs text-slate-500">No comments yet. Start the conversation!</p>
      )}

      {isAuthenticated ? (
        <form onSubmit={handleSubmit} className="flex gap-2">
          <input
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder="Write a comment..."
            maxLength={1500}
            className="min-w-0 flex-1 rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-100"
          />
          <button
            type="submit"
            disabled={isAdding || !text.trim()}
            className="rounded-lg bg-indigo-600 px-3.5 py-2 text-sm font-medium text-white hover:bg-indigo-700 disabled:bg-indigo-300"
          >
            {isAdding ? '...' : 'Post'}
          </button>
        </form>
      ) : (
        <p className="text-xs text-slate-500">
          <Link href="/login" className="font-medium text-indigo-600 hover:underline">
            Sign in
          </Link>{' '}
          to join the discussion.
        </p>
      )}
    </div>
  )
}
