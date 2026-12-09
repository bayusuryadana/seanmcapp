import { useState } from 'react'
import { Alert, Box, Container, Grid2 as Grid, Paper, Typography } from '@mui/material'
import { api, ApiError, type Dashboard, type Wallet } from '../../api'
import { useApi, useSend } from '../../useApi'
import { StatCard, Title } from '../../components/ui'
import { FormDialog } from '../../components/FormDialog'
import { toMonth, monthTitle } from '../../lib/format'
import { AllocationBar } from './AllocationBar'
import { BalanceChart } from './BalanceChart'
import { MonthDetail } from './MonthDetail'
import { WalletDialog } from './WalletDialog'

const paper = { p: 2, display: 'flex', flexDirection: 'column' } as const

export const WalletPage = () => {
  const [month, setMonth] = useState(() => toMonth(new Date()))
  const { data, error, stale } = useApi<Dashboard>(`/api/wallets?month=${month}`, { keepPrevious: true })
  const template = useSend((body: { month: number }) => api.post<{ inserted: number; skipped: number }>('/api/wallet-templates/apply', body), '/api/wallets')
  const [dialog, setDialog] = useState<{ wallet?: Wallet } | 'template' | null>(null)
  const [notice, setNotice] = useState('')

  const applyTemplate = async () => {
    try {
      const { inserted, skipped } = await template.mutateAsync({ month })
      setNotice(inserted === 0 ? 'Nothing to add, all entries already exist' : `Added ${inserted} ${inserted === 1 ? 'entry' : 'entries'}, skipped ${skipped} ${skipped === 1 ? 'duplicate' : 'duplicates'}`)
    } catch (e) {
      throw new Error(e instanceof ApiError && e.status === 404 ? 'No templates configured' : 'Failed to apply template!')
    }
    setDialog(null)
  }

  const total = data?.allocations.reduce((sum, a) => ({ expense: sum.expense + a.expense, alloc: sum.alloc + a.alloc }), { expense: 0, alloc: 0 })

  return (
    <Container maxWidth="lg" sx={{ my: { xs: 2, sm: 4 }, px: { xs: 2, sm: 3 } }}>
      {error && <Alert severity="error" sx={{ mb: 2 }}>Data failed to fetch/parse!</Alert>}
      {notice && <Alert severity="success" sx={{ mb: 2 }} onClose={() => setNotice('')}>{notice}</Alert>}
      <Grid container spacing={3} sx={{ opacity: stale ? 0.6 : 1, transition: 'opacity 0.2s' }}>
        {/* Summary column: left on desktop, below the detail on mobile */}
        <Grid size={{ xs: 12, md: 4 }} sx={{ order: { xs: 2, md: 1 } }}>
          <Grid container spacing={2}>
            <Grid size={6}><StatCard label="DBS savings" value={data ? `S$ ${data.savings.dbs.toLocaleString()}` : 'Loading...'} /></Grid>
            <Grid size={6}><StatCard label="BCA savings" value={data ? `Rp ${data.savings.bca.toLocaleString()}` : 'Loading...'} /></Grid>
            <Grid size={12}>
              <Paper sx={{ ...paper, height: 240 }}>
                {data ? <BalanceChart data={data.chart.balance} /> : <Typography variant="body2">Loading...</Typography>}
              </Paper>
            </Grid>
            <Grid size={12}>
              <Paper sx={paper}>
                <Box sx={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', mb: 2 }}>
                  <Title>Allocations</Title>
                  <Typography variant="caption" color="text.secondary">YTD {Math.floor(month / 100)}</Typography>
                </Box>
                {total && <Box sx={{ mb: 2.5, pb: 2, borderBottom: 1, borderColor: 'divider' }}><AllocationBar large name="Total spent" {...total} /></Box>}
                <Grid container columnSpacing={4} rowSpacing={2.5}>
                  {data?.allocations.map((a) => <Grid key={a.name} size={{ xs: 12, sm: 6, md: 12 }}><AllocationBar {...a} /></Grid>)}
                </Grid>
              </Paper>
            </Grid>
          </Grid>
        </Grid>
        <Grid size={{ xs: 12, md: 8 }} sx={{ order: { xs: 1, md: 2 } }}>
          <Paper sx={paper}>
            <MonthDetail
              month={month} rows={data?.detail ?? []} planned={data?.planned ?? { sgd: 0, idr: 0 }}
              onMonth={setMonth} onEdit={(wallet) => setDialog({ wallet })} onCreate={() => setDialog({})} onTemplate={() => setDialog('template')}
            />
          </Paper>
        </Grid>
      </Grid>
      {dialog === 'template' ? (
        <FormDialog title="Add Template" submitLabel="Add" fields={[]} initial={{}} onClose={() => setDialog(null)} onSubmit={applyTemplate}>
          <Alert severity="info">Add template entries to <b>{monthTitle(month)}</b>? Entries that already exist will be skipped.</Alert>
        </FormDialog>
      ) : dialog && <WalletDialog month={month} wallet={dialog.wallet} onClose={() => setDialog(null)} onSaved={() => setDialog(null)} />}
    </Container>
  )
}
