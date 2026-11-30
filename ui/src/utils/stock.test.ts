import { WalletStock } from './model'
import { sinceBuyTotals, getPriceZone, gapVsIndex, investedPercent, zeroOffset } from './stock'

describe('getPriceZone', () => {
  it('mirrors the alert conditions', () => {
    expect(getPriceZone(100, 200, 100)).toBe('buy')
    expect(getPriceZone(100, 200, 200)).toBe('target')
    expect(getPriceZone(100, 200, 150)).toBe('between')
    expect(getPriceZone(100, 200, undefined)).toBeUndefined()
  })
})

describe('gapVsIndex', () => {
  it('is portfolio minus index', () => {
    expect(gapVsIndex(10, 8.2)).toBeCloseTo(1.8)
    expect(gapVsIndex(-1, 2)).toBe(-3)
  })
  it('is undefined when a value is missing', () => {
    expect(gapVsIndex(undefined, 1)).toBeUndefined()
    expect(gapVsIndex(1, undefined)).toBeUndefined()
  })
})

describe('investedPercent', () => {
  it('is the invested share of the pool, clamped', () => {
    expect(investedPercent(25, 100)).toBe(25)
    expect(investedPercent(150, 100)).toBe(100)
    expect(investedPercent(-5, 100)).toBe(0)
  })
  it('is undefined without a pool', () => {
    expect(investedPercent(10, 0)).toBeUndefined()
  })
})

describe('zeroOffset', () => {
  it('places 0% on the axis', () => {
    expect(zeroOffset([2, 4])).toBe(1) // all gains: zero is at the bottom
    expect(zeroOffset([-2, -4])).toBe(0) // all losses: zero is at the top
    expect(zeroOffset([3, -1])).toBe(0.75)
    expect(zeroOffset([0, 0])).toBe(1)
  })
})

describe('sinceBuyTotals', () => {
  const stock = (buy: number, current: number | undefined, lot = 1): WalletStock =>
    ({ name: 'AAAA', status: true, buy_price: buy, current_price: current, lot })

  it('sums profit and loss against the total cost', () => {
    // cost 10,000 + 20,000; delta +1,000 - 2,000
    const totals = sinceBuyTotals([stock(100, 110), stock(100, 90, 2)])
    expect(totals?.delta).toBe(-1000)
    expect(totals?.percentage).toBeCloseTo(-3.33, 2)
  })

  it('skips stocks without a price and is undefined with no cost', () => {
    expect(sinceBuyTotals([stock(100, undefined)])).toBeUndefined()
    expect(sinceBuyTotals([])).toBeUndefined()
  })
})
