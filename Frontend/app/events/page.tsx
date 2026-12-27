'use client'

import React, { useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import AppShell from '../../src/components/layout/AppShell'
import EmptyState from '../../src/components/ui/EmptyState'
import { CalendarIcon, MapPinIcon, PlusIcon, UsersIcon } from '../../src/components/ui/Icons'
import { Skeleton } from '../../src/components/ui/Skeleton'
import { useAuthContext } from '../../src/context/AuthContext'
import {
  useCreateEvent,
  useEvents,
  useToggleEventRegistration,
} from '../../src/hooks/useEvents'
import { extractApiError } from '../../src/lib/api'
import { CATEGORIES, getCategoryLabel } from '../../src/lib/constants'
import { cn, formatDateTime } from '../../src/lib/utils'
import { useToast } from '../../src/providers/ToastProvider'

export default function EventsPage() {
  const { isAuthenticated } = useAuthContext()
  const router = useRouter()
  const { showToast } = useToast()

  const [scope, setScope] = useState<'upcoming' | 'past' | 'all'>('upcoming')
  const [category, setCategory] = useState('all')
  const [showCreate, setShowCreate] = useState(false)

  const [title, setTitle] = useState('')
  const [description, setDescription] = useState('')
  const [formCategory, setFormCategory] = useState('tech')
  const [startAt, setStartAt] = useState('')
  const [endAt, setEndAt] = useState('')
  const [location, setLocation] = useState('')
  const [capacity, setCapacity] = useState('')

  const { data: events, isLoading, error } = useEvents({ category, scope })
  const { mutateAsync: createEvent, isPending: isCreating } = useCreateEvent()
  const { mutateAsync: toggleReg, isPending: isRegistering } = useToggleEventRegistration()

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault()
    try {
      await createEvent({
        title,
        description,
        category: formCategory,
        start_at: new Date(startAt).toISOString(),
        end_at: endAt ? new Date(endAt).toISOString() : undefined,
        location,
        capacity: capacity ? Number(capacity) : null,
      })
      setTitle('')
      setDescription('')
      setStartAt('')
      setEndAt('')
      setLocation('')
      setCapacity('')
      setShowCreate(false)
      showToast('Event published.', 'success')
    } catch (err) {
      showToast(extractApiError(err, 'Could not create event.'), 'error')
    }
  }

  const handleRegister = async (eventId: number, isRegistered: boolean) => {
    if (!isAuthenticated) {
      router.push('/login')
      return
    }
    try {
      await toggleReg({ eventId, isRegistered })
      showToast(isRegistered ? 'Registration cancelled.' : 'You are registered!', 'success')
    } catch (err) {
      showToast(extractApiError(err, 'Could not update registration.'), 'error')
    }
  }

  return (
    <AppShell>
      <div className="mx-auto max-w-4xl">
        <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
              University Events
            </h1>
            <p className="mt-0.5 text-sm text-slate-500">
              Discover hackathons, workshops, cultural nights, and club meetups.
            </p>
          </div>
          {isAuthenticated && (
            <button
              type="button"
              onClick={() => setShowCreate((s) => !s)}
              className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700"
            >
              <PlusIcon className="h-4 w-4" />
              {showCreate ? 'Close' : 'Host event'}
            </button>
          )}
        </div>

        {showCreate && (
          <form
            onSubmit={handleCreate}
            className="mb-6 space-y-3 rounded-xl border border-slate-200 bg-white p-5"
          >
            <h2 className="text-sm font-semibold text-slate-900">Create campus event</h2>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <input
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Event title"
                className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
                required
              />
              <select
                value={formCategory}
                onChange={(e) => setFormCategory(e.target.value)}
                className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
              >
                {CATEGORIES.map((c) => (
                  <option key={c.value} value={c.value}>
                    {c.label}
                  </option>
                ))}
              </select>
            </div>
            <textarea
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              rows={3}
              placeholder="Event agenda, eligibility, and details..."
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <label className="block text-xs text-slate-600">
                Start date &amp; time
                <input
                  type="datetime-local"
                  value={startAt}
                  onChange={(e) => setStartAt(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  required
                />
              </label>
              <label className="block text-xs text-slate-600">
                End date &amp; time (optional)
                <input
                  type="datetime-local"
                  value={endAt}
                  onChange={(e) => setEndAt(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </label>
            </div>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <input
                value={location}
                onChange={(e) => setLocation(e.target.value)}
                placeholder="Venue / Location"
                className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
              <input
                type="number"
                min={1}
                value={capacity}
                onChange={(e) => setCapacity(e.target.value)}
                placeholder="Max attendees (optional)"
                className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowCreate(false)}
                className="rounded-lg border border-slate-300 px-3.5 py-2 text-sm font-medium text-slate-700"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={isCreating}
                className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700 disabled:bg-indigo-300"
              >
                {isCreating ? 'Publishing...' : 'Publish event'}
              </button>
            </div>
          </form>
        )}

        <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="inline-flex rounded-lg border border-slate-200 bg-white p-1">
            {(
              [
                { value: 'upcoming', label: 'Upcoming' },
                { value: 'past', label: 'Past' },
                { value: 'all', label: 'All' },
              ] as const
            ).map((item) => (
              <button
                key={item.value}
                type="button"
                onClick={() => setScope(item.value)}
                className={cn(
                  'rounded-md px-3.5 py-1.5 text-sm font-medium',
                  scope === item.value
                    ? 'bg-slate-900 text-white'
                    : 'text-slate-600 hover:text-slate-900'
                )}
              >
                {item.label}
              </button>
            ))}
          </div>

          <select
            value={category}
            onChange={(e) => setCategory(e.target.value)}
            className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-700"
          >
            <option value="all">All categories</option>
            {CATEGORIES.map((c) => (
              <option key={c.value} value={c.value}>
                {c.label}
              </option>
            ))}
          </select>
        </div>

        {isLoading ? (
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            {[1, 2, 3, 4].map((i) => (
              <Skeleton key={i} className="h-48 rounded-xl" />
            ))}
          </div>
        ) : error ? (
          <div role="alert" className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
            Could not load campus events.
          </div>
        ) : events && events.length > 0 ? (
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            {events.map((event) => (
              <article
                key={event.id}
                className="flex flex-col rounded-xl border border-slate-200 bg-white p-5 transition-shadow hover:shadow-sm"
              >
                <div className="mb-2 flex items-center justify-between gap-2">
                  <span className="rounded-full bg-indigo-50 px-2.5 py-0.5 text-xs font-medium text-indigo-700">
                    {getCategoryLabel(event.category)}
                  </span>
                  <span className="text-xs font-medium text-slate-500">
                    {formatDateTime(event.start_at)}
                  </span>
                </div>

                <Link
                  href={`/events/${event.id}`}
                  className="text-base font-semibold text-slate-900 hover:text-indigo-600"
                >
                  {event.title}
                </Link>
                <p className="mt-1.5 line-clamp-2 flex-1 text-sm text-slate-600">
                  {event.description || 'No description provided.'}
                </p>

                <div className="mt-3 space-y-1 text-xs text-slate-500">
                  {event.location && (
                    <p className="flex items-center gap-1.5">
                      <MapPinIcon className="h-3.5 w-3.5" />
                      {event.location}
                    </p>
                  )}
                  <p className="flex items-center gap-1.5">
                    <UsersIcon className="h-3.5 w-3.5" />
                    {event.attendees_count}
                    {event.capacity ? ` / ${event.capacity}` : ''} attending
                  </p>
                </div>

                <div className="mt-4 flex items-center justify-between border-t border-slate-100 pt-3">
                  <Link
                    href={`/events/${event.id}`}
                    className="text-xs font-medium text-indigo-600 hover:underline"
                  >
                    View details
                  </Link>
                  <button
                    type="button"
                    disabled={isRegistering}
                    onClick={() => handleRegister(event.id, event.is_registered)}
                    className={cn(
                      'rounded-lg px-3.5 py-1.5 text-xs font-medium transition-colors',
                      event.is_registered
                        ? 'border border-slate-300 text-slate-700 hover:bg-slate-50'
                        : 'bg-indigo-600 text-white hover:bg-indigo-700'
                    )}
                  >
                    {event.is_registered ? 'Registered' : 'RSVP'}
                  </button>
                </div>
              </article>
            ))}
          </div>
        ) : (
          <EmptyState
            icon={<CalendarIcon className="h-5 w-5" />}
            title="No events scheduled"
            description="Check back soon or host a campus workshop, competition, or meetup."
          />
        )}
      </div>
    </AppShell>
  )
}
