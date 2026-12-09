import { api, type Stock } from '../../api'
import { useSend } from '../../useApi'
import { FormDialog, type Field, type Values } from '../../components/FormDialog'

const today = () => new Date().toLocaleDateString('en-CA') // YYYY-MM-DD in local time
const owned = (v: Values) => Boolean(v.status)

const FIELDS: Field[] = [
  { name: 'name', label: 'Name', helper: '4 capital letters (e.g. BBCA)', inputProps: { pattern: '[A-Z]{4}', maxLength: 4, style: { textTransform: 'uppercase' } } },
  { name: 'best_price', label: 'Best Price', type: 'number', half: true },
  { name: 'fair_price', label: 'Fair Price', type: 'number', half: true },
  { name: 'status', label: 'Owned?', type: 'switch' },
  { name: 'buy_price', label: 'Buy Price', type: 'number', half: true, show: owned, helper: 'Required when Owned is true' },
  { name: 'lot', label: 'Lot', type: 'number', half: true, show: owned, helper: '1 lot = 100 shares' },
  { name: 'buy_date', label: 'Buy Date', type: 'date', show: owned, helper: 'First purchase date', inputProps: { max: today() } },
]

const validate = (v: Values) => {
  if (!/^[A-Z]{4}$/.test(String(v.name ?? ''))) return 'Name must be exactly 4 capital letters!'
  if (owned(v) && (Number(v.buy_price) <= 0 || Number(v.lot) <= 0 || !v.buy_date)) return 'Buy Price, Lot and Buy Date are required when Owned is true!'
  if (owned(v) && String(v.buy_date) > today()) return 'Buy Date cannot be in the future!'
  if (!(Number(v.best_price) > 0 && Number(v.fair_price) > 0)) return 'Best Price and Fair Price are required and must be > 0!'
}

// The fields that only an owned stock has are cleared when it is not owned.
const payload = (v: Values) => ({
  name: v.name, best_price: v.best_price, fair_price: v.fair_price, status: owned(v),
  buy_price: owned(v) ? v.buy_price ?? null : null,
  lot: owned(v) ? v.lot ?? null : null,
  buy_date: owned(v) ? v.buy_date || null : null,
})

interface Props {
  // Undefined to create. A new stock starts as owned or on the wishlist, as given by `owned`.
  stock?: Stock
  owned?: boolean
  onClose: () => void
  onSaved: () => void
}

export const StockDialog = ({ stock, owned: startOwned = false, onClose, onSaved }: Props) => {
  const edit = Boolean(stock)
  const fields = FIELDS.map((f) => (f.name === 'name' ? { ...f, disabled: edit } : f))
  const save = useSend((body: ReturnType<typeof payload>) => (edit ? api.put(`/api/stocks/${stock!.name}`, body) : api.post('/api/stocks', body)), '/api/stocks')
  const remove = useSend(() => api.delete(`/api/stocks/${stock!.name}`), '/api/stocks')
  const total = (v: Values) => owned(v) && v.buy_price != null && v.lot != null ? ` = ${(Number(v.buy_price) * Number(v.lot) * 100).toLocaleString()}` : ''
  return (
    <FormDialog
      title={`${edit ? 'Edit' : 'Create'} Stock`}
      fields={fields}
      initial={stock ? { ...stock } : { name: '', status: startOwned }}
      validate={validate}
      derive={(v) => (owned(v) ? v : { ...v, buy_price: undefined, lot: undefined, buy_date: undefined })}
      footer={(v) => owned(v) && <small>Total bought = Buy Price x Lot x 100{total(v)}</small>}
      onClose={onClose}
      onSubmit={async (v) => {
        try {
          await save.mutateAsync(payload(v))
        } catch (e) {
          throw new Error(`Failed to ${edit ? 'update' : 'create'}!`, { cause: e })
        }
        onSaved()
      }}
      onDelete={stock && (async () => { await remove.mutateAsync(); onSaved() })}
    />
  )
}
