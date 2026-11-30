import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { StockDashboard } from './StockDashboard'
import { api } from '../utils/api'

jest.mock('../utils/api', () => ({ api: { post: jest.fn() } }))
const mockedApi = api as jest.Mocked<typeof api>

const summary1d = { jkse: { delta: 100, percentage: 1.43 }, portfolio: { delta: 2000, percentage: 10 }, benchmark: { delta: 500, percentage: 2.5 }, positions: { BBCA: { delta: 2000, percentage: 10 } } }

const stocks = [
  { name: 'BBCA', best_price: 100, current_price: 110, fair_price: 200, status: true, buy_price: 100, lot: 2, buy_date: '2026-03-14' },
  { name: 'TLKM', best_price: 300, fair_price: 400, status: false },
]

describe('StockDashboard', () => {
  beforeEach(() => {
    mockedApi.post.mockImplementation((url: string) => {
      if (url === '/api/stock/getAll') return Promise.resolve({ data: { data: stocks } })
      if (url === '/api/stock/refresh') return Promise.resolve({ data: { data: stocks } })
      if (url === '/api/stock/summary?period=1d') return Promise.resolve({ data: { data: summary1d } })
      if (url === '/api/stock/progression?period=1d') return Promise.resolve({ data: { data: [{ date: '2026-09-20', index: 0, portfolio: 0 }, { date: '2026-09-21', index: 1, portfolio: 2 }] } })
      return Promise.resolve({ data: { data: [] } })
    })
  })

  const openPeriod = async (name: string) => {
    await screen.findByText('BBCA')
    await userEvent.click(screen.getByRole('button', { name }))
  }

  it('opens on Overall with the since-buy portfolio and n/a for the Index comparison', async () => {
    render(<StockDashboard />)

    expect(await screen.findByText('BBCA')).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Portfolio' })).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Wishlist' })).toBeInTheDocument()
    expect(screen.getByText('TLKM')).toBeInTheDocument()
    expect(screen.getByText('Showing: Overall (since buy)')).toBeInTheDocument()
    // since buy: (110 - 100) * 2 * 100 = +2,000 on a 20,000 cost
    expect(screen.getAllByText('Rp +2,000').length).toBeGreaterThan(0)
    expect(screen.getAllByText('+10.00%').length).toBeGreaterThan(0)
    expect(screen.getAllByText('n/a')).toHaveLength(2)
    expect(screen.getAllByText('Pick a period to compare')).toHaveLength(2)
    expect(screen.getAllByText('Since buy')).toHaveLength(3)
    expect(screen.queryByText('Progression')).not.toBeInTheDocument()
    // Overall needs no period requests.
    expect(mockedApi.post).not.toHaveBeenCalledWith(expect.stringContaining('/api/stock/summary'), expect.anything())
    expect(mockedApi.post).not.toHaveBeenCalledWith(expect.stringContaining('/api/stock/progression'), expect.anything())
  })

  it('compares against the holding-window benchmark for a period', async () => {
    render(<StockDashboard />)
    await openPeriod('1D')

    await waitFor(() => expect(mockedApi.post).toHaveBeenCalledWith('/api/stock/summary?period=1d', {}))
    expect(await screen.findByText('+1.43%')).toBeInTheDocument()
    expect(screen.getByText('Showing: 1D')).toBeInTheDocument()
    // vs Index = portfolio 10.00 - benchmark 2.50
    expect(screen.getByText('+7.50%')).toBeInTheDocument()
    expect(screen.getByText('ahead of index')).toBeInTheDocument()
    expect(screen.queryByText('n/a')).not.toBeInTheDocument()
    // 1D has no chart and no progression request.
    expect(screen.queryByText('Progression')).not.toBeInTheDocument()
    expect(mockedApi.post).not.toHaveBeenCalledWith('/api/stock/progression?period=1d', {})
  })

  it('renders plain sections with no collapsible accordions', async () => {
    render(<StockDashboard />)
    await screen.findByText('BBCA')

    expect(screen.queryByRole('button', { name: /Portfolio/i })).not.toBeInTheDocument()
    expect(screen.queryByText('Summary')).not.toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: '5D' }))
    expect(await screen.findByText('Progression')).toBeVisible()
  })

  it('splits Overall from the period buttons', async () => {
    render(<StockDashboard />)
    await screen.findByText('BBCA')

    expect(screen.getByRole('button', { name: 'Overall' })).toBeInTheDocument()
    const labels = ['1D', '5D', '1MO', '3MO', '6MO', 'YTD', '1Y']
    labels.forEach((label) => expect(screen.getByRole('button', { name: label })).toBeInTheDocument())
  })

  it('changes the selected range and loads its chart', async () => {
    render(<StockDashboard />)
    await openPeriod('5D')

    expect(screen.getByText('Showing: 5D')).toBeInTheDocument()
    await waitFor(() => expect(mockedApi.post).toHaveBeenCalledWith('/api/stock/progression?period=5d', {}))
    await waitFor(() => expect(mockedApi.post).toHaveBeenCalledWith('/api/stock/summary?period=5d', {}))
    expect(screen.getByText('Progression')).toBeInTheDocument()
  })

  it('warns about owned stocks without a buy date', async () => {
    mockedApi.post.mockImplementation((url: string) =>
      Promise.resolve({ data: { data: url === '/api/stock/getAll' ? [{ ...stocks[0], buy_date: undefined }, stocks[1]] : [] } })
    )
    render(<StockDashboard />)
    expect(await screen.findByText(/1 owned stock has no buy date/)).toBeInTheDocument()
  })

  it('does not warn when every owned stock has a buy date', async () => {
    render(<StockDashboard />)
    await screen.findByText('BBCA')
    expect(screen.queryByText(/no buy date/)).not.toBeInTheDocument()
  })

  it('refreshes prices', async () => {
    render(<StockDashboard />)
    await screen.findByText('BBCA')

    await userEvent.click(screen.getByRole('button', { name: /Refresh prices/i }))
    await waitFor(() => expect(mockedApi.post).toHaveBeenCalledWith('/api/stock/refresh', {}))
  })

  it('masks and restores the requested money values', async () => {
    render(<StockDashboard />)
    await screen.findByText('BBCA')

    await userEvent.click(screen.getByRole('button', { name: 'Hide money values' }))
    expect(screen.getAllByText('Rp ••••••').length).toBeGreaterThan(0)
    // Percentages stay visible, only the Rupiah values are masked.
    expect(screen.getAllByText('+10.00%').length).toBeGreaterThan(0)
    expect(screen.getByText('Bought Rp ••••••')).toBeInTheDocument()
    expect(screen.queryByText('Bought Rp 20,000')).not.toBeInTheDocument()

    await userEvent.click(screen.getByRole('button', { name: 'Show money values' }))
    expect(screen.getByText('Bought Rp 20,000')).toBeInTheDocument()
  })

  it('opens the edit modal from a row', async () => {
    render(<StockDashboard />)
    await screen.findByText('BBCA')

    await userEvent.click(screen.getByText('BBCA'))
    expect(await screen.findByRole('heading', { name: 'Edit Stock' })).toBeInTheDocument()

    // Delete is inside the edit dialog and leads to the confirmation.
    await userEvent.click(screen.getByRole('button', { name: 'Delete' }))
    expect(await screen.findByText(/Are you sure you want to delete/)).toBeInTheDocument()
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
      if (url === '/api/stock/summary?period=1d') return Promise.resolve({ data: { data: summary1d } })
      return Promise.reject(new Error('refresh down'))
    })
    render(<StockDashboard />)
    await screen.findByText('BBCA')

    await userEvent.click(screen.getByRole('button', { name: /Refresh prices/i }))
    expect(await screen.findByRole('alert')).toHaveTextContent('Failed to refresh prices!')
  })
})
