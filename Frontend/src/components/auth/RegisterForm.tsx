'use client'

import React, { useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { registerSchema, type RegisterSchema } from '../../schemas/authSchema'
import { api, extractApiError } from '../../lib/api'
import { ALLOWED_EMAIL_DOMAIN, CATEGORIES } from '../../lib/constants'

export default function RegisterForm() {
  const router = useRouter()
  const [apiError, setApiError] = useState<string | null>(null)
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<RegisterSchema>({
    resolver: zodResolver(registerSchema),
    defaultValues: { field_of_interest: 'academics' },
  })

  const onSubmit = async (data: RegisterSchema) => {
    setApiError(null)
    try {
      await api.post('/auth/register/', {
        username: data.username,
        email: data.email.toLowerCase(),
        first_name: data.first_name,
        last_name: data.last_name || '',
        field_of_interest: data.field_of_interest,
        password: data.password,
        password2: data.password2,
      })
      router.push(`/verify-email?email=${encodeURIComponent(data.email.toLowerCase())}`)
    } catch (err) {
      setApiError(extractApiError(err, 'Registration failed. Please review your details.'))
    }
  }

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
      {apiError && (
        <div
          role="alert"
          className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700"
        >
          {apiError}
        </div>
      )}

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <div>
          <label htmlFor="reg-first-name" className="block text-sm font-medium text-slate-700 mb-1">
            First name
          </label>
          <input
            id="reg-first-name"
            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-100"
            placeholder="Aarav"
            {...register('first_name')}
          />
          {errors.first_name && (
            <p className="mt-1 text-xs text-red-600">{errors.first_name.message}</p>
          )}
        </div>
        <div>
          <label htmlFor="reg-last-name" className="block text-sm font-medium text-slate-700 mb-1">
            Last name
          </label>
          <input
            id="reg-last-name"
            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-100"
            placeholder="Sharma"
            {...register('last_name')}
          />
        </div>
      </div>

      <div>
        <label htmlFor="reg-username" className="block text-sm font-medium text-slate-700 mb-1">
          Username
        </label>
        <input
          id="reg-username"
          autoComplete="username"
          className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-100"
          placeholder="aarav_sharma"
          {...register('username')}
        />
        {errors.username && (
          <p className="mt-1 text-xs text-red-600">{errors.username.message}</p>
        )}
      </div>

      <div>
        <label htmlFor="reg-email" className="block text-sm font-medium text-slate-700 mb-1">
          University email
        </label>
        <input
          id="reg-email"
          type="email"
          autoComplete="email"
          className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-100"
          placeholder={`you@${ALLOWED_EMAIL_DOMAIN}`}
          {...register('email')}
        />
        {errors.email && <p className="mt-1 text-xs text-red-600">{errors.email.message}</p>}
      </div>

      <div>
        <label htmlFor="reg-field" className="block text-sm font-medium text-slate-700 mb-1">
          Primary field of interest
        </label>
        <select
          id="reg-field"
          className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-100"
          {...register('field_of_interest')}
        >
          {CATEGORIES.map((c) => (
            <option key={c.value} value={c.value}>
              {c.label}
            </option>
          ))}
        </select>
        {errors.field_of_interest && (
          <p className="mt-1 text-xs text-red-600">{errors.field_of_interest.message}</p>
        )}
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <div>
          <label htmlFor="reg-password" className="block text-sm font-medium text-slate-700 mb-1">
            Password
          </label>
          <input
            id="reg-password"
            type="password"
            autoComplete="new-password"
            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-100"
            placeholder="Min. 8 characters"
            {...register('password')}
          />
          {errors.password && (
            <p className="mt-1 text-xs text-red-600">{errors.password.message}</p>
          )}
        </div>
        <div>
          <label htmlFor="reg-password2" className="block text-sm font-medium text-slate-700 mb-1">
            Confirm password
          </label>
          <input
            id="reg-password2"
            type="password"
            autoComplete="new-password"
            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-100"
            placeholder="Repeat password"
            {...register('password2')}
          />
          {errors.password2 && (
            <p className="mt-1 text-xs text-red-600">{errors.password2.message}</p>
          )}
        </div>
      </div>

      <button
        type="submit"
        disabled={isSubmitting}
        className="w-full rounded-lg bg-indigo-600 py-2.5 text-sm font-medium text-white transition hover:bg-indigo-700 disabled:cursor-not-allowed disabled:bg-indigo-300"
      >
        {isSubmitting ? 'Creating account...' : 'Create account'}
      </button>

      <p className="text-center text-sm text-slate-600">
        Already have an account?{' '}
        <Link href="/login" className="font-medium text-indigo-600 hover:underline">
          Sign in
        </Link>
      </p>
    </form>
  )
}
