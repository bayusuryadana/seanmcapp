import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { Detail } from './Detail'
import { WalletDetail, WalletPlanned } from '../utils/model'

const rows: WalletDetail[] = [
  { id: 1, date: 202406, name: 'Coffee', category: 'Daily', currency: 'SGD', amount: -5, done: false, account: 'DBS' },
]
const planned: WalletPlanned = { sgd: 100, idr: 200 }

const handlers = () => ({
  editHandler: jest.fn(),
  createHandler: jest.fn(),
  updateDashboard: jest.fn(),
  applyTemplateHandler: jest.fn(),
})

describe('Detail', () => {
  it('calls applyTemplateHandler from the template button', async () => {
    const h = handlers()
    render(<Detail date="202406" rows={rows} planned={planned} {...h} />)
    await userEvent.click(screen.getByRole('button', { name: 'add template' }))
    expect(h.applyTemplateHandler).toHaveBeenCalledTimes(1)
  })

  it('splits rows by currency, SGD first, with a balance under each table', () => {
    const mixed: WalletDetail[] = [
      { id: 2, date: 202406, name: 'Nasi', category: 'Daily', currency: 'IDR', amount: -20000, done: false, account: 'BCA' },
      rows[0],
    ]
    render(<Detail date="202406" rows={mixed} planned={planned} {...handlers()} />)

    const tables = screen.getAllByRole('table')
    expect(tables).toHaveLength(2)
    expect(within(tables[0]).getByText('Coffee')).toBeInTheDocument()
    expect(within(tables[0]).queryByText('Nasi')).not.toBeInTheDocument()
    expect(within(tables[1]).getByText('Nasi')).toBeInTheDocument()
    expect(screen.getByText('S$ 100')).toBeInTheDocument()
    expect(screen.getByText('Rp. 200')).toBeInTheDocument()
    expect(screen.getAllByLabelText('add wallet detail')).toHaveLength(1)
  })

  it('shows a placeholder for an empty currency section', () => {
    render(<Detail date="202406" rows={rows} planned={planned} {...handlers()} />)
    expect(screen.getByText('No IDR entries')).toBeInTheDocument()
    expect(screen.queryByText('No SGD entries')).not.toBeInTheDocument()
  })

  it('shows the month title and the rows', () => {
    render(<Detail date="202406" rows={rows} planned={planned} {...handlers()} />)
    expect(screen.getByRole('button', { name: 'June 2024' })).toBeInTheDocument()
    expect(screen.getByText('Coffee')).toBeInTheDocument()
  })

  it('navigates to previous / next month', async () => {
    const h = handlers()
    render(<Detail date="202406" rows={rows} planned={planned} {...h} />)

    await userEvent.click(screen.getByTestId('ArrowLeftIcon'))
    expect(h.updateDashboard).toHaveBeenCalledWith('202405')

    await userEvent.click(screen.getByTestId('ArrowRightIcon'))
    expect(h.updateDashboard).toHaveBeenCalledWith('202407')
  })

  it('creates from the Add button and edits by clicking a row', async () => {
    const h = handlers()
    render(<Detail date="202406" rows={rows} planned={planned} {...h} />)

    await userEvent.click(screen.getByLabelText('add wallet detail'))
    expect(h.createHandler).toHaveBeenCalled()

    await userEvent.click(screen.getAllByRole('row')[1])
    expect(h.editHandler).toHaveBeenCalledWith(rows[0])
  })

  it('opens a row from the keyboard', async () => {
    const h = handlers()
    render(<Detail date="202406" rows={rows} planned={planned} {...h} />)

    screen.getAllByRole('row')[1].focus()
    await userEvent.keyboard('{Enter}')
    expect(h.editHandler).toHaveBeenCalledWith(rows[0])
  })

  it('validates the month input in the popover', async () => {
    const h = handlers()
    render(<Detail date="202406" rows={rows} planned={planned} {...h} />)

    await userEvent.click(screen.getByRole('button', { name: 'June 2024' }))
    const popover = await screen.findByRole('presentation')
    const input = within(popover).getByRole('spinbutton') // type=number field

    // Invalid (not 6 digits) -> error, no navigation.
    await userEvent.type(input, '2024')
    await userEvent.click(within(popover).getByRole('button', { name: 'GO!' }))
    expect(within(popover).getByRole('alert')).toHaveTextContent('Salah format goblok!')
    expect(h.updateDashboard).not.toHaveBeenCalled()

    // Valid -> navigates.
    await userEvent.clear(input)
    await userEvent.type(input, '202408')
    await userEvent.click(within(popover).getByRole('button', { name: 'GO!' }))
    expect(h.updateDashboard).toHaveBeenCalledWith('202408')
  })

  it('marks done rows with a check and shows the category as a chip', () => {
    const done: WalletDetail[] = [{ ...rows[0], id: 3, name: 'Rent', category: 'Home', done: true }, rows[0]]
    render(<Detail date="202406" rows={done} planned={planned} {...handlers()} />)
    expect(screen.getAllByLabelText('done')).toHaveLength(1)
    expect(screen.getByText('Home')).toBeInTheDocument()
    expect(screen.getByText('Rent')).toHaveStyle('text-decoration: line-through')
    expect(screen.getByText('Coffee')).not.toHaveStyle('text-decoration: line-through')
  })
})
