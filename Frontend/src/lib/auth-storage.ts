import { ACCESS_TOKEN_KEY, REFRESH_TOKEN_KEY } from './constants'

const isBrowser = () => typeof window !== 'undefined'

export function getAccessToken(): string | null {
  if (!isBrowser()) return null
  return window.localStorage.getItem(ACCESS_TOKEN_KEY)
}

export function getRefreshToken(): string | null {
  if (!isBrowser()) return null
  return window.localStorage.getItem(REFRESH_TOKEN_KEY)
}

export function setTokens(access: string, refresh?: string): void {
  if (!isBrowser()) return
  window.localStorage.setItem(ACCESS_TOKEN_KEY, access)
  if (refresh) {
    window.localStorage.setItem(REFRESH_TOKEN_KEY, refresh)
  }
}

export function clearTokens(): void {
  if (!isBrowser()) return
  window.localStorage.removeItem(ACCESS_TOKEN_KEY)
  window.localStorage.removeItem(REFRESH_TOKEN_KEY)
}
