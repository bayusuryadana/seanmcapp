import type { ReactElement } from 'react'
import { render } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { ThemeProvider } from '@mui/material'
import { QueryClientProvider } from '@tanstack/react-query'
import { createQueryClient } from './queryClient'
import { theme } from './theme'

type Reply = unknown | ((init: RequestInit) => unknown)

// Mocks fetch with `routes` keyed by "METHOD /path". A function reply gets the request; an Error reply fails with its `status` (default 400).
export const mockApi = (routes: Record<string, Reply>) => {
  const calls: { key: string; body?: unknown }[] = []
  vi.stubGlobal('fetch', vi.fn(async (path: string, init: RequestInit = {}) => {
    const key = `${init.method ?? 'GET'} ${path}`
    const body = typeof init.body === 'string' ? JSON.parse(init.body) : init.body
    calls.push({ key, body })
    const route = Object.keys(routes).find((k) => k === key) ?? Object.keys(routes).find((k) => key.startsWith(k))
    const reply = route === undefined ? new Error('unmocked ' + key) : routes[route]
    const value = typeof reply === 'function' ? reply(init) : reply
    if (value instanceof Error) return new Response(JSON.stringify({ error: value.message }), { status: (value as Error & { status?: number }).status ?? 400 })
    return value === undefined ? new Response(null, { status: 204 }) : new Response(JSON.stringify(value), { status: 200 })
  }))
  return calls
}

// Every render gets its own cache, without retries or staleness, so tests do not leak data into each other.
export const renderPage = (ui: ReactElement, path = '/') =>
  render(
    <QueryClientProvider client={createQueryClient({ retry: false, staleTime: 0 })}>
      <ThemeProvider theme={theme}><MemoryRouter initialEntries={[path]}>{ui}</MemoryRouter></ThemeProvider>
    </QueryClientProvider>,
  )
