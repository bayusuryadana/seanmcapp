import { render, screen } from '@testing-library/react'
import { StatCard } from './StatCard'

describe('StatCard', () => {
  it('renders label, period, value and detail', () => {
    render(<StatCard label="Portfolio" period="1D" value="Rp +2,000" detail="+10.00%" />)
    expect(screen.getByText('Portfolio')).toBeInTheDocument()
    expect(screen.getByText('1D')).toBeInTheDocument()
    expect(screen.getByText('Rp +2,000')).toBeInTheDocument()
    expect(screen.getByText('+10.00%')).toBeInTheDocument()
  })

  it('omits the period and renders children', () => {
    render(<StatCard label="Cash" value="Rp 1" ><span>bar</span></StatCard>)
    expect(screen.queryByText('1D')).not.toBeInTheDocument()
    expect(screen.getByText('bar')).toBeInTheDocument()
  })
})
