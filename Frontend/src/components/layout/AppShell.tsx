'use client'

import React from 'react'
import Link from 'next/link'
import { usePathname, useRouter } from 'next/navigation'
import { useAuthContext } from '../../context/AuthContext'
import { useUnreadNotificationsCount } from '../../hooks/useNotifications'
import { cn } from '../../lib/utils'
import Avatar from '../ui/Avatar'
import {
  AwardIcon,
  BellIcon,
  CalendarIcon,
  HomeIcon,
  LogOutIcon,
  TrophyIcon,
  UserIcon,
  UsersIcon,
} from '../ui/Icons'

interface NavItem {
  href: string
  label: string
  icon: React.ComponentType<{ className?: string }>
  match?: (pathname: string) => boolean
  badge?: number
}

export default function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname()
  const router = useRouter()
  const { user, isAuthenticated, logout } = useAuthContext()
  const { data: unreadCount = 0 } = useUnreadNotificationsCount(isAuthenticated)

  const navItems: NavItem[] = [
    { href: '/', label: 'Feed', icon: HomeIcon, match: (p) => p === '/' },
    { href: '/discover', label: 'Discover', icon: UsersIcon },
    { href: '/leaderboard', label: 'Leaderboard', icon: TrophyIcon },
    { href: '/events', label: 'Events', icon: CalendarIcon },
    { href: '/achievements', label: 'Milestones', icon: AwardIcon },
    ...(isAuthenticated
      ? [
          {
            href: '/notifications',
            label: 'Notifications',
            icon: BellIcon,
            badge: unreadCount,
          },
          {
            href: `/profile/${user?.id}`,
            label: 'My Profile',
            icon: UserIcon,
            match: (p: string) => p === `/profile/${user?.id}`,
          },
        ]
      : []),
  ]

  const isActive = (item: NavItem) =>
    item.match ? item.match(pathname) : pathname === item.href || pathname.startsWith(`${item.href}/`)

  const handleLogout = async () => {
    await logout()
    router.push('/login')
  }

  return (
    <div className="min-h-screen bg-slate-50">
      {/* Desktop Sidebar */}
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-60 flex-col border-r border-slate-200 bg-white lg:flex">
        <div className="flex h-16 items-center border-b border-slate-100 px-5">
          <Link href="/" className="flex items-center gap-2">
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-indigo-600 text-sm font-bold text-white">
              E
            </span>
            <span className="text-lg font-semibold tracking-tight text-slate-900">
              Elevate<span className="text-indigo-600">U</span>
            </span>
          </Link>
        </div>

        <nav aria-label="Main navigation" className="flex-1 space-y-1 overflow-y-auto px-3 py-4">
          {navItems.map((item) => {
            const Icon = item.icon
            const active = isActive(item)
            return (
              <Link
                key={item.href}
                href={item.href}
                className={cn(
                  'flex items-center justify-between rounded-lg px-3 py-2.5 text-sm font-medium transition-colors',
                  active
                    ? 'bg-indigo-50 text-indigo-700'
                    : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                )}
              >
                <span className="flex items-center gap-3">
                  <Icon className="h-[18px] w-[18px]" />
                  {item.label}
                </span>
                {item.badge && item.badge > 0 ? (
                  <span className="rounded-full bg-indigo-600 px-2 py-0.5 text-[11px] font-semibold text-white">
                    {item.badge > 99 ? '99+' : item.badge}
                  </span>
                ) : null}
              </Link>
            )
          })}
        </nav>

        <div className="border-t border-slate-100 p-3">
          {isAuthenticated && user ? (
            <div className="flex items-center justify-between gap-2 rounded-lg p-2 hover:bg-slate-50">
              <Link href={`/profile/${user.id}`} className="flex min-w-0 items-center gap-2.5">
                <Avatar src={user.avatar} name={user.full_name} size="sm" />
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium text-slate-900">{user.full_name}</p>
                  <p className="truncate text-xs text-slate-500">@{user.username}</p>
                </div>
              </Link>
              <button
                type="button"
                onClick={handleLogout}
                title="Log out"
                aria-label="Log out"
                className="rounded-lg p-2 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
              >
                <LogOutIcon className="h-4 w-4" />
              </button>
            </div>
          ) : (
            <div className="space-y-2">
              <Link
                href="/login"
                className="block w-full rounded-lg bg-indigo-600 px-3 py-2 text-center text-sm font-medium text-white hover:bg-indigo-700"
              >
                Sign in
              </Link>
              <Link
                href="/register"
                className="block w-full rounded-lg border border-slate-200 px-3 py-2 text-center text-sm font-medium text-slate-700 hover:bg-slate-50"
              >
                Create account
              </Link>
            </div>
          )}
        </div>
      </aside>

      {/* Mobile / Tablet Top Bar */}
      <header className="sticky top-0 z-30 flex h-14 items-center justify-between border-b border-slate-200 bg-white px-4 lg:hidden">
        <Link href="/" className="flex items-center gap-2">
          <span className="flex h-7 w-7 items-center justify-center rounded-md bg-indigo-600 text-xs font-bold text-white">
            E
          </span>
          <span className="text-base font-semibold tracking-tight text-slate-900">
            Elevate<span className="text-indigo-600">U</span>
          </span>
        </Link>

        <div className="flex items-center gap-2">
          {isAuthenticated && user ? (
            <>
              <Link
                href="/notifications"
                aria-label="Notifications"
                className="relative rounded-lg p-2 text-slate-600 hover:bg-slate-100"
              >
                <BellIcon className="h-5 w-5" />
                {unreadCount > 0 && (
                  <span className="absolute right-1.5 top-1.5 h-2 w-2 rounded-full bg-indigo-600" />
                )}
              </Link>
              <Link href={`/profile/${user.id}`} aria-label="My profile">
                <Avatar src={user.avatar} name={user.full_name} size="xs" />
              </Link>
            </>
          ) : (
            <Link
              href="/login"
              className="rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-medium text-white"
            >
              Sign in
            </Link>
          )}
        </div>
      </header>

      {/* Main Content */}
      <div className="pb-20 lg:pb-8 lg:pl-60">
        <main className="mx-auto max-w-5xl px-4 py-6 sm:px-6 lg:py-8">{children}</main>
      </div>

      {/* Mobile Bottom Navigation */}
      <nav
        aria-label="Mobile navigation"
        className="fixed inset-x-0 bottom-0 z-30 flex items-center justify-around border-t border-slate-200 bg-white py-1.5 lg:hidden"
      >
        {[
          { href: '/', label: 'Feed', icon: HomeIcon, match: (p: string) => p === '/' },
          { href: '/discover', label: 'Discover', icon: UsersIcon },
          { href: '/leaderboard', label: 'Ranks', icon: TrophyIcon },
          { href: '/events', label: 'Events', icon: CalendarIcon },
          { href: '/achievements', label: 'Milestones', icon: AwardIcon },
        ].map((item) => {
          const Icon = item.icon
          const active = isActive(item)
          return (
            <Link
              key={item.href}
              href={item.href}
              className={cn(
                'flex flex-col items-center gap-0.5 rounded-lg px-2.5 py-1 text-[11px] font-medium',
                active ? 'text-indigo-600' : 'text-slate-500'
              )}
            >
              <Icon className="h-5 w-5" />
              <span>{item.label}</span>
            </Link>
          )
        })}
      </nav>
    </div>
  )
}
