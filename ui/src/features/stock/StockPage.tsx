import { useState } from 'react'
import { Alert, Box, Button, CircularProgress, Container, Divider, Grid2 as Grid, IconButton, LinearProgress, Paper, Stack, Typography } from '@mui/material'
import RefreshIcon from '@mui/icons-material/Refresh'
import UploadFileIcon from '@mui/icons-material/UploadFile'
import VisibilityIcon from '@mui/icons-material/Visibility'
import VisibilityOffIcon from '@mui/icons-material/VisibilityOff'
import { api, type ProgressPoint, type Stock, type StockSummary } from '../../api'
import { useApi } from '../../useApi'
import { StatCard, Title } from '../../components/ui'
import { MASK, changeColor, signed, signedPercent } from '../../lib/format'
import { STOCK_POOL, gapVsIndex, investedPercent, sinceBuyTotals, totalBought } from '../../lib/stock'
import { ImportDialog } from './ImportDialog'
import { ProgressChart } from './ProgressChart'
import { StockDialog } from './StockDialog'
import { StockTable } from './StockTable'

const PERIODS = ['1d', '5d', '1mo', '3mo', '6mo', 'ytd', '1y']
const paper = { p: 2, display: 'flex', flexDirection: 'column' } as const
const hideOnMobile = { display: { xs: 'none', sm: 'inline' } }

export const StockPage = () => {
  // 'all' is since-buy with no index comparison; the others are fixed windows.
  const [period, setPeriod] = useState('all')
  const [refreshing, setRefreshing] = useState(false)
  const [failure, setFailure] = useState('')
  const [hidden, setHidden] = useState(false)
  const [dialog, setDialog] = useState<{ stock?: Stock; owned?: boolean } | 'import' | null>(null)

  const stocks = useApi<Stock[]>('/api/stocks')
  const summary = useApi<StockSummary>(period === 'all' ? null : `/api/stocks/summary?period=${period}`)
  const progression = useApi<ProgressPoint[]>(period === 'all' || period === '1d' ? null : `/api/stocks/progression?period=${period}`)

  const reloadAll = () => { stocks.reload(); summary.reload(); progression.reload() }
  const saved = () => { setDialog(null); reloadAll() }

  const refresh = async () => {
    setRefreshing(true)
    setFailure('')
    try {
      await api.post('/api/stocks/refresh')
      reloadAll()
    } catch {
      setFailure('Failed to refresh prices!')
    } finally {
      setRefreshing(false)
    }
  }

  const list = stocks.data ?? []
  const portfolio = list.filter((s) => s.status)
  const wishlist = list.filter((s) => !s.status)
  const bought = portfolio.reduce((sum, s) => sum + (totalBought(s) ?? 0), 0)
  const invested = investedPercent(bought, STOCK_POOL)
  const missingBuyDate = portfolio.filter((s) => !s.buy_date).length

  const overall = period === 'all'
  const mine = overall ? sinceBuyTotals(portfolio) : summary.data?.portfolio
  const index = overall ? undefined : summary.data?.jkse
  const gap = gapVsIndex(mine?.percentage, overall ? undefined : summary.data?.benchmark.percentage)
  const label = overall ? 'Since buy' : period.toUpperCase()
  const hint = overall ? 'Pick a period to compare' : undefined
  const money = (value: string) => (hidden ? `Rp ${MASK}` : value)

  return (
    <Container maxWidth="lg" sx={{ my: { xs: 2, sm: 4 }, px: { xs: 2, sm: 3 } }}>
      {(stocks.error || failure) && <Alert severity="error" sx={{ mb: 2 }}>{failure || 'Data failed to fetch/parse!'}</Alert>}
      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 1, mb: 2 }}>
        <Box sx={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 0.5, flexGrow: 1 }}>
          <Button size="small" variant={overall ? 'contained' : 'outlined'} onClick={() => setPeriod('all')}>Overall</Button>
          <Divider orientation="vertical" flexItem sx={{ mx: 0.5 }} />
          {PERIODS.map((p) => <Button key={p} size="small" variant={period === p ? 'contained' : 'text'} onClick={() => setPeriod(p)}>{p.toUpperCase()}</Button>)}
        </Box>
        <Stack direction="row" spacing={0.5} alignItems="center">
          <Typography variant="caption" color="text.secondary" sx={{ ...hideOnMobile, whiteSpace: 'nowrap' }}>Showing: {overall ? 'Overall (since buy)' : period.toUpperCase()}</Typography>
          <IconButton aria-label={hidden ? 'Show money values' : 'Hide money values'} onClick={() => setHidden((h) => !h)}>{hidden ? <VisibilityIcon /> : <VisibilityOffIcon />}</IconButton>
          <Button size="small" variant="outlined" aria-label="Import" startIcon={<UploadFileIcon />} onClick={() => setDialog('import')}><Box component="span" sx={hideOnMobile}>Import</Box></Button>
          <Button size="small" variant="contained" disabled={refreshing} onClick={refresh} startIcon={refreshing ? <CircularProgress size={18} color="inherit" /> : <RefreshIcon />}>
            <Box component="span" sx={hideOnMobile}>{refreshing ? 'Refreshing...' : 'Refresh prices'}</Box>
          </Button>
        </Stack>
      </Box>
      <Stack spacing={3}>
        <Paper sx={paper}>
          <Title>Portfolio</Title>
          <Grid container spacing={1.5} sx={{ mb: 2 }}>
            <Grid size={{ xs: 6, md: 3 }}>
              <StatCard label="Portfolio" period={label} color={changeColor(mine?.delta)}
                value={mine ? money(`Rp ${signed(mine.delta)}`) : '-'} detail={mine ? signedPercent(mine.percentage) : undefined} />
            </Grid>
            <Grid size={{ xs: 6, md: 3 }}>
              <StatCard label="Index" period={label} color={changeColor(index?.delta)}
                value={overall ? 'n/a' : index ? signed(index.delta) : '-'} detail={hint ?? (index ? signedPercent(index.percentage) : undefined)} />
            </Grid>
            <Grid size={{ xs: 6, md: 3 }}>
              <StatCard label="vs Index" period={label} color={changeColor(gap)}
                value={overall ? 'n/a' : gap !== undefined ? signedPercent(gap) : '-'}
                detail={hint ?? (gap === undefined ? undefined : gap > 0 ? 'ahead of index' : gap < 0 ? 'behind index' : 'in line with index')} />
            </Grid>
            <Grid size={{ xs: 6, md: 3 }}>
              <StatCard label="Cash" value={money(`Rp ${(STOCK_POOL - bought).toLocaleString()}`)} detail={invested !== undefined ? `${invested.toFixed(0)}% invested` : undefined}>
                {invested !== undefined && <LinearProgress variant="determinate" value={invested} aria-label="Invested share of the stock pool" sx={{ mt: 0.5, height: 6, borderRadius: 3 }} />}
              </StatCard>
            </Grid>
          </Grid>
          {missingBuyDate > 0 && (
            <Alert severity="info" sx={{ mb: 2 }}>
              {missingBuyDate} owned {missingBuyDate === 1 ? 'stock has' : 'stocks have'} no buy date, so the period numbers count {missingBuyDate === 1 ? 'it' : 'them'} for the whole period.
            </Alert>
          )}
          {/* Overall is since-buy and 1D has too few points, so neither shows a chart. */}
          {!overall && period !== '1d' && (
            <Box sx={{ mb: 2 }}>
              <Typography variant="subtitle2" color="text.secondary" sx={{ mb: 1 }}>Progression</Typography>
              <ProgressChart data={progression.data ?? []} />
            </Box>
          )}
          <Box sx={{ display: 'flex', justifyContent: 'flex-end', mb: 1 }}>
            <Button size="small" variant="outlined" onClick={() => setDialog({ owned: true })}>Add</Button>
          </Box>
          <StockTable rows={portfolio} owned onEdit={(stock) => setDialog({ stock })} performance={overall ? undefined : summary.data?.positions} maskMoney={hidden} />
        </Paper>
        <Paper sx={paper}>
          <Title>Wishlist</Title>
          <Box sx={{ display: 'flex', justifyContent: 'flex-end', mb: 1 }}>
            <Button size="small" variant="outlined" onClick={() => setDialog({ owned: false })}>Add</Button>
          </Box>
          <StockTable rows={wishlist} owned={false} onEdit={(stock) => setDialog({ stock })} />
        </Paper>
      </Stack>
      {dialog === 'import' ? <ImportDialog onClose={() => setDialog(null)} onApplied={reloadAll} />
        : dialog && <StockDialog stock={dialog.stock} owned={dialog.owned} onClose={() => setDialog(null)} onSaved={saved} />}
    </Container>
  )
}
