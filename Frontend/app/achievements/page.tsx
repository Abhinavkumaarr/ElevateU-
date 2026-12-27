'use client'

import React, { useState } from 'react'
import Link from 'next/link'
import AppShell from '../../src/components/layout/AppShell'
import Avatar from '../../src/components/ui/Avatar'
import EmptyState from '../../src/components/ui/EmptyState'
import { AwardIcon, ExternalLinkIcon, PlusIcon, TrashIcon } from '../../src/components/ui/Icons'
import { Skeleton } from '../../src/components/ui/Skeleton'
import { useAuthContext } from '../../src/context/AuthContext'
import {
  useAchievements,
  useCreateAchievement,
  useDeleteAchievement,
} from '../../src/hooks/useAchievements'
import { extractApiError } from '../../src/lib/api'
import { CATEGORIES, getCategoryLabel } from '../../src/lib/constants'
import { cn } from '../../src/lib/utils'
import { useToast } from '../../src/providers/ToastProvider'

export default function AchievementsPage() {
  const { user, isAuthenticated } = useAuthContext()
  const { showToast } = useToast()
  const [category, setCategory] = useState('all')
  const [mineOnly, setMineOnly] = useState(false)
  const [showForm, setShowForm] = useState(false)

  const [title, setTitle] = useState('')
  const [description, setDescription] = useState('')
  const [formCategory, setFormCategory] = useState('academics')
  const [dateAchieved, setDateAchieved] = useState('')
  const [proofUrl, setProofUrl] = useState('')

  const { data: items, isLoading, error } = useAchievements({ category, mine: mineOnly })
  const { mutateAsync: createAchievement, isPending } = useCreateAchievement()
  const { mutateAsync: deleteAchievement } = useDeleteAchievement()

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    try {
      await createAchievement({
        title,
        description,
        category: formCategory,
        date_achieved: dateAchieved || undefined,
        proof_url: proofUrl || undefined,
      })
      setTitle('')
      setDescription('')
      setDateAchieved('')
      setProofUrl('')
      setShowForm(false)
      showToast('Milestone added to your portfolio.', 'success')
    } catch (err) {
      showToast(extractApiError(err, 'Could not create milestone.'), 'error')
    }
  }

  const handleDelete = async (id: number) => {
    try {
      await deleteAchievement(id)
      showToast('Milestone deleted.', 'info')
    } catch (err) {
      showToast(extractApiError(err, 'Could not delete milestone.'), 'error')
    }
  }

  return (
    <AppShell>
      <div className="mx-auto max-w-3xl">
        <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-semibold tracking-tight text-slate-900">Milestones</h1>
            <p className="mt-0.5 text-sm text-slate-500">
              Verified certifications, awards, and portfolio highlights from students.
            </p>
          </div>
          {isAuthenticated && (
            <button
              type="button"
              onClick={() => setShowForm((s) => !s)}
              className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700"
            >
              <PlusIcon className="h-4 w-4" />
              {showForm ? 'Close form' : 'Add milestone'}
            </button>
          )}
        </div>

        {showForm && (
          <form
            onSubmit={handleSubmit}
            className="mb-6 space-y-3 rounded-xl border border-slate-200 bg-white p-5"
          >
            <h2 className="text-sm font-semibold text-slate-900">New portfolio milestone</h2>
            <input
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Title (e.g., Dean's List 2026)"
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              required
            />
            <textarea
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              rows={3}
              placeholder="Brief summary or recognition details..."
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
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
              <input
                type="date"
                value={dateAchieved}
                onChange={(e) => setDateAchieved(e.target.value)}
                className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
              <input
                type="url"
                value={proofUrl}
                onChange={(e) => setProofUrl(e.target.value)}
                placeholder="Proof URL (optional)"
                className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowForm(false)}
                className="rounded-lg border border-slate-300 px-3.5 py-2 text-sm font-medium text-slate-700"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={isPending}
                className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700 disabled:bg-indigo-300"
              >
                {isPending ? 'Saving...' : 'Save milestone'}
              </button>
            </div>
          </form>
        )}

        <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
          <div className="flex gap-2 overflow-x-auto pb-1">
            {[{ value: 'all', label: 'All' }, ...CATEGORIES].map((cat) => (
              <button
                key={cat.value}
                type="button"
                onClick={() => setCategory(cat.value)}
                className={cn(
                  'shrink-0 rounded-full border px-3 py-1 text-xs font-medium',
                  category === cat.value
                    ? 'border-indigo-600 bg-indigo-50 text-indigo-700'
                    : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                )}
              >
                {cat.label}
              </button>
            ))}
          </div>
          {isAuthenticated && (
            <label className="flex items-center gap-2 text-xs font-medium text-slate-600">
              <input
                type="checkbox"
                checked={mineOnly}
                onChange={(e) => setMineOnly(e.target.checked)}
                className="rounded border-slate-300 text-indigo-600"
              />
              Mine only
            </label>
          )}
        </div>

        {isLoading ? (
          <div className="space-y-3">
            {[1, 2, 3].map((i) => (
              <Skeleton key={i} className="h-28 rounded-xl" />
            ))}
          </div>
        ) : error ? (
          <div role="alert" className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
            Could not load milestones.
          </div>
        ) : items && items.length > 0 ? (
          <div className="space-y-3">
            {items.map((item) => (
              <article key={item.id} className="rounded-xl border border-slate-200 bg-white p-5">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-2.5">
                    <Link href={`/profile/${item.author.id}`}>
                      <Avatar src={item.author.avatar} name={item.author.full_name} size="sm" />
                    </Link>
                    <div>
                      <Link
                        href={`/profile/${item.author.id}`}
                        className="text-sm font-medium text-slate-900 hover:text-indigo-600"
                      >
                        {item.author.full_name}
                      </Link>
                      {item.date_achieved && (
                        <p className="text-xs text-slate-400">
                          {new Date(item.date_achieved).toLocaleDateString()}
                        </p>
                      )}
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="rounded-full bg-indigo-50 px-2.5 py-0.5 text-xs font-medium text-indigo-700">
                      {getCategoryLabel(item.category)}
                    </span>
                    {user?.id === item.author.id && (
                      <button
                        type="button"
                        onClick={() => handleDelete(item.id)}
                        aria-label="Delete milestone"
                        className="rounded p-1 text-slate-400 hover:bg-red-50 hover:text-red-600"
                      >
                        <TrashIcon className="h-4 w-4" />
                      </button>
                    )}
                  </div>
                </div>
                <h2 className="mt-3 text-base font-semibold text-slate-900">{item.title}</h2>
                {item.description && (
                  <p className="mt-1 text-sm text-slate-700 whitespace-pre-line">{item.description}</p>
                )}
                {item.proof_url && (
                  <a
                    href={item.proof_url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="mt-2.5 inline-flex items-center gap-1 text-xs font-medium text-indigo-600 hover:underline"
                  >
                    View certificate / proof <ExternalLinkIcon className="h-3.5 w-3.5" />
                  </a>
                )}
              </article>
            ))}
          </div>
        ) : (
          <EmptyState
            icon={<AwardIcon className="h-5 w-5" />}
            title="No milestones yet"
            description="Add certifications, hackathon wins, publications, or awards to showcase your journey."
          />
        )}
      </div>
    </AppShell>
  )
}
