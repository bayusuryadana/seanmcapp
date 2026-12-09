import { screen } from '@testing-library/react'
import { mockApi, renderPage } from './testing'
import { queryKey, useApi } from './useApi'

afterEach(() => { vi.unstubAllGlobals() })

describe('queryKey', () => {
  it('nests the route so a prefix invalidates everything below it', () => {
    expect(queryKey('/api/stocks/summary?period=1y')).toEqual(['api', 'stocks', 'summary', '?period=1y'])
    expect(queryKey('/api/stocks').every((part, i) => queryKey('/api/stocks/summary')[i] === part)).toBe(true)
  })
})

describe('useApi', () => {
  const Probe = ({ path }: { path: string | null }) => {
    const { data, loading } = useApi<{ n: number }>(path)
    return <p>{loading ? 'loading' : data ? `n=${data.n}` : 'idle'}</p>
  }

  it('loads data, and a null path makes no request', async () => {
    const calls = mockApi({ 'GET /api/x': { n: 1 } })
    renderPage(<><Probe path="/api/x" /><Probe path={null} /></>)
    expect(await screen.findByText('n=1')).toBeInTheDocument()
    expect(screen.getByText('idle')).toBeInTheDocument()
    expect(calls).toHaveLength(1)
  })
})
