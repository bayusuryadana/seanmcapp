import { render, screen } from '@testing-library/react'
import { PortfolioChart } from './PortfolioChart'

describe('PortfolioChart', () => {
  it('shows a placeholder without data', () => {
    render(<PortfolioChart data={[]} />)
    expect(screen.getByText('Price progression will appear after prices are available.')).toBeInTheDocument()
  })

  it('renders the chart container when there is data', () => {
    const { container } = render(<PortfolioChart data={[{ date: '2026-09-20', index: 0, portfolio: 0 }, { date: '2026-09-21', index: 1, portfolio: -2 }]} />)
    expect(container.querySelector('.recharts-responsive-container')).toBeInTheDocument()
    expect(screen.queryByText('Price progression will appear after prices are available.')).not.toBeInTheDocument()
  })
})
