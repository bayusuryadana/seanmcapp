import { render, screen } from '@testing-library/react'
import { AllocationBar } from './AllocationBar'

describe('AllocationBar', () => {
  it('shows spent, allocated, percent and what is left', () => {
    render(<AllocationBar name="Daily" expense={40} alloc={100} />)
    expect(screen.getByText('Daily')).toBeInTheDocument()
    expect(screen.getByText('40%')).toBeInTheDocument()
    expect(screen.getByText('S$ 60 left')).toBeInTheDocument()
    expect(screen.getByRole('progressbar', { name: 'Daily spent' })).toBeInTheDocument()
  })

  it('shows over budget in the text and caps the bar', () => {
    render(<AllocationBar name="Fun" expense={150} alloc={100} />)
    expect(screen.getByText('over by S$ 50')).toBeInTheDocument()
    expect(screen.getByRole('progressbar')).toHaveAttribute('aria-valuenow', '100')
  })

  it('has no bar without an allocation', () => {
    render(<AllocationBar name="Total spent" expense={25} alloc={0} large />)
    expect(screen.queryByRole('progressbar')).not.toBeInTheDocument()
    expect(screen.queryByText(/left|over by/)).not.toBeInTheDocument()
  })
})
