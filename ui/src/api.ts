import type { components } from './schema'
import { getToken, setToken } from './auth'

// Types come from contracts/openapi.yaml (`yarn types`), the single model shared with the backend.
type Schemas = components['schemas']
export type Wallet = Schemas['Wallet']
export type WalletInput = Schemas['WalletInput']
export type Dashboard = Schemas['Dashboard']
export type Stock = Schemas['Stock']
export type StockInput = Schemas['StockInput']
export type StockSignal = Schemas['StockSignal']
export type StockSummary = Schemas['StockSummary']
export type Performance = Schemas['Performance']
export type ProgressPoint = Schemas['ProgressPoint']
export type ImportAction = Schemas['ImportAction']
export type ImportRow = Schemas['ImportRow']
export type ImportPreview = Schemas['ImportPreview']
export type ImportResult = Schemas['ImportResult']

export class ApiError extends Error {
  constructor(message: string, readonly status: number) {
    super(message)
  }
}

const request = async <T,>(method: string, path: string, body?: unknown): Promise<T> => {
  const token = getToken()
  const form = body instanceof FormData
  let response: Response
  try {
    response = await fetch(path, {
      method,
      headers: {
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
        ...(body && !form ? { 'Content-Type': 'application/json' } : {}),
      },
      body: body === undefined ? undefined : form ? body : JSON.stringify(body),
    })
  } catch {
    throw new ApiError('Network error', 0)
  }
  // An expired or invalid session logs the user out; a wrong password on the login form does not.
  if (response.status === 401 && path !== '/api/session') setToken(null)
  if (!response.ok) {
    const message = (await response.json().catch(() => null))?.error
    throw new ApiError(typeof message === 'string' ? message : response.statusText, response.status)
  }
  return response.status === 204 ? (undefined as T) : response.json()
}

export const api = {
  get: <T,>(path: string) => request<T>('GET', path),
  post: <T,>(path: string, body?: unknown) => request<T>('POST', path, body ?? {}),
  put: <T,>(path: string, body: unknown) => request<T>('PUT', path, body),
  delete: (path: string) => request<void>('DELETE', path),
}
