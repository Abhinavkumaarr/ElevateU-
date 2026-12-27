'use client'

import React, { useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { loginSchema, type LoginSchema } from '../../schemas/authSchema'
import { useAuthContext } from '../../context/AuthContext'
import { extractApiError } from '../../lib/api'

export default function LoginForm() {
  const {
    register,
    handleSubmit,
    watch,
    formState: { errors, isSubmitting },
  } = useForm<LoginSchema>({ resolver: zodResolver(loginSchema) })
  const { login } = useAuthContext()
  const router = useRouter()
  const [apiError, setApiError] = useState<string | null>(null)
  const identifierValue = watch('identifier') || ''
  const needsVerification = apiError?.toLowerCase().includes('verify your campus email')

  const onSubmit = async (data: LoginSchema) => {
    setApiError(null)
    try {
      await login(data.identifier, data.password)
      router.push('/')
    } catch (err) {
      setApiError(extractApiError(err, 'Login failed. Please check your credentials.'))
    }
  }

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
      {apiError && (
        <div
          role="alert"
          className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700"
        >
          <p>{apiError}</p>
          {needsVerification && (
            <Link
              href={
                identifierValue.includes('@')
                  ? `/verify-email?email=${encodeURIComponent(identifierValue)}`
                  : '/verify-email'
              }
              className="mt-1 inline-block font-medium text-indigo-700 underline"
            >
              Verify your email now
            </Link>
          )}
        </div>
      )}

      <div>
        <label htmlFor="login-identifier" className="block text-sm font-medium text-slate-700 mb-1">
          Campus email or username
        </label>
        <input
          id="login-identifier"
          type="text"
          autoComplete="username"
          className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-100"
          placeholder="you@bennett.edu.in"
          {...register('identifier')}
        />
        {errors.identifier && (
          <p className="mt-1 text-xs text-red-600">{errors.identifier.message}</p>
        )}
      </div>

      <div>
        <label htmlFor="login-password" className="block text-sm font-medium text-slate-700 mb-1">
          Password
        </label>
        <input
          id="login-password"
          type="password"
          autoComplete="current-password"
          className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-100"
          placeholder="Enter your password"
          {...register('password')}
        />
        {errors.password && (
          <p className="mt-1 text-xs text-red-600">{errors.password.message}</p>
        )}
      </div>

      <button
        type="submit"
        disabled={isSubmitting}
        className="w-full rounded-lg bg-indigo-600 py-2.5 text-sm font-medium text-white transition hover:bg-indigo-700 disabled:cursor-not-allowed disabled:bg-indigo-300"
      >
        {isSubmitting ? 'Signing in...' : 'Sign in'}
      </button>

      <p className="text-center text-sm text-slate-600">
        New to ElevateU?{' '}
        <Link href="/register" className="font-medium text-indigo-600 hover:underline">
          Create an account
        </Link>
      </p>
    </form>
  )
}
