export const API_BASE_URL = (
  process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8000/api'
).replace(/\/+$/, '')

export const ACCESS_TOKEN_KEY = 'elevateu_access'
export const REFRESH_TOKEN_KEY = 'elevateu_refresh'

export const ALLOWED_EMAIL_DOMAIN =
  process.env.NEXT_PUBLIC_ALLOWED_EMAIL_DOMAIN || 'bennett.edu.in'

export const CATEGORIES = [
  { value: 'academics', label: 'Academics' },
  { value: 'tech', label: 'Tech' },
  { value: 'sports', label: 'Sports' },
  { value: 'music', label: 'Music' },
  { value: 'dance', label: 'Dance' },
  { value: 'arts', label: 'Arts' },
  { value: 'leadership', label: 'Leadership' },
  { value: 'other', label: 'Other' },
] as const

export const LEADERBOARD_PERIODS = [
  { value: 'weekly', label: 'This Week' },
  { value: 'monthly', label: 'This Month' },
  { value: 'all_time', label: 'All Time' },
] as const

export function getCategoryLabel(value: string): string {
  const match = CATEGORIES.find((c) => c.value === value.toLowerCase())
  return match ? match.label : value
}
