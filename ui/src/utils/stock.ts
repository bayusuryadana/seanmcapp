import { WalletStock } from "./model.ts"

// Same conditions as the Telegram alert: wishlist hits best price, owned reaches fair price.
export type PriceZone = 'buy' | 'target' | 'between'

export const getPriceZone = (best?: number, fair?: number, current?: number): PriceZone | undefined => {
  if (current === undefined || best === undefined || fair === undefined) {
    return undefined
  }
  if (current <= best) return 'buy'
  if (current >= fair) return 'target'
  return 'between'
}

// Portfolio return minus Index return over the same period, in percentage points.
export const gapVsIndex = (portfolioPercentage?: number, indexPercentage?: number): number | undefined =>
  portfolioPercentage === undefined || indexPercentage === undefined ? undefined : portfolioPercentage - indexPercentage

// Share of the stock pool already invested, clamped to 0-100. Undefined when no pool is configured.
export const investedPercent = (totalBought: number, pool: number): number | undefined =>
  pool > 0 ? Math.min(100, Math.max(0, (totalBought / pool) * 100)) : undefined

// Where 0% sits on the vertical axis (0 = top, 1 = bottom), used to split the fill green/red.
export const zeroOffset = (values: number[]): number => {
  const max = Math.max(0, ...values)
  const min = Math.min(0, ...values)
  return max === min ? 1 : max / (max - min)
}

// Total profit/loss since purchase over all owned stocks that have a buy price, lot and current price.
export const sinceBuyTotals = (stocks: WalletStock[]): { delta: number; percentage: number } | undefined => {
  let cost = 0
  let delta = 0
  for (const stock of stocks) {
    if (stock.buy_price === undefined || stock.lot === undefined || stock.current_price === undefined) {
      continue
    }
    cost += stock.buy_price * stock.lot * 100
    delta += (stock.current_price - stock.buy_price) * stock.lot * 100
  }
  return cost > 0 ? { delta, percentage: (delta / cost) * 100 } : undefined
}
