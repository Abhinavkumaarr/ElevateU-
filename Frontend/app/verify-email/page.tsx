'use client'

import React, { Suspense, useEffect, useState } from 'react'
import Link from 'next/link'
import { useRouter, useSearchParams } from 'next/navigation'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { verifyOtpSchema, type VerifyOtpSchema } from '../../src/schemas/authSchema'
import { api, extractApiError } from '../../src/lib/api'
import { useAuthContext } from '../../src/context/AuthContext'
import type { AuthResponse } from '../../src/types'

function VerifyEmailForm() {
  const router = useRouter()
  const searchParams = useSearchParams()
  const { setSession } = useAuthContext()
  const [apiError, setApiError] = useState<string | null>(null)
  const [infoMessage, setInfoMessage] = useState<string | null>(null)
  const [cooldown, setCooldown] = useState(0)

  const initialEmail = searchParams.get('email') || ''
  const {
    register,
    handleSubmit,
    getValues,
    formState: { errors, isSubmitting },
  } = useForm<VerifyOtpSchema>({
    resolver: zodResolver(verifyOtpSchema),
    defaultValues: { email: initialEmail, otp_code: '' },
  })

  useEffect(() => {
    if (cooldown <= 0) return
    const timer = window.setTimeout(() => setCooldown((c) => c - 1), 1000)
    return () => window.clearTimeout(timer)
  }, [cooldown])

  const onSubmit = async (data: VerifyOtpSchema) => {
    setApiError(null)
    setInfoMessage(null)
    try {
      const { data: auth } = await api.post<AuthResponse>('/auth/verify-email/', {
        email: data.email.toLowerCase(),
        otp_code: data.otp_code,
      })
      setSession(auth)
      router.push('/')
    } catch (err) {
      setApiError(extractApiError(err, 'Verification failed. Check your code and try again.'))
    }
  }

  const handleResend = async () => {
    const email = getValues('email').trim().toLowerCase()
    if (!email) {
      setApiError('Enter your email address before requesting a new code.')
      return
    }
    setApiError(null)
    setInfoMessage(null)
    try {
      const { data } = await api.post<{ message: string }>('/auth/resend-otp/', { email })
      setInfoMessage(data.message)
      setCooldown(60)
    } catch (err) {
      setApiError(extractApiError(err, 'Could not resend verification code.'))
    }
  }

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
      {apiError && (
        <div role="alert" className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
          {apiError}
        </div>
      )}
      {infoMessage && (
        <div role="status" className="rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm text-emerald-800">
          {infoMessage}
        </div>
      )}

      <div>
        <label htmlFor="verify-email" className="block text-sm font-medium text-slate-700 mb-1">
          Campus email
        </label>
        <input
          id="verify-email"
          type="email"
          className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-100"
          {...register('email')}
        />
        {errors.email && <p className="mt-1 text-xs text-red-600">{errors.email.message}</p>}
      </div>

      <div>
        <label htmlFor="verify-otp" className="block text-sm font-medium text-slate-700 mb-1">
          6-digit verification code
        </label>
        <input
          id="verify-otp"
          inputMode="numeric"
          maxLength={6}
          autoComplete="one-time-code"
          className="w-full rounded-lg border border-slate-300 px-3 py-2 text-center font-mono text-lg tracking-widest focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-100"
          placeholder="000000"
          {...register('otp_code')}
        />
        {errors.otp_code && <p className="mt-1 text-xs text-red-600">{errors.otp_code.message}</p>}
      </div>

      <button
        type="submit"
        disabled={isSubmitting}
        className="w-full rounded-lg bg-indigo-600 py-2.5 text-sm font-medium text-white transition hover:bg-indigo-700 disabled:cursor-not-allowed disabled:bg-indigo-300"
      >
        {isSubmitting ? 'Verifying...' : 'Verify email'}
      </button>

      <div className="flex items-center justify-between text-sm text-slate-600">
        <button
          type="button"
          onClick={handleResend}
          disabled={cooldown > 0}
          className="font-medium text-indigo-600 hover:underline disabled:cursor-not-allowed disabled:text-slate-400"
        >
          {cooldown > 0 ? `Resend in ${cooldown}s` : 'Resend code'}
        </button>
        <Link href="/login" className="hover:underline">
          Back to sign in
        </Link>
      </div>
    </form>
  )
}

export default function VerifyEmailPage() {
  return (
    <main className="min-h-screen flex items-center justify-center bg-slate-50 px-4">
      <div className="w-full max-w-md rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
        <h1 className="text-xl font-semibold text-slate-900">Verify your campus email</h1>
        <p className="mt-1 mb-5 text-sm text-slate-600">
          Enter the 6-digit code sent to your university inbox.
        </p>
        <Suspense fallback={<p className="text-sm text-slate-500">Loading...</p>}>
          <VerifyEmailForm />
        </Suspense>
      </div>
    </main>
  )
}
