import { render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { Resume } from './Resume'

describe('Resume', () => {
  it('shows a placeholder with a link back home', () => {
    render(<MemoryRouter><Resume /></MemoryRouter>)
    expect(screen.getByRole('heading', { name: 'Resume' })).toBeInTheDocument()
    expect(screen.getByText('Coming soon.')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: /Back to home/ })).toHaveAttribute('href', '/')
  })
})
