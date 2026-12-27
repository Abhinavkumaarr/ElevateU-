'use client'

import React, { useState } from 'react'
import Link from 'next/link'
import AppShell from '../../src/components/layout/AppShell'
import ProtectedRoute from '../../src/components/ProtectedRoute'
import Avatar from '../../src/components/ui/Avatar'
import EmptyState from '../../src/components/ui/EmptyState'
import { BellIcon } from '../../src/components/ui/Icons'
import { Skeleton } from '../../src/components/ui/Skeleton'
import {
  useMarkAllNotificationsRead,
  useMarkNotificationRead,
  useNotifications,
} from '../../src/hooks/useNotifications'
import { cn, formatRelativeTime } from '../../src/lib/utils'
import { useToast } from '../../src/providers/ToastProvider'

function NotificationsContent() {
  const [unreadOnly, setUnreadOnly] = useState(false)
  const { showToast } = useToast()
  const { data: notifications, isLoading } = useNotifications(unreadOnly)
  const { mutateAsync: markRead } = useMarkNotificationRead()
  const { mutateAsync: markAllRead, isPending } = useMarkAllNotificationsRead()

  const handleMarkAll = async () => {
    await markAllRead()
    showToast('All notifications marked as read.', 'success')
  }

  return (
    <div className="mx-auto max-w-3xl">
      <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900">Notifications</h1>
          <p className="mt-0.5 text-sm text-slate-500">
            Likes, comments, new followers, skill endorsements, and event RSVPs.
          </p>
        </div>

        <button
          type="button"
          onClick={handleMarkAll}
          disabled={isPending}
          className="rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
        >
          Mark all read
        </button>
      </div>

      <div className="mb-4 inline-flex rounded-lg border border-slate-200 bg-white p-1">
        <button
          type="button"
          onClick={() => setUnreadOnly(false)}
          className={cn(
            'rounded-md px-3.5 py-1.5 text-sm font-medium',
            !unreadOnly ? 'bg-slate-900 text-white' : 'text-slate-600'
          )}
        >
          All
        </button>
        <button
          type="button"
          onClick={() => setUnreadOnly(true)}
          className={cn(
            'rounded-md px-3.5 py-1.5 text-sm font-medium',
            unreadOnly ? 'bg-slate-900 text-white' : 'text-slate-600'
          )}
        >
          Unread
        </button>
      </div>

      {isLoading ? (
        <div className="space-y-2.5">
          {[1, 2, 3].map((i) => (
            <Skeleton key={i} className="h-16 rounded-xl" />
          ))}
        </div>
      ) : notifications && notifications.length > 0 ? (
        <ul className="divide-y divide-slate-100 overflow-hidden rounded-xl border border-slate-200 bg-white">
          {notifications.map((n) => {
            const href = n.target_event
              ? `/events/${n.target_event}`
              : n.actor
              ? `/profile/${n.actor.id}`
              : '/'
            return (
              <li
                key={n.id}
                className={cn(
                  'flex items-start gap-3 px-4 py-3.5 transition-colors hover:bg-slate-50',
                  !n.is_read && 'bg-indigo-50/40'
                )}
              >
                {n.actor ? (
                  <Avatar src={n.actor.avatar} name={n.actor.full_name} size="sm" />
                ) : (
                  <div className="flex h-9 w-9 items-center justify-center rounded-full bg-slate-100 text-slate-500">
                    <BellIcon className="h-4 w-4" />
                  </div>
                )}

                <div className="min-w-0 flex-1">
                  <Link href={href} className="text-sm text-slate-800 hover:text-indigo-700">
                    {n.message}
                  </Link>
                  <p className="mt-0.5 text-xs text-slate-400">
                    {formatRelativeTime(n.created_at)}
                  </p>
                </div>

                {!n.is_read && (
                  <button
                    type="button"
                    onClick={() => markRead(n.id)}
                    className="shrink-0 rounded-md px-2 py-1 text-xs font-medium text-indigo-600 hover:bg-indigo-50"
                  >
                    Mark read
                  </button>
                )}
              </li>
            )
          })}
        </ul>
      ) : (
        <EmptyState
          icon={<BellIcon className="h-5 w-5" />}
          title="You're all caught up"
          description={
            unreadOnly
              ? 'No unread notifications right now.'
              : 'Interactions on your achievements, skills, and events will show up here.'
          }
        />
      )}
    </div>
  )
}

export default function NotificationsPage() {
  return (
    <AppShell>
      <ProtectedRoute>
        <NotificationsContent />
      </ProtectedRoute>
    </AppShell>
  )
}
