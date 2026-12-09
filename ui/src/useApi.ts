import { useCallback, useEffect, useState } from 'react'
import { api } from './api'

type State<T> = { path: string; data?: T; error?: string }

// GET `path` whenever it changes (null skips the request). The data of an older path is never shown.
export const useApi = <T,>(path: string | null) => {
  const [state, setState] = useState<State<T> | null>(null)
  const [version, setVersion] = useState(0)

  useEffect(() => {
    if (!path) return
    let stale = false
    api.get<T>(path).then(
      (data) => !stale && setState({ path, data }),
      (error: Error) => !stale && setState({ path, error: error.message }),
    )
    return () => { stale = true }
  }, [path, version])

  const current = path && state?.path === path ? state : null
  const reload = useCallback(() => setVersion((v) => v + 1), [])
  return { data: current?.data, error: current?.error, loading: path !== null && !current, reload }
}
