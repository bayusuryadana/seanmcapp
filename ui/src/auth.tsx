import { useSyncExternalStore } from 'react'

// The token and its expiry live in localStorage; the 12h expiry mirrors the server's token lifetime.
const TTL = 12 * 60 * 60 * 1000
const listeners = new Set<() => void>()

export const getToken = (): string | null => {
  const token = localStorage.getItem('token')
  return token && Date.now() < Number(localStorage.getItem('tokenExpiry')) ? token : null
}

export const setToken = (token: string | null) => {
  if (token) {
    localStorage.setItem('token', token)
    localStorage.setItem('tokenExpiry', String(Date.now() + TTL))
  } else {
    localStorage.removeItem('token')
    localStorage.removeItem('tokenExpiry')
  }
  listeners.forEach((listener) => listener())
}

const subscribe = (listener: () => void) => {
  listeners.add(listener)
  window.addEventListener('storage', listener)
  return () => {
    listeners.delete(listener)
    window.removeEventListener('storage', listener)
  }
}

// The current token, or null when logged out or expired. Re-renders on login, logout and a 401.
export const useAuth = () => useSyncExternalStore(subscribe, getToken)
