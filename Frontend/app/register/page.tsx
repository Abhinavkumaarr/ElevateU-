import React from 'react'
import RegisterForm from '../../src/components/auth/RegisterForm'

export default function RegisterPage() {
  return (
    <main className="min-h-screen flex items-center justify-center bg-slate-50 px-4 py-8">
      <div className="w-full max-w-md rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
        <div className="mb-5">
          <h1 className="text-xl font-semibold text-slate-900">
            Join Elevate<span className="text-indigo-600">U</span>
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Register with your university email to build your achievement portfolio.
          </p>
        </div>
        <RegisterForm />
      </div>
    </main>
  )
}
