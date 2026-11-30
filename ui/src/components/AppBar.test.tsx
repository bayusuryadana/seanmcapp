import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { WalletAppBar } from './AppBar'

const mockNavigate = jest.fn()
jest.mock('react-router-dom', () => ({
  ...jest.requireActual('react-router-dom'),
  useNavigate: () => mockNavigate,
}))

const renderBar = (logoutHandler = jest.fn()) =>
  render(
    <MemoryRouter>
      <WalletAppBar logoutHandler={logoutHandler} />
    </MemoryRouter>
  )

describe('WalletAppBar', () => {
  it('navigates to the dashboard and stock routes', async () => {
    renderBar()
    await userEvent.click(screen.getByRole('button', { name: 'Dashboard' }))
    expect(mockNavigate).toHaveBeenCalledWith('/wallet')

    await userEvent.click(screen.getByRole('button', { name: 'Stock' }))
    expect(mockNavigate).toHaveBeenCalledWith('/wallet/stock')
  })

  it('links the logo to the launcher', () => {
    renderBar()
    expect(screen.getByRole('link', { name: 'Home' })).toHaveAttribute('href', '/')
  })

  it('marks the current tab', () => {
    render(
      <MemoryRouter initialEntries={['/wallet/stock']}>
        <WalletAppBar logoutHandler={jest.fn()} />
      </MemoryRouter>
    )
    expect(screen.getByRole('button', { name: 'Stock' })).toHaveAttribute('aria-current', 'page')
    expect(screen.getByRole('button', { name: 'Dashboard' })).not.toHaveAttribute('aria-current')
  })

  it('calls logoutHandler when Log out is clicked', async () => {
    const logout = jest.fn()
    renderBar(logout)
    await userEvent.click(screen.getByRole('button', { name: 'Log out' }))
    expect(logout).toHaveBeenCalledTimes(1)
  })
})

