import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { Stock } from './Stock'
import { WalletStock } from '../utils/model'

const owned: WalletStock = {
  name: 'BBCA',
  best_price: 100,
  current_price: 110,
  fair_price: 200,
  status: true,
  buy_price: 100,
  lot: 2,
}

const bodyRows = () => screen.getAllByRole('row').slice(1)

describe('Stock', () => {
  const handlers = () => ({
    editHandler: jest.fn(),
    createHandler: jest.fn(),
  })

  it('shows total bought and P/L in the portfolio position column', () => {
    render(<Stock title="Portfolio" rows={[owned]} showOwnedColumns {...handlers()} />)

    expect(screen.getByText('Portfolio')).toBeInTheDocument()
    expect(screen.getByText('BBCA')).toBeInTheDocument()
    // total bought = 100 * 2 * 100 = 20,000; P/L = (110 - 100) * 2 * 100 = +2,000 (+10%)
    expect(screen.getByText('Bought Rp 20,000')).toBeInTheDocument()
    expect(screen.getByText('+10%')).toBeInTheDocument()
    expect(screen.getByText('Rp +2,000')).toBeInTheDocument()
    expect(screen.queryByText(/lot/i)).not.toBeInTheDocument()
  })

  it('uses the period performance instead of the overall P/L when given', () => {
    render(
      <Stock title="Portfolio" rows={[owned]} showOwnedColumns performance={{ BBCA: { delta: -500, percentage: -2.5 } }} {...handlers()} />
    )
    expect(screen.getByText('-2.5%')).toBeInTheDocument()
    expect(screen.getByText('Rp -500')).toBeInTheDocument()
  })

  it('shows distance to best for the wishlist and drops owned columns', () => {
    render(
      <Stock
        title="Wishlist"
        rows={[{ name: 'TLKM', best_price: 300, current_price: 312, fair_price: 400, status: false }]}
        showOwnedColumns={false}
        {...handlers()}
      />
    )
    expect(screen.getByText('+4.0% above best')).toBeInTheDocument()
    expect(screen.queryByText('Position')).not.toBeInTheDocument()
    expect(screen.queryByText(/Bought/)).not.toBeInTheDocument()
  })

  it('flags wishlist stocks in the buy zone', () => {
    render(
      <Stock
        title="Wishlist"
        rows={[{ name: 'TLKM', best_price: 300, current_price: 290, fair_price: 400, status: false, signal: 'buy_zone' }]}
        showOwnedColumns={false}
        {...handlers()}
      />
    )
    expect(screen.getByText('3.3% below best')).toBeInTheDocument()
    expect(screen.getByText('In buy zone')).toBeInTheDocument()
  })

  it('shows the backend status chip under the ticker', () => {
    render(<Stock title="Portfolio" rows={[{ ...owned, signal: 'consider_sell_or_double_down' }]} showOwnedColumns {...handlers()} />)
    expect(screen.getByText('Consider sell or double-down')).toBeInTheDocument()
  })

  it('sorts the portfolio by P/L percentage, best first, missing last', () => {
    const rows: WalletStock[] = [
      { ...owned, name: 'LOW', current_price: 105, lot: 100 }, // +5% with the biggest position
      { ...owned, name: 'HIGH', current_price: 120, lot: 1 }, // +20%
      { name: 'NONE', best_price: 100, fair_price: 200, status: true },
      { ...owned, name: 'LOSS', current_price: 90, lot: 5 }, // -10%
    ]
    render(<Stock title="Portfolio" rows={rows} showOwnedColumns {...handlers()} />)
    expect(bodyRows().map((r) => within(r).getAllByRole('cell')[0].textContent)).toEqual(['HIGH', 'LOW', 'LOSS', 'NONE'])
  })

  it('sorts by the period percentage when performance is given', () => {
    const rows: WalletStock[] = [{ ...owned, name: 'A' }, { ...owned, name: 'B' }]
    render(
      <Stock title="Portfolio" rows={rows} showOwnedColumns performance={{ A: { delta: 1, percentage: 1 }, B: { delta: 2, percentage: 3 } }} {...handlers()} />
    )
    expect(bodyRows().map((r) => within(r).getAllByRole('cell')[0].textContent)).toEqual(['B', 'A'])
  })

  it('sorts the wishlist by closest to best price, missing prices last', () => {
    const rows: WalletStock[] = [
      { name: 'FAR', best_price: 100, current_price: 150, fair_price: 200, status: false },
      { name: 'NOPRICE', best_price: 100, fair_price: 200, status: false },
      { name: 'NEAR', best_price: 100, current_price: 105, fair_price: 200, status: false },
    ]
    render(<Stock title="Wishlist" rows={rows} showOwnedColumns={false} {...handlers()} />)
    expect(bodyRows().map((r) => within(r).getAllByRole('cell')[0].textContent)).toEqual(['NEAR', 'FAR', 'NOPRICE'])
  })

  it('creates from the Add button and edits by clicking a row', async () => {
    const h = handlers()
    render(<Stock title="Portfolio" rows={[owned]} showOwnedColumns {...h} />)

    await userEvent.click(screen.getByRole('button', { name: /Add/ }))
    expect(h.createHandler).toHaveBeenCalled()

    await userEvent.click(bodyRows()[0])
    expect(h.editHandler).toHaveBeenCalledWith(owned)
  })

  it('opens a row from the keyboard', async () => {
    const h = handlers()
    render(<Stock title="Portfolio" rows={[owned]} showOwnedColumns {...h} />)

    bodyRows()[0].focus()
    await userEvent.keyboard('{Enter}')
    expect(h.editHandler).toHaveBeenCalledWith(owned)
  })

  it('has no edit or delete icons', () => {
    render(<Stock title="Portfolio" rows={[owned]} showOwnedColumns {...handlers()} />)
    expect(screen.queryByLabelText('edit')).not.toBeInTheDocument()
    expect(screen.queryByLabelText('delete')).not.toBeInTheDocument()
  })

  it('renders P/L for loss, break-even and missing price', () => {
    const rows: WalletStock[] = [
      { name: 'LOSS', best_price: 100, current_price: 90, fair_price: 200, status: true, buy_price: 100, lot: 1 }, // -10%
      { name: 'EVEN', best_price: 100, current_price: 100, fair_price: 200, status: true, buy_price: 100, lot: 1 }, // 0%
      { name: 'NONE', best_price: 100, fair_price: 200, status: true }, // no buy/current -> '-'
    ]
    render(<Stock title="Portfolio" rows={rows} showOwnedColumns {...handlers()} />)

    expect(screen.getByText('-10%')).toBeInTheDocument()
    expect(screen.getByText('Rp -1,000')).toBeInTheDocument()
    expect(screen.getByText('0%')).toBeInTheDocument()
    expect(screen.getByText('Rp 0')).toBeInTheDocument()
    expect(screen.getAllByText('-').length).toBeGreaterThan(0)
  })

  it('masks Rupiah values when requested but keeps the percentage visible', () => {
    render(<Stock title="Portfolio" rows={[owned]} showOwnedColumns maskMoney {...handlers()} />)

    expect(screen.getByText('Bought Rp ••••••')).toBeInTheDocument()
    expect(screen.getByText('+10%')).toBeInTheDocument()
    expect(screen.getByText('Rp ••••••')).toBeInTheDocument()
    expect(screen.queryByText(/20,000/)).not.toBeInTheDocument()
  })

  it('shows the consider to sell chip only when flagged', () => {
    const rows: WalletStock[] = [{ ...owned, name: 'FLAG', consider_sell: true }, { ...owned, name: 'PLAIN' }]
    render(<Stock title="Portfolio" rows={rows} showOwnedColumns {...handlers()} />)
    expect(screen.getAllByText('Consider to sell')).toHaveLength(1)
  })
})
