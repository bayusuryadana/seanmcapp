import { render, screen, within } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { Resume } from './Resume'

const renderResume = () => render(<MemoryRouter><Resume /></MemoryRouter>)

describe('Resume', () => {
  it('shows the name, title and the main sections', () => {
    renderResume()
    expect(screen.getByRole('heading', { level: 1, name: 'Bayu Suryadana' })).toBeInTheDocument()
    expect(screen.getByText('Senior Software Engineer', { selector: 'p' })).toBeInTheDocument()
    for (const section of ['Experience', 'Skills', 'Education']) {
      expect(screen.getByRole('heading', { name: section })).toBeInTheDocument()
    }
  })

  it('lists the roles newest first', () => {
    renderResume()
    const roles = screen.getAllByRole('article')
    expect(roles).toHaveLength(3)
    expect(within(roles[0]).getByText(/March 2026/)).toBeInTheDocument()
    expect(within(roles[2]).getByText(/Bangkok/)).toBeInTheDocument()
  })

  it('bolds the outcome in a bullet', () => {
    renderResume()
    expect(screen.getByText('reducing deployment time by 50%').tagName).toBe('B')
  })

  it('links to email, GitHub and Instagram, opening web links safely', () => {
    renderResume()
    // The links are shown in the header and the footer.
    expect(screen.getAllByRole('link', { name: 'Email' })[0]).toHaveAttribute('href', 'mailto:bayusuryadana@gmail.com')
    for (const [name, href] of [['GitHub', 'https://github.com/bayusuryadana'], ['Instagram', 'https://www.instagram.com/bayu.suryadana/']]) {
      const link = screen.getAllByRole('link', { name })[0]
      expect(link).toHaveAttribute('href', href)
      expect(link).toHaveAttribute('target', '_blank')
      expect(link).toHaveAttribute('rel', 'noopener noreferrer')
    }
  })

  it('does not publish the phone number or a LinkedIn link', () => {
    const { container } = renderResume()
    expect(container.textContent).not.toMatch(/83861390|\+65/)
    expect(screen.queryByRole('link', { name: /linkedin/i })).not.toBeInTheDocument()
  })

  it('links back to the launcher', () => {
    renderResume()
    for (const link of screen.getAllByRole('link', { name: /Back to home/ })) {
      expect(link).toHaveAttribute('href', '/')
    }
  })

  it('sets the tab title and restores it on leave', () => {
    document.title = 'Seanmcapp'
    const { unmount } = renderResume()
    expect(document.title).toBe('Bayu Suryadana – Resume')
    unmount()
    expect(document.title).toBe('Seanmcapp')
  })
})
