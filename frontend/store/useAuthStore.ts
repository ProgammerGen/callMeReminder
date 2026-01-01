import { create } from 'zustand'
import { setAuthToken, removeAuthToken, getAuthToken } from '@/lib/auth'
import api from '@/lib/api'

interface AuthState {
  isAuthenticated: boolean
  email: string | null
  login: (email: string) => Promise<void>
  logout: () => void
  checkAuth: () => void
}

export const useAuthStore = create<AuthState>((set) => ({
  isAuthenticated: false,
  email: null,

  login: async (email: string) => {
    try {
      const response = await api.post('/auth/login', { email })
      const { access_token } = response.data
      setAuthToken(access_token)
      set({ isAuthenticated: true, email })
    } catch (error) {
      console.error('Login error:', error)
      throw error
    }
  },

  logout: () => {
    removeAuthToken()
    set({ isAuthenticated: false, email: null })
  },

  checkAuth: () => {
    const token = getAuthToken()
    set({ isAuthenticated: !!token })
  },
}))

