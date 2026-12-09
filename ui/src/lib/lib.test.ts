import { changeColor, isMonth, monthTitle, shiftMonth, signed, signedPercent, toMonth } from './format'
import { distanceToBest, gainAmount, gainPercent, gapVsIndex, investedPercent, priceZone, sinceBuyTotals, totalBought, zeroOffset } from './stock'
import type { Stock } from '../api'

const stock = (extra: Partial<Stock> = {}) => ({ name: 'BBCA', best_price: 100, fair_price: 200, status: true, consider_sell: false, signal: 'hold', ...extra }) as Stock

describe('format', () => {
  it('shifts months across years', () => {
    expect(shiftMonth(202601, -1)).toBe(202512)
    expect(shiftMonth(202512, 1)).toBe(202601)
    expect(toMonth(new Date(2026, 4, 9))).toBe(202605)
  })
  it('titles and validates months', () => {
    expect(monthTitle(202603)).toBe('March 2026')
    expect(isMonth('202613')).toBe(false)
    expect(isMonth('202612')).toBe(true)
  })
  it('signs numbers and picks colours', () => {
    expect(signed(5)).toBe('+5')
    expect(signed(-5)).toBe('-5')
    expect(signedPercent(1.234)).toBe('+1.23%')
    expect(changeColor(1)).toBe('success.main')
    expect(changeColor(-1)).toBe('error.main')
    expect(changeColor(undefined)).toBe('text.secondary')
  })
})

describe('stock maths', () => {
  it('finds the price zone', () => {
    expect(priceZone(100, 200, 90)).toBe('buy')
    expect(priceZone(100, 200, 200)).toBe('target')
    expect(priceZone(100, 200, 150)).toBe('between')
    expect(priceZone(100, 200, null)).toBeUndefined()
  })
  it('computes gaps and shares', () => {
    expect(gapVsIndex(5, 2)).toBe(3)
    expect(gapVsIndex(undefined, 2)).toBeUndefined()
    expect(investedPercent(50, 100)).toBe(50)
    expect(investedPercent(500, 100)).toBe(100)
    expect(investedPercent(5, 0)).toBeUndefined()
    expect(zeroOffset([1, 3])).toBe(1)
    expect(zeroOffset([0])).toBe(1)
    expect(zeroOffset([-1, 1])).toBe(0.5)
  })
  it('computes positions', () => {
    const s = stock({ buy_price: 100, lot: 2, current_price: 110 })
    expect(totalBought(s)).toBe(20000)
    expect(gainPercent(s)).toBeCloseTo(10)
    expect(gainAmount(s)).toBe(2000)
    expect(distanceToBest(s)).toBeCloseTo(10)
    expect(sinceBuyTotals([s, stock()])).toEqual({ delta: 2000, percentage: 10 })
    expect(sinceBuyTotals([stock()])).toBeUndefined()
    expect(gainAmount(stock())).toBeUndefined()
  })
})
