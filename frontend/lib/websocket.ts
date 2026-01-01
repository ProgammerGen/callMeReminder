import { io, Socket } from 'socket.io-client'
import { getAuthToken } from './auth'

const WS_URL = process.env.NEXT_PUBLIC_WS_URL || 'http://localhost:8000'
// WebSockets are disabled by default to match backend configuration
const WS_ENABLED = process.env.NEXT_PUBLIC_WS_ENABLED === 'true'

let socket: Socket | null = null

export function connectWebSocket(): Socket | null {
  // Check if WebSockets are enabled
  if (WS_ENABLED === false) {
    console.log('WebSockets are disabled')
    return null
  }

  if (socket?.connected) {
    return socket
  }

  const token = getAuthToken()
  socket = io(WS_URL, {
    auth: {
      token,
    },
    transports: ['websocket', 'polling'],
    reconnection: true,
    reconnectionAttempts: 3,
    reconnectionDelay: 1000,
  })

  socket.on('connect', () => {
    console.log('WebSocket connected')
  })

  socket.on('disconnect', () => {
    console.log('WebSocket disconnected')
  })

  socket.on('connect_error', (error) => {
    console.warn('WebSocket connection error:', error.message)
    // Don't spam errors if WebSockets are disabled
    if (error.message.includes('403') || error.message.includes('Forbidden')) {
      console.log('WebSocket connection rejected - WebSockets may be disabled on server')
    }
  })

  return socket
}

export function disconnectWebSocket(): void {
  if (socket) {
    socket.disconnect()
    socket = null
  }
}

export function getSocket(): Socket | null {
  return socket
}

