import { api, type Wallet } from '../../api'
import { useSend } from '../../useApi'
import { FormDialog, type Field, type Values } from '../../components/FormDialog'

const CATEGORIES = ['Bonus', 'Daily', 'Fashion', 'Funding', 'IT Stuff', 'Misc', 'ROI', 'Rent', 'Salary', 'Temp', 'Transfer', 'Travel', 'Wellness', 'Zakat']
const ACCOUNTS: Record<string, string> = { SGD: 'DBS', IDR: 'BCA' }

const STATUSES = [{ value: 'planned', label: 'Planned' }, { value: 'on_cc', label: 'On credit card (not deducted yet)' }, { value: 'done', label: 'Done' }]

const FIELDS: Field[] = [
  { name: 'name', label: 'Name' },
  { name: 'amount', label: 'Amount', type: 'number' },
  { name: 'category', label: 'Category', type: 'select', options: CATEGORIES },
  { name: 'currency', label: 'Currency', type: 'select', options: Object.keys(ACCOUNTS), half: true },
  { name: 'account', label: 'Account', disabled: true, half: true },
  { name: 'status', label: 'Status', type: 'select', options: STATUSES },
]

interface Props {
  month: number
  // Undefined to create a new entry.
  wallet?: Wallet
  onClose: () => void
  onSaved: () => void
}

export const WalletDialog = ({ month, wallet, onClose, onSaved }: Props) => {
  const saveEntry = useSend((body: Values) => (wallet ? api.put(`/api/wallets/${wallet.id}`, body) : api.post('/api/wallets', body)), '/api/wallets')
  const removeEntry = useSend(() => api.delete(`/api/wallets/${wallet!.id}`), '/api/wallets')
  const save = async (values: Values) => {
    await saveEntry.mutateAsync({ ...values, date: month })
    onSaved()
  }
  const remove = async () => {
    await removeEntry.mutateAsync()
    onSaved()
  }
  return (
    <FormDialog
      title={wallet ? 'Edit' : 'Create'}
      fields={FIELDS}
      initial={wallet ? { ...wallet } : { status: 'planned' }}
      derive={(v) => ({ ...v, account: ACCOUNTS[String(v.currency)] ?? '' })}
      onClose={onClose}
      onSubmit={save}
      onDelete={wallet && remove}
    />
  )
}
