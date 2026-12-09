import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { api } from './api'

// '/api/stocks/summary?period=1y' -> ['api', 'stocks', 'summary', '?period=1y']. Invalidating a prefix such as
// '/api/stocks' refetches every query below it.
export const queryKey = (path: string) => {
  const [route, query] = path.split('?')
  return [...route.split('/').filter(Boolean), ...(query ? [`?${query}`] : [])]
}

// GET `path` (null skips the request). With `keepPrevious` the data of the last path stays while the next one loads.
export const useApi = <T,>(path: string | null, { keepPrevious = false } = {}) => {
  const query = useQuery({
    queryKey: queryKey(path ?? ''),
    queryFn: () => api.get<T>(path!),
    enabled: path !== null,
    placeholderData: keepPrevious ? keepPreviousData : undefined,
  })
  return {
    data: path === null ? undefined : query.data,
    error: path === null ? undefined : query.error?.message,
    loading: path !== null && query.isPending,
    stale: query.isPlaceholderData,
  }
}

// A write. On success every query under the `invalidate` route (e.g. '/api/wallets') is refetched.
export const useSend = <T, B = void>(send: (body: B) => Promise<T>, invalidate?: string) => {
  const client = useQueryClient()
  return useMutation({
    mutationFn: send,
    onSuccess: () => { if (invalidate) void client.invalidateQueries({ queryKey: queryKey(invalidate) }) },
  })
}
