import { QueryClient } from '@tanstack/react-query'

// Data counts as fresh for a short while: going back to a page or month shows it at once and refetches quietly when stale.
export const createQueryClient = (options: { retry?: number | false; staleTime?: number } = {}) =>
  new QueryClient({ defaultOptions: { queries: { staleTime: 30_000, retry: 1, ...options } } })
