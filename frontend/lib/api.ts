import axios, { AxiosError, InternalAxiosRequestConfig } from 'axios'
import { getAuthToken } from './auth'
import { ErrorHandler } from './error-handler'

const API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8000'

export const api = axios.create({
  baseURL: `${API_URL}/api`,
  headers: {
    'Content-Type': 'application/json',
  },
  timeout: 30000, // 30 seconds
})

// Add auth token to requests
api.interceptors.request.use(
  (config: InternalAxiosRequestConfig) => {
    const token = getAuthToken()
    if (token && config.headers) {
      config.headers.Authorization = `Bearer ${token}`
    }
    return config
  },
  (error) => {
    return Promise.reject(error)
  }
)

// Handle errors globally
api.interceptors.response.use(
  (response) => response,
  (error: AxiosError) => {
    // Handle auth errors
    if (error.response?.status === 401) {
      // Clear token and redirect to login
      if (typeof window !== 'undefined') {
        localStorage.removeItem('auth_token')
        window.location.href = '/login'
      }
    }

    // Enhance error with parsed message
    if (error.response) {
      const parsedMessage = ErrorHandler.parseApiError(error)
      // Attach parsed message to error for easier access
      ;(error as any).parsedMessage = parsedMessage
    }

    return Promise.reject(error)
  }
)

export default api

