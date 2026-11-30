import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { StockImportModal } from './StockImportModal'
import { ImportPreview } from '../utils/model'
import { api } from '../utils/api'

jest.mock('../utils/api', () => ({
  api: { post: jest.fn() },
}))

const mockedApi = api as jest.Mocked<typeof api>

const preview: ImportPreview = {
  skipped: 3,
  rows: [
    { name: 'BBCA', action: 'update', owned: true, old_best: 100, new_best: 120, old_fair: 200, new_fair: 250 },
    { name: 'GONE', action: 'consider_sell', owned: true, old_best: 1, new_best: 1, old_fair: 2, new_fair: 2 },
    { name: 'DROP', action: 'remove', owned: false, old_best: 1, new_best: 1, old_fair: 2, new_fair: 2 },
    { name: 'BADP', action: 'insert', owned: false, old_best: 0, new_best: 300, old_fair: 0, new_fair: 200, warning: 'Best price is not below fair price' },
  ],
}

const pdf = new File(['%PDF-1.4'], 'edition.pdf', { type: 'application/pdf' })

const upload = async () => {
  await userEvent.upload(screen.getByLabelText('PDF file'), pdf)
  await screen.findByText('BBCA')
}

describe('StockImportModal', () => {
  beforeEach(() => jest.clearAllMocks())

  it('uploads the PDF and shows the proposed changes', async () => {
    mockedApi.post.mockResolvedValue({ data: { data: preview } })
    render(<StockImportModal open onClose={jest.fn()} onSuccess={jest.fn()} />)
    await upload()

    const [url, body] = mockedApi.post.mock.calls[0]
    expect(url).toBe('/api/stock/import/preview')
    expect((body as FormData).get('file')).toBe(pdf)
    expect(screen.getByText('100 → 120')).toBeInTheDocument()
    expect(screen.getByText('Consider to sell')).toBeInTheDocument()
    expect(screen.getByText('Best price is not below fair price')).toBeInTheDocument()
    expect(screen.getByText(/3 stock\(s\) in the PDF were skipped/)).toBeInTheDocument()
  })

  it('leaves rows with a warning unticked and counts the removals', async () => {
    mockedApi.post.mockResolvedValue({ data: { data: preview } })
    render(<StockImportModal open onClose={jest.fn()} onSuccess={jest.fn()} />)
    await upload()

    expect(screen.getByLabelText('Apply BADP')).not.toBeChecked()
    expect(screen.getByLabelText('Apply DROP')).toBeChecked()
    expect(screen.getByText(/1 stock\(s\) will be removed/)).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Apply (1 removals)' })).toBeInTheDocument()

    await userEvent.click(screen.getByLabelText('Apply DROP'))
    expect(screen.getByRole('button', { name: 'Apply' })).toBeInTheDocument()
  })

  it('selects and clears all rows with the header checkbox', async () => {
    mockedApi.post.mockResolvedValue({ data: { data: preview } })
    render(<StockImportModal open onClose={jest.fn()} onSuccess={jest.fn()} />)
    await upload()

    const all = screen.getByLabelText('Select all')
    expect(all).not.toBeChecked() // BADP is unticked by default
    await userEvent.click(all)
    expect(screen.getByLabelText('Apply BADP')).toBeChecked()
    expect(all).toBeChecked()

    await userEvent.click(all)
    for (const name of ['BBCA', 'GONE', 'DROP', 'BADP']) {
      expect(screen.getByLabelText(`Apply ${name}`)).not.toBeChecked()
    }
    expect(screen.getByRole('button', { name: 'Apply' })).toBeDisabled()
  })

  it('applies only the ticked rows', async () => {
    mockedApi.post.mockResolvedValueOnce({ data: { data: preview } })
    mockedApi.post.mockResolvedValueOnce({ data: { data: { inserted: 0, updated: 1, removed: 1, flagged: 1 } } })
    const onSuccess = jest.fn()
    render(<StockImportModal open onClose={jest.fn()} onSuccess={onSuccess} />)
    await upload()

    await userEvent.click(screen.getByRole('button', { name: 'Apply (1 removals)' }))

    await waitFor(() => expect(onSuccess).toHaveBeenCalled())
    expect(mockedApi.post).toHaveBeenLastCalledWith('/api/stock/import/apply', {
      rows: [
        { name: 'BBCA', action: 'update', best_price: 120, fair_price: 250 },
        { name: 'GONE', action: 'consider_sell', best_price: 1, fair_price: 2 },
        { name: 'DROP', action: 'remove', best_price: 1, fair_price: 2 },
      ],
    })
    expect(await screen.findByText(/1 updated, 0 inserted, 1 removed, 1 marked to sell/)).toBeInTheDocument()
  })

  it('shows the message when the PDF cannot be read', async () => {
    mockedApi.post.mockRejectedValue({ isAxiosError: true, response: { data: { error: 'Could not find the summary table in this PDF' } } })
    render(<StockImportModal open onClose={jest.fn()} onSuccess={jest.fn()} />)
    await userEvent.upload(screen.getByLabelText('PDF file'), pdf)

    expect(await screen.findByRole('alert')).toHaveTextContent('Could not find the summary table in this PDF')
    expect(screen.queryByRole('button', { name: /Apply/ })).not.toBeInTheDocument()
  })

  it('closes with the X button', async () => {
    const onClose = jest.fn()
    render(<StockImportModal open onClose={onClose} onSuccess={jest.fn()} />)
    await userEvent.click(screen.getByRole('button', { name: 'close' }))
    expect(onClose).toHaveBeenCalledTimes(1)
  })
})
