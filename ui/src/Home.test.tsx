import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { Home } from './Home'

const mockNavigate = jest.fn()
jest.mock('react-router-dom', () => ({
  ...jest.requireActual('react-router-dom'),
  useNavigate: () => mockNavigate,
}))

const renderHome = () => render(<MemoryRouter><Home /></MemoryRouter>)

describe('Home', () => {
  beforeEach(() => mockNavigate.mockClear())

  it('shows the logo', () => {
    renderHome()
    expect(screen.getByRole('img', { name: 'seanmcrayz' })).toBeInTheDocument()
  })

  it.each([
    ['Wallet', '/wallet'],
    ['Stocks', '/wallet/stock'],
    ['Resume', '/resume'],
  ])('opens %s at %s', async (name, path) => {
    renderHome()
    await userEvent.click(screen.getByRole('button', { name }))
    expect(mockNavigate).toHaveBeenCalledWith(path)
  })

  it('shows Games as a disabled placeholder', async () => {
    renderHome()
    const games = screen.getByRole('button', { name: 'Games' })
    expect(games).toBeDisabled()
    expect(screen.getByText('Soon')).toBeInTheDocument()
    await userEvent.click(games)
    expect(mockNavigate).not.toHaveBeenCalled()
  })

  it('marks the tiles that need a login', () => {
    renderHome()
    expect(screen.getAllByTitle('Login required')).toHaveLength(2)
  })
})
