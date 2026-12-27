'use client'

import React, { useEffect, useRef, useState } from 'react'
import { useCreatePost, useUpdatePost } from '../../hooks/usePosts'
import { extractApiError } from '../../lib/api'
import { CATEGORIES } from '../../lib/constants'
import { useToast } from '../../providers/ToastProvider'
import type { Post } from '../../types'
import { ImageIcon } from '../ui/Icons'

const MAX_IMAGE_BYTES = 5 * 1024 * 1024
const ALLOWED_TYPES = ['image/jpeg', 'image/png', 'image/webp']

interface Props {
  isOpen: boolean
  onClose: () => void
  initialPost?: Post | null
}

export default function CreatePostModal({ isOpen, onClose, initialPost }: Props) {
  const isEditing = Boolean(initialPost)
  const { mutateAsync: createPost, isPending: isCreating } = useCreatePost()
  const { mutateAsync: updatePost, isPending: isUpdating } = useUpdatePost()
  const { showToast } = useToast()

  const [title, setTitle] = useState('')
  const [description, setDescription] = useState('')
  const [category, setCategory] = useState('academics')
  const [imageMode, setImageMode] = useState<'file' | 'url'>('file')
  const [imageUrl, setImageUrl] = useState('')
  const [imageFile, setImageFile] = useState<File | null>(null)
  const [previewUrl, setPreviewUrl] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const fileInputRef = useRef<HTMLInputElement | null>(null)

  useEffect(() => {
    if (!isOpen) return
    if (initialPost) {
      setTitle(initialPost.title)
      setDescription(initialPost.description)
      setCategory(initialPost.category || 'other')
      setImageUrl(initialPost.image || '')
      setPreviewUrl(initialPost.image || null)
      setImageFile(null)
    } else {
      setTitle('')
      setDescription('')
      setCategory('academics')
      setImageUrl('')
      setPreviewUrl(null)
      setImageFile(null)
    }
    setError(null)
  }, [isOpen, initialPost])

  useEffect(() => {
    if (!isOpen) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [isOpen, onClose])

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return
    if (!ALLOWED_TYPES.includes(file.type)) {
      setError('Please select a JPEG, PNG, or WebP image.')
      return
    }
    if (file.size > MAX_IMAGE_BYTES) {
      setError('Image must be 5 MB or smaller.')
      return
    }
    setError(null)
    setImageFile(file)
    setPreviewUrl(URL.createObjectURL(file))
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!title.trim()) {
      setError('Title is required.')
      return
    }
    if (!description.trim()) {
      setError('Description is required.')
      return
    }
    setError(null)

    const payload = {
      title,
      description,
      category,
      imageFile: imageMode === 'file' ? imageFile : null,
      imageUrl: imageMode === 'url' ? imageUrl : undefined,
    }

    try {
      if (isEditing && initialPost) {
        await updatePost({ postId: initialPost.id, payload })
        showToast('Achievement updated.', 'success')
      } else {
        await createPost(payload)
        showToast('Achievement published to the feed.', 'success')
      }
      onClose()
    } catch (err) {
      setError(extractApiError(err, 'Failed to save achievement.'))
    }
  }

  if (!isOpen) return null
  const isSaving = isCreating || isUpdating

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 px-4 py-6">
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="post-modal-title"
        className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-xl border border-slate-200 bg-white p-6 shadow-xl"
      >
        <div className="mb-4 flex items-center justify-between">
          <h2 id="post-modal-title" className="text-lg font-semibold text-slate-900">
            {isEditing ? 'Edit Achievement' : 'Share Achievement'}
          </h2>
          <button
            type="button"
            aria-label="Close modal"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
          >
            ✕
          </button>
        </div>

        {error && (
          <div role="alert" className="mb-4 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label htmlFor="post-title" className="mb-1 block text-sm font-medium text-slate-700">
              Title
            </label>
            <input
              id="post-title"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              maxLength={200}
              placeholder="Won 1st place at Campus Hackathon"
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-100"
              required
              autoFocus
            />
          </div>

          <div>
            <label htmlFor="post-desc" className="mb-1 block text-sm font-medium text-slate-700">
              Story &amp; Details
            </label>
            <textarea
              id="post-desc"
              rows={4}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Share what you accomplished, tools used, or teammates involved..."
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-100"
              required
            />
          </div>

          <div>
            <label htmlFor="post-cat" className="mb-1 block text-sm font-medium text-slate-700">
              Category
            </label>
            <select
              id="post-cat"
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-100"
            >
              {CATEGORIES.map((c) => (
                <option key={c.value} value={c.value}>
                  {c.label}
                </option>
              ))}
            </select>
          </div>

          <div>
            <div className="mb-2 flex items-center justify-between">
              <span className="text-sm font-medium text-slate-700">Supporting image (optional)</span>
              <div className="inline-flex rounded-lg border border-slate-200 p-0.5 text-xs">
                <button
                  type="button"
                  onClick={() => setImageMode('file')}
                  className={`rounded-md px-2.5 py-1 font-medium ${
                    imageMode === 'file' ? 'bg-slate-900 text-white' : 'text-slate-600'
                  }`}
                >
                  Upload
                </button>
                <button
                  type="button"
                  onClick={() => setImageMode('url')}
                  className={`rounded-md px-2.5 py-1 font-medium ${
                    imageMode === 'url' ? 'bg-slate-900 text-white' : 'text-slate-600'
                  }`}
                >
                  URL
                </button>
              </div>
            </div>

            {imageMode === 'file' ? (
              <div>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  onChange={handleFileChange}
                  className="hidden"
                />
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="flex w-full items-center justify-center gap-2 rounded-lg border border-dashed border-slate-300 bg-slate-50 px-4 py-4 text-sm text-slate-600 hover:border-indigo-400 hover:bg-indigo-50/40"
                >
                  <ImageIcon className="h-4 w-4" />
                  <span>{imageFile ? imageFile.name : 'Choose JPEG, PNG, or WebP (max 5 MB)'}</span>
                </button>
              </div>
            ) : (
              <input
                type="url"
                value={imageUrl}
                onChange={(e) => {
                  setImageUrl(e.target.value)
                  setPreviewUrl(e.target.value || null)
                }}
                placeholder="https://example.com/achievement.jpg"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-100"
              />
            )}

            {previewUrl && (
              <div className="relative mt-3 overflow-hidden rounded-lg border border-slate-200">
                <img src={previewUrl} alt="Preview" className="max-h-52 w-full object-cover" />
                <button
                  type="button"
                  onClick={() => {
                    setImageFile(null)
                    setImageUrl('')
                    setPreviewUrl(null)
                    if (fileInputRef.current) fileInputRef.current.value = ''
                  }}
                  className="absolute right-2 top-2 rounded-md bg-slate-900/75 px-2 py-1 text-xs font-medium text-white hover:bg-slate-900"
                >
                  Remove
                </button>
              </div>
            )}
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              disabled={isSaving}
              className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSaving}
              className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700 disabled:bg-indigo-300"
            >
              {isSaving ? 'Saving...' : isEditing ? 'Save changes' : 'Publish'}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}
