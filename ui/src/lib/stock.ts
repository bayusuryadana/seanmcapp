import type { Stock } from '../api'

type Num = number | null | undefined

// Where the current price sits: at or below best, at or above fair, or in between.
export const priceZone = (best: Num, fair: Num, current: Num) =>
  best == null || fair == null || current == null ? undefined : current <= best ? 'buy' : current >= fair ? 'target' : 'between'

// Portfolio return minus index return over the same period, in percentage points.
export const gapVsIndex = (portfolio?: number, index?: number) => (portfolio === undefined || index === undefined ? undefined : portfolio - index)

// Share of the stock pool already invested, clamped to 0-100. Undefined when no pool is configured.
export const investedPercent = (bought: number, pool: number) => (pool > 0 ? Math.min(100, Math.max(0, (bought / pool) * 100)) : undefined)

// Where 0% sits on the vertical axis (0 = top, 1 = bottom), used to split the fill green and red.
export const zeroOffset = (values: number[]) => {
  const max = Math.max(0, ...values)
  const min = Math.min(0, ...values)
  return max === min ? 1 : max / (max - min)
}

export const totalBought = (stock: Stock) => (stock.buy_price != null && stock.lot != null ? stock.buy_price * stock.lot * 100 : undefined)

export const gainPercent = (stock: Stock) =>
  stock.buy_price && stock.current_price != null ? ((stock.current_price - stock.buy_price) / stock.buy_price) * 100 : undefined

export const gainAmount = (stock: Stock) =>
  stock.buy_price != null && stock.current_price != null && stock.lot != null ? (stock.current_price - stock.buy_price) * stock.lot * 100 : undefined

// How far the current price is above the best price, in percent. 0 or less means the buy zone.
export const distanceToBest = (stock: Stock) =>
  stock.current_price != null && stock.best_price > 0 ? ((stock.current_price - stock.best_price) / stock.best_price) * 100 : undefined

// Profit or loss since purchase over all owned stocks that have a buy price, lot and current price.
export const sinceBuyTotals = (stocks: Stock[]) => {
  let cost = 0
  let delta = 0
  for (const stock of stocks) {
    const amount = gainAmount(stock)
    if (amount === undefined) continue
    cost += stock.buy_price! * stock.lot! * 100
    delta += amount
  }
  return cost > 0 ? { delta, percentage: (delta / cost) * 100 } : undefined
}

export const STOCK_POOL = Number(import.meta.env.VITE_STOCK_POOL) || 0
