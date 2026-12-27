import React from 'react'
import LoginForm from '../../src/components/auth/LoginForm'

export default function LoginPage() {
  return (
    <main className="min-h-screen flex items-center justify-center bg-slate-50 px-4">
      <div className="w-full max-w-md rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
        <div className="mb-5">
          <h1 className="text-xl font-semibold text-slate-900">
            Sign in to Elevate<span className="text-indigo-600">U</span>
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Share achievements and discover talent across campus.
          </p>
        </div>
        <LoginForm />
      </div>
    </main>
  )
}
