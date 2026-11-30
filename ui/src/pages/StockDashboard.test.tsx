import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { StockDashboard } from './StockDashboard'
import { api } from '../utils/api'

jest.mock('../utils/api', () => ({ api: { post: jest.fn() } }))
const mockedApi = api as jest.Mocked<typeof api>

const stocks = [
  { name: 'BBCA', best_price: 100, current_price: 110, fair_price: 200, status: true, buy_price: 100, lot: 2 },
  { name: 'TLKM', best_price: 300, fair_price: 400, status: false },
]

describe('StockDashboard', () => {
  beforeEach(() => {
    mockedApi.post.mockImplementation((url: string) => {
      if (url === '/api/stock/getAll') return Promise.resolve({ data: { data: stocks } })
      if (url === '/api/stock/refresh') return Promise.resolve({ data: { data: stocks } })
      if (url === '/api/stock/summary?period=1d') return Promise.resolve({ data: { data: { jkse: { delta: 100, percentage: 1.43 }, portfolio: { delta: 2000, percentage: 10 }, positions: { BBCA: { delta: 2000, percentage: 10 } } } } })
      if (url === '/api/stock/progression?period=all') return Promise.resolve({ data: { data: [{ date: '2026-09-20', index: 0, portfolio: 0 }, { date: '2026-09-21', index: 1, portfolio: 2 }] } })
      return Promise.resolve({ data: { data: [] } })
    })
  })

  it('loads portfolio and wishlist', async () => {
    render(<StockDashboard />)

    await waitFor(() => expect(mockedApi.post).toHaveBeenCalledWith('/api/stock/getAll', {}))
    await waitFor(() => expect(mockedApi.post).toHaveBeenCalledWith('/api/stock/summary?period=1d', {}))
    expect(screen.getByText('Portfolio')).toBeInTheDocument()
    expect(screen.getByText('Wishlist')).toBeInTheDocument()
    expect(await screen.findByText('BBCA')).toBeInTheDocument()
    expect(screen.getByText('TLKM')).toBeInTheDocument()
    expect(screen.getByText('+100 (+1.43%)')).toBeInTheDocument()
    expect(screen.getByText('Rp +2,000 (+10.00%)')).toBeInTheDocument()
  })

  it('renders plain sections with no collapsible accordions', async () => {
    render(<StockDashboard />)
    await screen.findByText('BBCA')

    expect(screen.queryByRole('button', { name: /Portfolio/i })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Summary' })).not.toBeInTheDocument()
    expect(screen.queryByText('Summary')).not.toBeInTheDocument()
    expect(screen.getByText('Progression')).toBeVisible()
  })

  it('changes the selected range', async () => {
    render(<StockDashboard />)
    await screen.findByText('Progression')

    await userEvent.click(screen.getByRole('button', { name: '5D' }))
    expect(screen.getByText('Showing: 5D')).toBeInTheDocument()
    await waitFor(() => expect(mockedApi.post).toHaveBeenCalledWith('/api/stock/progression?period=5d', {}))
    await waitFor(() => expect(mockedApi.post).toHaveBeenCalledWith('/api/stock/summary?period=5d', {}))
  })

  it('refreshes prices', async () => {
    render(<StockDashboard />)
    await screen.findByText('BBCA')

    await userEvent.click(screen.getByRole('button', { name: /Refresh prices/i }))
    await waitFor(() => expect(mockedApi.post).toHaveBeenCalledWith('/api/stock/refresh', {}))
    await waitFor(() => expect(mockedApi.post).toHaveBeenCalledWith('/api/stock/progression?period=all', {}))
  })

  it('masks and restores the requested money values', async () => {
    render(<StockDashboard />)
    await screen.findByText('BBCA')

    await userEvent.click(screen.getByRole('button', { name: 'Hide money values' }))
    expect(screen.getAllByText('Rp ••••••').length).toBeGreaterThan(0)
    expect(screen.getAllByText('••••••').length).toBeGreaterThan(0)
    expect(screen.getByText('Bought Rp ••••••')).toBeInTheDocument()
    expect(screen.queryByText('Bought Rp 20,000')).not.toBeInTheDocument()

    await userEvent.click(screen.getByRole('button', { name: 'Show money values' }))
    expect(screen.getByText('Bought Rp 20,000')).toBeInTheDocument()
  })

  it('opens the edit modal from a row', async () => {
    render(<StockDashboard />)
    await screen.findByText('BBCA')

    await userEvent.click(screen.getAllByLabelText('edit')[0])
    expect(await screen.findByRole('heading', { name: 'Edit Stock' })).toBeInTheDocument()
  })

  it('shows an alert when getAll fails', async () => {
    mockedApi.post.mockReset()
    mockedApi.post.mockRejectedValue(new Error('down'))
    render(<StockDashboard />)
    expect(await screen.findByRole('alert')).toHaveTextContent('Data failed to fetch/parse!')
  })

  it('shows an alert when refresh fails', async () => {
    mockedApi.post.mockImplementation((url: string) => {
      if (url === '/api/stock/getAll') return Promise.resolve({ data: { data: stocks } })
      if (url === '/api/stock/summary?period=1d') return Promise.resolve({ data: { data: { jkse: { delta: 100, percentage: 1.43 }, portfolio: { delta: 2000, percentage: 10 }, positions: { BBCA: { delta: 2000, percentage: 10 } } } } })
      return Promise.reject(new Error('refresh down'))
    })
    render(<StockDashboard />)
    await screen.findByText('BBCA')

    await userEvent.click(screen.getByRole('button', { name: /Refresh prices/i }))
    expect(await screen.findByRole('alert')).toHaveTextContent('Failed to refresh prices!')
  })
})
