import axios, { AxiosError, InternalAxiosRequestConfig } from 'axios'
import { API_BASE_URL } from './constants'
import { clearTokens, getAccessToken, getRefreshToken, setTokens } from './auth-storage'

export const api = axios.create({
  baseURL: API_BASE_URL,
  headers: {
    'Content-Type': 'application/json',
  },
  timeout: 15000,
})

// Attach Bearer access token when available
api.interceptors.request.use(
  (config: InternalAxiosRequestConfig) => {
    const token = getAccessToken()
    if (token && config.headers) {
      config.headers.Authorization = `Bearer ${token}`
    }
    return config
  },
  (error) => Promise.reject(error)
)

// Single-flight refresh mutex so concurrent 401s share one refresh request
let refreshPromise: Promise<string | null> | null = null

async function refreshAccessToken(): Promise<string | null> {
  const refresh = getRefreshToken()
  if (!refresh) return null

  try {
    const response = await axios.post<{ access: string; refresh?: string }>(
      `${API_BASE_URL}/auth/token/refresh/`,
      { refresh },
      { headers: { 'Content-Type': 'application/json' }, timeout: 10000 }
    )
    const { access, refresh: rotatedRefresh } = response.data
    setTokens(access, rotatedRefresh)
    return access
  } catch {
    clearTokens()
    return null
  }
}

type RetryableRequestConfig = InternalAxiosRequestConfig & { _retry?: boolean }

api.interceptors.response.use(
  (response) => response,
  async (error: AxiosError) => {
    const originalRequest = error.config as RetryableRequestConfig | undefined
    const status = error.response?.status
    const url = originalRequest?.url || ''

    // Skip refresh loop for auth endpoints themselves
    const isAuthEndpoint =
      url.includes('/auth/login/') ||
      url.includes('/auth/token/') ||
      url.includes('/auth/register/') ||
      url.includes('/auth/verify-email/')

    if (status === 401 && originalRequest && !originalRequest._retry && !isAuthEndpoint) {
      originalRequest._retry = true

      if (!refreshPromise) {
        refreshPromise = refreshAccessToken().finally(() => {
          refreshPromise = null
        })
      }

      const newAccessToken = await refreshPromise
      if (newAccessToken && originalRequest.headers) {
        originalRequest.headers.Authorization = `Bearer ${newAccessToken}`
        return api(originalRequest)
      }
    }

    return Promise.reject(error)
  }
)

/** Extract a clean, human-readable message from DRF error responses. */
export function extractApiError(error: unknown, fallback = 'Something went wrong. Please try again.'): string {
  if (!axios.isAxiosError(error)) {
    return error instanceof Error ? error.message : fallback
  }

  const data = error.response?.data as Record<string, unknown> | string | undefined
  if (!data) {
    if (error.code === 'ERR_NETWORK') {
      return 'Unable to reach the server. Please check that the backend is running.'
    }
    return error.message || fallback
  }

  if (typeof data === 'string') return data
  if (typeof data.detail === 'string') return data.detail
  if (typeof data.message === 'string') return data.message
  if (typeof data.error === 'string') return data.error

  if (Array.isArray(data.non_field_errors) && typeof data.non_field_errors[0] === 'string') {
    return data.non_field_errors[0]
  }

  // First field validation error
  for (const [field, value] of Object.entries(data)) {
    if (Array.isArray(value) && typeof value[0] === 'string') {
      const label = field.replace(/_/g, ' ')
      return `${label.charAt(0).toUpperCase() + label.slice(1)}: ${value[0]}`
    }
    if (typeof value === 'string') {
      return value
    }
  }

  return fallback
}

export { setTokens, clearTokens, getAccessToken, getRefreshToken }
