'use client'

import React from 'react'
import Link from 'next/link'
import { useUserFollowers, useUserFollowing } from '../../hooks/useUsers'
import Avatar from '../ui/Avatar'

interface Props {
  isOpen: boolean
  userId: number | string
  mode: 'followers' | 'following'
  onClose: () => void
}

export default function ConnectionsModal({ isOpen, userId, mode, onClose }: Props) {
  const followers = useUserFollowers(userId, isOpen && mode === 'followers')
  const following = useUserFollowing(userId, isOpen && mode === 'following')
  const query = mode === 'followers' ? followers : following

  if (!isOpen) return null

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 px-4">
      <div
        role="dialog"
        aria-modal="true"
        className="flex max-h-[80vh] w-full max-w-md flex-col rounded-xl border border-slate-200 bg-white shadow-xl"
      >
        <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
          <h3 className="text-base font-semibold capitalize text-slate-900">{mode}</h3>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
          >
            ✕
          </button>
        </div>

        <div className="overflow-y-auto p-4">
          {query.isLoading ? (
            <p className="py-6 text-center text-sm text-slate-500">Loading...</p>
          ) : query.data && query.data.length > 0 ? (
            <ul className="space-y-2">
              {query.data.map((person) => (
                <li key={person.id}>
                  <Link
                    href={`/profile/${person.id}`}
                    onClick={onClose}
                    className="flex items-center gap-3 rounded-lg p-2 hover:bg-slate-50"
                  >
                    <Avatar src={person.avatar} name={person.full_name} size="sm" />
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium text-slate-900">
                        {person.full_name}
                      </p>
                      <p className="truncate text-xs text-slate-500">@{person.username}</p>
                    </div>
                  </Link>
                </li>
              ))}
            </ul>
          ) : (
            <p className="py-8 text-center text-sm text-slate-500">
              {mode === 'followers' ? 'No followers yet.' : 'Not following anyone yet.'}
            </p>
          )}
        </div>
      </div>
    </div>
  )
}
