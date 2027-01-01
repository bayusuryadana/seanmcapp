import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { Route, Routes } from 'react-router-dom'
import { getToken, setToken } from '../auth'
import { LoginPage, WalletLayout } from './auth/AuthPages'
import { HomePage } from './home/HomePage'
import { ResumePage } from './resume/ResumePage'
import { StockPage } from './stock/StockPage'
import { WalletPage } from './wallet/WalletPage'
import { mockApi, renderPage } from '../testing'

beforeEach(() => { localStorage.clear(); setToken('t') })
afterEach(() => { vi.unstubAllGlobals(); vi.restoreAllMocks() })

const dashboard = {
  savings: { dbs: 1000, bca: 2000000 },
  planned: { sgd: 500, idr: 700 },
  chart: { balance: [{ date: 202601, sum: 1000 }, { date: 202602, sum: 2000 }] },
  allocations: [{ name: 'Rent', expense: 50, alloc: 100 }, { name: 'Misc', expense: 10, alloc: 0 }],
  detail: [
    { id: 1, date: 202601, name: 'Lunch', category: 'Daily', currency: 'SGD', account: 'DBS', amount: -5, status: 'done' },
    { id: 2, date: 202601, name: 'Gojek', category: 'Daily', currency: 'IDR', account: 'BCA', amount: -9000, status: 'on_cc' },
  ],
}

describe('home and resume', () => {
  it('lists apps', () => {
    renderPage(<HomePage />)
    expect(screen.getByRole('button', { name: 'Wallet' })).toBeEnabled()
    expect(screen.getByRole('button', { name: 'Games' })).toBeDisabled()
  })
  it('renders the resume and sets the title', () => {
    renderPage(<ResumePage />)
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Bayu Suryadana')
    expect(document.title).toContain('Resume')
  })
})

describe('auth', () => {
  const app = (path: string) => renderPage(
    <Routes>
      <Route path="/wallet/login" element={<LoginPage />} />
      <Route element={<WalletLayout />}><Route path="/wallet" element={<p>dash</p>} /></Route>
    </Routes>, path)

  it('redirects to login when logged out', () => {
    setToken(null)
    app('/wallet')
    expect(screen.getByText('Sign in')).toBeInTheDocument()
  })
  it('logs in and shows the wrong password message', async () => {
    setToken(null)
    mockApi({ 'POST /api/session': Object.assign(new Error('bad'), { status: 401 }) })
    app('/wallet/login')
    await userEvent.type(screen.getByLabelText(/password/i), 'x{enter}')
    expect(await screen.findByText('Salah password goblok!')).toBeInTheDocument()
  })
  it('stores the token on success, then logs out', async () => {
    setToken(null)
    mockApi({ 'POST /api/session': { token: 'abc' } })
    app('/wallet/login')
    await userEvent.type(screen.getByLabelText(/password/i), 'x{enter}')
    expect(await screen.findByText('dash')).toBeInTheDocument()
    expect(getToken()).toBe('abc')
    await userEvent.click(screen.getByRole('button', { name: 'Log out' }))
    expect(await screen.findByText('Sign in')).toBeInTheDocument()
  })
  it('shows a generic message on a server failure', async () => {
    setToken(null)
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('down')))
    app('/wallet/login')
    await userEvent.type(screen.getByLabelText(/password/i), 'x{enter}')
    expect(await screen.findByText('Gatau nih gabisanya kenapa tot!')).toBeInTheDocument()
  })
  it('drops an expired token', () => {
    localStorage.setItem('tokenExpiry', '1')
    expect(getToken()).toBeNull()
  })
})

describe('wallet page', () => {
  it('shows the dashboard and creates an entry', async () => {
    const calls = mockApi({ 'GET /api/wallets': dashboard, 'POST /api/wallets': { id: 3 } })
    renderPage(<WalletPage />)
    expect(await screen.findByText('Lunch')).toBeInTheDocument()
    expect(screen.getByText('Total spent')).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'add wallet detail' }))
    const dialog = screen.getByRole('dialog')
    await userEvent.type(within(dialog).getByRole('textbox', { name: /name/i }), 'Tea')
    await userEvent.type(within(dialog).getByRole('spinbutton'), '-3')
    await userEvent.click(within(dialog).getAllByRole('combobox')[0])
    await userEvent.click(screen.getByRole('option', { name: 'Daily' }))
    await userEvent.click(within(dialog).getAllByRole('combobox')[1])
    await userEvent.click(screen.getByRole('option', { name: 'SGD' }))
    await userEvent.click(within(dialog).getByRole('button', { name: 'Submit' }))
    await waitFor(() => expect(calls.some((c) => c.key === 'POST /api/wallets')).toBe(true))
    expect(calls.find((c) => c.key === 'POST /api/wallets')?.body).toMatchObject({ name: 'Tea', amount: -3, account: 'DBS', currency: 'SGD', category: 'Daily' })
  })
  it('edits and deletes an entry', async () => {
    const calls = mockApi({ 'GET /api/wallets': dashboard, 'DELETE /api/wallets/1': undefined })
    vi.spyOn(window, 'confirm').mockReturnValue(true)
    renderPage(<WalletPage />)
    await userEvent.click(await screen.findByText('Lunch'))
    await userEvent.click(screen.getByRole('button', { name: 'Delete' }))
    await waitFor(() => expect(calls.some((c) => c.key === 'DELETE /api/wallets/1')).toBe(true))
  })
  it('applies a template and reports the result', async () => {
    mockApi({ 'GET /api/wallets': dashboard, 'POST /api/wallet-templates/apply': { inserted: 2, skipped: 1 } })
    renderPage(<WalletPage />)
    await screen.findByText('Lunch')
    await userEvent.click(screen.getByRole('button', { name: 'add template' }))
    await userEvent.click(screen.getByRole('button', { name: 'Add' }))
    expect(await screen.findByText('Added 2 entries, skipped 1 duplicate')).toBeInTheDocument()
  })
  it('reports missing templates, changes month and shows load errors', async () => {
    mockApi({ 'GET /api/wallets': dashboard, 'POST /api/wallet-templates/apply': new Error('x') })
    renderPage(<WalletPage />)
    await screen.findByText('Lunch')
    await userEvent.click(screen.getByRole('button', { name: 'add template' }))
    await userEvent.click(screen.getByRole('button', { name: 'Add' }))
    expect(await screen.findByText('Failed to apply template!')).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'close' }))
    await userEvent.click(screen.getByRole('button', { name: 'previous month' }))
    await waitFor(() => expect(vi.mocked(fetch).mock.calls.filter(([url]) => String(url).startsWith('/api/wallets?month=')).length).toBe(2))
  })
  it('shows an error when loading fails', async () => {
    mockApi({ 'GET /api/wallets': new Error('boom') })
    renderPage(<WalletPage />)
    expect(await screen.findByText('Data failed to fetch/parse!')).toBeInTheDocument()
  })
})

const stocks = [
  { name: 'BBCA', best_price: 100, fair_price: 200, current_price: 90, status: true, buy_price: 100, lot: 2, buy_date: '2026-01-01', consider_sell: true, signal: 'consider_double_down' },
  { name: 'TLKM', best_price: 100, fair_price: 200, current_price: 150, status: false, consider_sell: false, signal: 'watch' },
]
const summary = { portfolio: { delta: 10, percentage: 1 }, jkse: { delta: 5, percentage: 0.5 }, benchmark: { delta: 5, percentage: 0.5 }, positions: {} }

describe('stock page', () => {
  it('shows portfolio and wishlist and switches period', async () => {
    mockApi({ 'GET /api/stocks/summary': summary, 'GET /api/stocks/progression': [{ date: '2026-01-01', portfolio: 1, index: 0.5 }], 'GET /api/stocks': stocks })
    renderPage(<StockPage />)
    expect(await screen.findByText('BBCA')).toBeInTheDocument()
    expect(screen.getByText('TLKM')).toBeInTheDocument()
    expect(screen.getByText('Consider to sell')).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: '1MO' }))
    expect((await screen.findAllByText('+0.50%')).length).toBeGreaterThan(0)
    await userEvent.click(screen.getByRole('button', { name: 'Hide money values' }))
    expect(screen.getAllByText(/••••••/).length).toBeGreaterThan(0)
  })
  it('creates a stock with validation', async () => {
    const calls = mockApi({ 'GET /api/stocks': stocks, 'POST /api/stocks': { name: 'ABCD' } })
    renderPage(<StockPage />)
    await screen.findByText('BBCA')
    await userEvent.click(screen.getAllByRole('button', { name: 'Add' })[1])
    const dialog = screen.getByRole('dialog')
    await userEvent.type(within(dialog).getByLabelText(/^Name/), 'abc{enter}')
    expect(await screen.findByText('Name must be exactly 4 capital letters!')).toBeInTheDocument()
    await userEvent.clear(within(dialog).getByLabelText(/^Name/))
    await userEvent.type(within(dialog).getByLabelText(/^Name/), 'ABCD')
    await userEvent.type(within(dialog).getByLabelText(/^Best/), '10')
    await userEvent.type(within(dialog).getByLabelText(/^Fair/), '20')
    await userEvent.click(within(dialog).getByRole('button', { name: 'Submit' }))
    await waitFor(() => expect(calls.some((c) => c.key === 'POST /api/stocks')).toBe(true))
    expect(calls.find((c) => c.key === 'POST /api/stocks')?.body).toMatchObject({ name: 'ABCD', best_price: 10, fair_price: 20, status: false, lot: null })
  })
  it('edits an owned stock and deletes it', async () => {
    const calls = mockApi({ 'GET /api/stocks': stocks, 'PUT /api/stocks/BBCA': {}, 'DELETE /api/stocks/BBCA': undefined })
    vi.spyOn(window, 'confirm').mockReturnValue(true)
    renderPage(<StockPage />)
    await userEvent.click(await screen.findByText('BBCA'))
    expect(screen.getByText(/Total bought/)).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Submit' }))
    await waitFor(() => expect(calls.some((c) => c.key === 'PUT /api/stocks/BBCA')).toBe(true))
    await userEvent.click(await screen.findByText('BBCA'))
    await userEvent.click(screen.getByRole('button', { name: 'Delete' }))
    await waitFor(() => expect(calls.some((c) => c.key === 'DELETE /api/stocks/BBCA')).toBe(true))
  })
  it('refreshes prices and reports failure', async () => {
    mockApi({ 'GET /api/stocks': stocks, 'POST /api/stocks/refresh': new Error('x') })
    renderPage(<StockPage />)
    await screen.findByText('BBCA')
    await userEvent.click(screen.getByRole('button', { name: /refresh prices/i }))
    expect(await screen.findByText('Failed to refresh prices!')).toBeInTheDocument()
  })
  it('previews and applies an import', async () => {
    const row = { name: 'BBCA', action: 'update', owned: true, old_best: 100, new_best: 110, old_fair: 200, new_fair: 220 }
    const calls = mockApi({
      'GET /api/stocks': stocks,
      'POST /api/stocks/import/preview': { rows: [row, { ...row, name: 'XXXX', action: 'remove', warning: 'check' }], skipped: 3 },
      'POST /api/stocks/import': { updated: 1, inserted: 0, removed: 0, flagged: 0 },
    })
    renderPage(<StockPage />)
    await screen.findByText('BBCA')
    await userEvent.click(screen.getByRole('button', { name: 'Import' }))
    const file = new File(['%PDF'], 'a.pdf', { type: 'application/pdf' })
    await userEvent.upload(screen.getByLabelText('PDF file'), file)
    expect(await screen.findByText('check')).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Apply' }))
    expect(await screen.findByText(/Done: 1 updated/)).toBeInTheDocument()
    expect(calls.find((c) => c.key === 'POST /api/stocks/import')?.body).toEqual({ rows: [{ name: 'BBCA', action: 'update', best_price: 110, fair_price: 220 }] })
  })
  it('shows an import error', async () => {
    mockApi({ 'GET /api/stocks': stocks, 'POST /api/stocks/import/preview': new Error('not a PDF') })
    renderPage(<StockPage />)
    await screen.findByText('BBCA')
    await userEvent.click(screen.getByRole('button', { name: 'Import' }))
    await userEvent.upload(screen.getByLabelText('PDF file'), new File(['x'], 'a.pdf', { type: 'application/pdf' }))
    expect(await screen.findByText('not a PDF')).toBeInTheDocument()
  })
})
