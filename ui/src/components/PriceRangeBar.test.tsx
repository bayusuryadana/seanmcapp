import { render, screen } from '@testing-library/react'
import { PriceRangeBar } from './PriceRangeBar'
import { getPriceZone } from '../utils/stock'

describe('getPriceZone', () => {
  it('mirrors the telegram alert conditions', () => {
    expect(getPriceZone(100, 200, 100)).toBe('buy')
    expect(getPriceZone(100, 200, 90)).toBe('buy')
    expect(getPriceZone(100, 200, 200)).toBe('target')
    expect(getPriceZone(100, 200, 150)).toBe('between')
  })

  it('is undefined when a price is missing', () => {
    expect(getPriceZone(100, 200, undefined)).toBeUndefined()
    expect(getPriceZone(undefined, 200, 150)).toBeUndefined()
    expect(getPriceZone(100, undefined, 150)).toBeUndefined()
  })
})

describe('PriceRangeBar', () => {
  it('places the marker proportionally between best and fair', () => {
    render(<PriceRangeBar best={100} fair={200} current={150} />)
    expect(screen.getByTestId('price-marker')).toHaveStyle({ left: '50%' })
    expect(screen.getByRole('img')).toHaveAttribute('aria-label', expect.stringContaining('between best and fair price'))
  })

  it('clamps the marker to the ends of the bar', () => {
    const { rerender } = render(<PriceRangeBar best={100} fair={200} current={50} />)
    expect(screen.getByTestId('price-marker')).toHaveStyle({ left: '0%' })
    rerender(<PriceRangeBar best={100} fair={200} current={500} />)
    expect(screen.getByTestId('price-marker')).toHaveStyle({ left: '100%' })
  })

  it('shows no marker without a current price', () => {
    render(<PriceRangeBar best={100} fair={200} />)
    expect(screen.queryByTestId('price-marker')).not.toBeInTheDocument()
    expect(screen.getByRole('img')).toHaveAttribute('aria-label', 'Best 100 · Current - · Fair 200')
  })
})
