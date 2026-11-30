import { allocationColor, remainingText, spentPercent } from './allocation'

describe('allocation helpers', () => {
  it('computes the spent percentage, treating no allocation as fully spent', () => {
    expect(spentPercent(50, 200)).toBe(25)
    expect(spentPercent(10, 0)).toBe(100)
  })

  it('picks the color by threshold', () => {
    expect(allocationColor(10)).toBe('primary.main')
    expect(allocationColor(60)).toBe('#fbc02d')
    expect(allocationColor(80)).toBe('warning.main')
    expect(allocationColor(100)).toBe('error.main')
  })

  it('describes what is left or over', () => {
    expect(remainingText(40, 100)).toBe('S$ 60 left')
    expect(remainingText(150, 100)).toBe('over by S$ 50')
  })
})
