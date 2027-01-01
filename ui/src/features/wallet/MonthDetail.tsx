import { useState, type FormEvent } from 'react'
import { Alert, Box, Button, Chip, IconButton, Popover, TextField, Tooltip, Typography } from '@mui/material'
import AddIcon from '@mui/icons-material/Add'
import ArrowLeftIcon from '@mui/icons-material/ArrowLeft'
import ArrowRightIcon from '@mui/icons-material/ArrowRight'
import CheckCircleIcon from '@mui/icons-material/CheckCircle'
import CreditCardIcon from '@mui/icons-material/CreditCard'
import PlaylistAddIcon from '@mui/icons-material/PlaylistAdd'
import type { Dashboard, Wallet } from '../../api'
import { DataTable, type Column } from '../../components/DataTable'
import { Title } from '../../components/ui'
import { isMonth, monthTitle, shiftMonth } from '../../lib/format'

// Compact action buttons, smaller than the month pill.
const small = { minWidth: 0, height: 26, px: 1, fontSize: '0.7rem', '& .MuiButton-startIcon': { mr: { xs: 0, sm: 0.5 }, ml: 0 }, '& .MuiButton-startIcon > svg': { fontSize: '1rem' } } as const
const hideOnMobile = { display: { xs: 'none', sm: 'inline' } }

const COLUMNS: Column<Wallet>[] = [
  {
    key: 'name', header: 'Name',
    render: (w) => (
      <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.75, color: w.status === 'done' ? 'text.secondary' : 'text.primary', textDecoration: w.status === 'done' ? 'line-through' : 'none' }}>
        {w.status === 'done' && <CheckCircleIcon aria-label="done" color="success" sx={{ fontSize: '1rem' }} />}
        {w.status === 'on_cc' && <CreditCardIcon aria-label="on credit card" color="warning" sx={{ fontSize: '1rem' }} />}
        {w.name}
      </Box>
    ),
  },
  { key: 'category', header: 'Category', render: (w) => <Chip size="small" variant="outlined" label={w.category} sx={{ height: 22, fontSize: '0.7rem', color: w.status === 'done' ? 'text.secondary' : 'text.primary' }} /> },
  { key: 'amount', header: 'Amount', align: 'right', render: (w) => w.amount.toLocaleString(), sx: (w) => ({ color: w.status === 'done' ? 'text.secondary' : 'text.primary' }) },
]

interface Props {
  month: number
  rows: Wallet[]
  planned: Dashboard['planned']
  onMonth: (month: number) => void
  onEdit: (wallet: Wallet) => void
  onCreate: () => void
  onTemplate: () => void
}

export const MonthDetail = ({ month, rows, planned, onMonth, onEdit, onCreate, onTemplate }: Props) => {
  const [anchor, setAnchor] = useState<HTMLElement | null>(null)
  const [error, setError] = useState(false)

  const go = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const input = String(new FormData(event.currentTarget).get('month'))
    setError(!isMonth(input))
    if (isMonth(input)) {
      onMonth(Number(input))
      setAnchor(null)
    }
  }

  return (
    <>
      {/* Title | month pill | actions. The outer columns are equal, so the pill is centred. */}
      <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr auto', sm: '1fr auto 1fr' }, alignItems: 'center', gap: 1 }}>
        <Box><Title>Detail</Title></Box>
        <Box sx={{ display: 'flex', alignItems: 'center', border: 1, borderColor: 'divider', borderRadius: 999, order: { xs: 3, sm: 0 }, gridColumn: { xs: '1 / -1', sm: 'auto' }, justifySelf: 'center' }}>
          <IconButton color="primary" size="small" aria-label="previous month" onClick={() => onMonth(shiftMonth(month, -1))}><ArrowLeftIcon /></IconButton>
          <Button color="inherit" sx={{ fontWeight: 700, borderRadius: 999, px: 2 }} onClick={(e) => setAnchor(e.currentTarget)}>{monthTitle(month)}</Button>
          <IconButton color="primary" size="small" aria-label="next month" onClick={() => onMonth(shiftMonth(month, 1))}><ArrowRightIcon /></IconButton>
          <Popover open={Boolean(anchor)} anchorEl={anchor} onClose={() => setAnchor(null)} anchorOrigin={{ vertical: 'bottom', horizontal: 'left' }}>
            <Box component="form" onSubmit={go} noValidate sx={{ p: 2 }}>
              {error && <Alert severity="error">Use the YYYYMM format</Alert>}
              <TextField margin="normal" required fullWidth name="month" label="Which month you want?" type="number" />
              <Button type="submit" fullWidth variant="contained" sx={{ mt: 2 }}>GO!</Button>
            </Box>
          </Popover>
        </Box>
        <Box sx={{ display: 'flex', gap: 1, justifySelf: 'end' }}>
          <Button variant="contained" size="small" aria-label="add wallet detail" startIcon={<AddIcon />} onClick={onCreate} sx={small}><Box component="span" sx={hideOnMobile}>Add</Box></Button>
          <Tooltip title="Add template entries to this month">
            <Button variant="outlined" size="small" aria-label="add template" startIcon={<PlaylistAddIcon />} onClick={onTemplate} sx={small}><Box component="span" sx={hideOnMobile}>Template</Box></Button>
          </Tooltip>
        </Box>
      </Box>
      {([['SGD', 'S$'], ['IDR', 'Rp.']] as const).map(([currency, symbol]) => (
        <Box key={currency}>
          <Typography variant="subtitle2" sx={{ mt: 2, px: 1, fontWeight: 'bold' }}>{currency}</Typography>
          <DataTable rows={rows.filter((w) => w.currency === currency)} columns={COLUMNS} rowKey={(w) => w.id} onRowClick={onEdit} empty={`No ${currency} entries`} />
          <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mt: 1, px: 2, py: 1, borderRadius: 2, bgcolor: 'rgba(130,177,255,0.10)', border: 1, borderColor: 'rgba(130,177,255,0.25)' }}>
            <Typography variant="caption" color="text.secondary">Cash balance end of month</Typography>
            <Typography sx={{ fontWeight: 700 }}>{symbol} {(currency === 'SGD' ? planned.sgd : planned.idr).toLocaleString()}</Typography>
          </Box>
        </Box>
      ))}
    </>
  )
}
