'use client'

import React from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import AppShell from '../../../src/components/layout/AppShell'
import Avatar from '../../../src/components/ui/Avatar'
import { CalendarIcon, MapPinIcon, UsersIcon } from '../../../src/components/ui/Icons'
import { Skeleton } from '../../../src/components/ui/Skeleton'
import { useAuthContext } from '../../../src/context/AuthContext'
import { useEventDetail, useToggleEventRegistration } from '../../../src/hooks/useEvents'
import { extractApiError } from '../../../src/lib/api'
import { getCategoryLabel } from '../../../src/lib/constants'
import { cn, formatDateTime } from '../../../src/lib/utils'
import { useToast } from '../../../src/providers/ToastProvider'

export default function EventDetailPage({ params }: { params: { id: string } }) {
  const { isAuthenticated } = useAuthContext()
  const router = useRouter()
  const { showToast } = useToast()
  const { data: event, isLoading, error } = useEventDetail(params.id)
  const { mutateAsync: toggleReg, isPending } = useToggleEventRegistration()

  const handleToggle = async () => {
    if (!event) return
    if (!isAuthenticated) {
      router.push('/login')
      return
    }
    try {
      await toggleReg({ eventId: event.id, isRegistered: event.is_registered })
      showToast(event.is_registered ? 'Registration cancelled.' : 'Registered for event!', 'success')
    } catch (err) {
      showToast(extractApiError(err, 'Could not update registration.'), 'error')
    }
  }

  return (
    <AppShell>
      <div className="mx-auto max-w-3xl">
        <Link href="/events" className="mb-4 inline-block text-sm font-medium text-indigo-600 hover:underline">
          ← Back to events
        </Link>

        {isLoading ? (
          <Skeleton className="h-64 rounded-xl" />
        ) : error || !event ? (
          <div role="alert" className="rounded-xl border border-red-200 bg-red-50 p-6 text-sm text-red-700">
            Event not found.
          </div>
        ) : (
          <article className="rounded-xl border border-slate-200 bg-white p-6">
            {event.image && (
              <img
                src={event.image}
                alt={event.title}
                className="mb-5 max-h-72 w-full rounded-lg border border-slate-200 object-cover"
              />
            )}

            <div className="flex flex-wrap items-start justify-between gap-4">
              <div>
                <span className="rounded-full bg-indigo-50 px-2.5 py-0.5 text-xs font-medium text-indigo-700">
                  {getCategoryLabel(event.category)}
                </span>
                <h1 className="mt-2 text-2xl font-semibold text-slate-900">{event.title}</h1>
              </div>

              <button
                type="button"
                disabled={isPending}
                onClick={handleToggle}
                className={cn(
                  'rounded-lg px-5 py-2 text-sm font-medium transition-colors',
                  event.is_registered
                    ? 'border border-slate-300 text-slate-700 hover:bg-slate-50'
                    : 'bg-indigo-600 text-white hover:bg-indigo-700'
                )}
              >
                {event.is_registered ? 'Cancel RSVP' : 'Register / RSVP'}
              </button>
            </div>

            <div className="mt-5 grid grid-cols-1 gap-3 rounded-lg bg-slate-50 p-4 text-sm text-slate-700 sm:grid-cols-3">
              <div className="flex items-center gap-2">
                <CalendarIcon className="h-4 w-4 text-slate-500" />
                <span>{formatDateTime(event.start_at)}</span>
              </div>
              <div className="flex items-center gap-2">
                <MapPinIcon className="h-4 w-4 text-slate-500" />
                <span>{event.location || 'Campus TBA'}</span>
              </div>
              <div className="flex items-center gap-2">
                <UsersIcon className="h-4 w-4 text-slate-500" />
                <span>
                  {event.attendees_count}
                  {event.capacity ? ` / ${event.capacity}` : ''} registered
                </span>
              </div>
            </div>

            <p className="mt-5 text-sm leading-relaxed text-slate-700 whitespace-pre-line">
              {event.description || 'No additional details provided.'}
            </p>

            <div className="mt-6 flex items-center gap-3 border-t border-slate-100 pt-4">
              <Avatar src={event.organizer.avatar} name={event.organizer.full_name} size="sm" />
              <div className="text-sm">
                <p className="text-xs text-slate-500">Organized by</p>
                <Link
                  href={`/profile/${event.organizer.id}`}
                  className="font-medium text-slate-900 hover:text-indigo-600"
                >
                  {event.organizer.full_name}
                </Link>
              </div>
            </div>
          </article>
        )}
      </div>
    </AppShell>
  )
}
