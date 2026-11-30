import { Alert, Container, Box, Button, CircularProgress, Divider, Grid, IconButton, LinearProgress, Paper, Stack, Typography } from "@mui/material"
import RefreshIcon from "@mui/icons-material/Refresh"
import UploadFileIcon from "@mui/icons-material/UploadFile"
import VisibilityIcon from "@mui/icons-material/Visibility"
import VisibilityOffIcon from "@mui/icons-material/VisibilityOff"
import { StockProgressPoint, StockSummary, WalletStock } from "../utils/model.ts"
import { api } from "../utils/api.ts"
import { useEffect, useState } from "react"
import { STOCK_POOL_MONEY, dashboardPaperStyle } from "../utils/constant.ts"
import { Stock } from "../components/Stock.tsx"
import { Title } from "../components/Title.tsx"
import { WalletStockModal } from "../components/WalletStockModal.tsx"
import { AppAlert } from "../components/AppAlert.tsx"
import { useAlert } from "../hooks/useAlert.ts"
import { useModal } from "../hooks/useModal.ts"
import { StockImportModal } from "../components/StockImportModal.tsx"
import { StatCard } from "../components/StatCard.tsx"
import { PortfolioChart } from "../components/PortfolioChart.tsx"
import { gapVsIndex, investedPercent, sinceBuyTotals } from "../utils/stock.ts"

const PERIODS = ['1d', '5d', '1mo', '3mo', '6mo', 'ytd', '1y']

export const StockDashboard = () => {

  const { alert, showError, clearAlert } = useAlert()
  const { modal, openCreate, openEdit, openDelete, close } = useModal<WalletStock>()
  const [stocks, setStocks] = useState<WalletStock[]>([])
  const [summary, setSummary] = useState<StockSummary | null>(null)
  // 'all' (Overall) is since-buy and has no Index comparison; the other values are fixed windows.
  const [period, setPeriod] = useState('all')
  const [progression, setProgression] = useState<StockProgressPoint[]>([])
  const [refreshing, setRefreshing] = useState(false)
  const [moneyVisible, setMoneyVisible] = useState(true)
  const [importOpen, setImportOpen] = useState(false)

  const loadPeriod = (selectedPeriod: string) => {
    if (selectedPeriod === 'all') {
      setSummary(null)
      setProgression([])
      return
    }
    api.post(`/api/stock/summary?period=${selectedPeriod}`, {})
    .then((response) => setSummary(response.data.data ?? null))
    .catch(() => setSummary(null))
    if (selectedPeriod === '1d') {
      setProgression([])
      return
    }
    api.post(`/api/stock/progression?period=${selectedPeriod}`, {})
    .then((response) => setProgression(response.data.data ?? []))
    .catch(() => setProgression([]))
  }

  const getStocks = () => {
    api.post('/api/stock/getAll', {})
    .then((response) => {
      clearAlert()
      setStocks(response.data.data ?? [])
    })
    .catch(() => showError('Data failed to fetch/parse!'))

    loadPeriod(period)
  }

  const changePeriod = (selectedPeriod: string) => {
    setPeriod(selectedPeriod)
    loadPeriod(selectedPeriod)
  }

  useEffect(() => {
    getStocks()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const refreshPrices = () => {
    setRefreshing(true)
    api.post('/api/stock/refresh', {})
    .then((response) => {
      clearAlert()
      setStocks(response.data.data ?? [])
      loadPeriod(period)
    })
    .catch(() => showError('Failed to refresh prices!'))
    .finally(() => setRefreshing(false))

  }

  const onSuccess = () => {
    close()
    getStocks()
  }

  const portfolio = stocks.filter((s) => s.status)
  const wishlist = stocks.filter((s) => !s.status)
  const totalBought = portfolio.reduce((sum, stock) => {
    if (stock.buy_price === undefined || stock.lot === undefined) {
      return sum
    }
    return sum + (stock.buy_price * stock.lot * 100)
  }, 0)
  const remainingMoney = STOCK_POOL_MONEY - totalBought
  const isOverall = period === 'all'
  const missingBuyDate = portfolio.filter((stock) => !stock.buy_date).length
  const invested = investedPercent(totalBought, STOCK_POOL_MONEY)

  // Overall: since-buy P/L from the stock list, no Index comparison (n/a).
  // Other periods: the backend clips each stock's window to its buy date.
  const overall = sinceBuyTotals(portfolio)
  const portfolioPerformance = isOverall ? overall : summary?.portfolio
  const jkse = isOverall ? undefined : summary?.jkse
  const benchmark = isOverall ? undefined : summary?.benchmark
  const gap = gapVsIndex(portfolioPerformance?.percentage, benchmark?.percentage)
  const periodLabel = isOverall ? 'Since buy' : period.toUpperCase()
  const jkseDelta = jkse?.delta
  const jkseDeltaPercentage = jkse?.percentage
  const portfolioDelta = portfolioPerformance?.delta
  const portfolioDeltaPercentage = portfolioPerformance?.percentage
  const notApplicable = 'n/a'

  const signedNumber = (value: number) => `${value > 0 ? '+' : ''}${value.toLocaleString()}`
  const signedPercentage = (value: number) => `${value > 0 ? '+' : ''}${value.toFixed(2)}%`
  const changeColor = (value: number | undefined) => {
    if (value === undefined || value === 0) return 'text.secondary'
    return value > 0 ? 'success.main' : 'error.main'
  }

  return (
    <>
      <Container maxWidth="lg" sx={{ mt: { xs: 2, sm: 4 }, mb: { xs: 2, sm: 4 }, px: { xs: 2, sm: 3 } }}>
        <AppAlert alert={alert} sx={{ mb: 2 }} />
        <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 1, mb: 2 }}>
          <Box sx={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 0.5, flexGrow: 1 }}>
            <Button size="small" variant={isOverall ? 'contained' : 'outlined'} onClick={() => changePeriod('all')}>Overall</Button>
            <Divider orientation="vertical" flexItem sx={{ mx: 0.5 }} />
            {PERIODS.map((item) => <Button key={item} size="small" variant={period === item ? 'contained' : 'text'} onClick={() => changePeriod(item)}>{item.toUpperCase()}</Button>)}
          </Box>
          <Stack direction="row" spacing={0.5} alignItems="center">
            <Typography variant="caption" color="text.secondary" sx={{ display: { xs: 'none', sm: 'inline' }, whiteSpace: 'nowrap' }}>
              Showing: {isOverall ? 'Overall (since buy)' : period.toUpperCase()}
            </Typography>
            <IconButton aria-label={moneyVisible ? 'Hide money values' : 'Show money values'} onClick={() => setMoneyVisible((visible) => !visible)}>
              {moneyVisible ? <VisibilityOffIcon /> : <VisibilityIcon />}
            </IconButton>
            <Button size="small" variant="outlined" aria-label="Import" startIcon={<UploadFileIcon />} onClick={() => setImportOpen(true)}>
              <Box component="span" sx={{ display: { xs: 'none', sm: 'inline' } }}>Import</Box>
            </Button>
            <Button
              size="small"
              variant="contained"
              startIcon={refreshing ? <CircularProgress size={18} color="inherit" /> : <RefreshIcon />}
              onClick={refreshPrices}
              disabled={refreshing}
            >
              <Box component="span" sx={{ display: { xs: 'none', sm: 'inline' } }}>{refreshing ? 'Refreshing...' : 'Refresh prices'}</Box>
            </Button>
          </Stack>
        </Box>
        <Stack spacing={3}>
          <Paper sx={dashboardPaperStyle}>
            <Title>Portfolio</Title>
            <Grid container spacing={1.5} sx={{ mb: 2 }}>
              <Grid item xs={6} md={3}>
                <StatCard
                  label="Portfolio"
                  period={periodLabel}
                  value={portfolioDelta !== undefined ? (moneyVisible ? `Rp ${signedNumber(portfolioDelta)}` : 'Rp ••••••') : '-'}
                  detail={portfolioDeltaPercentage !== undefined ? signedPercentage(portfolioDeltaPercentage) : undefined}
                  color={changeColor(portfolioDelta)}
                />
              </Grid>
              <Grid item xs={6} md={3}>
                <StatCard
                  label="Index"
                  period={periodLabel}
                  value={isOverall ? notApplicable : jkseDelta !== undefined ? signedNumber(jkseDelta) : '-'}
                  detail={isOverall ? 'Pick a period to compare' : jkseDeltaPercentage !== undefined ? signedPercentage(jkseDeltaPercentage) : undefined}
                  color={changeColor(jkseDelta)}
                />
              </Grid>
              <Grid item xs={6} md={3}>
                <StatCard
                  label="vs Index"
                  period={periodLabel}
                  value={isOverall ? notApplicable : gap !== undefined ? signedPercentage(gap) : '-'}
                  detail={isOverall ? 'Pick a period to compare' : gap === undefined ? undefined : gap > 0 ? 'ahead of index' : gap < 0 ? 'behind index' : 'in line with index'}
                  color={changeColor(gap)}
                />
              </Grid>
              <Grid item xs={6} md={3}>
                <StatCard
                  label="Cash"
                  value={moneyVisible ? `Rp ${remainingMoney.toLocaleString()}` : 'Rp ••••••'}
                  detail={invested !== undefined ? `${invested.toFixed(0)}% invested` : undefined}
                >
                  {invested !== undefined && (
                    <LinearProgress variant="determinate" value={invested} aria-label="Invested share of the stock pool" sx={{ mt: 0.5, height: 6, borderRadius: 3 }} />
                  )}
                </StatCard>
              </Grid>
            </Grid>
            {missingBuyDate > 0 && (
              <Alert severity="info" sx={{ mb: 2 }}>
                {missingBuyDate} owned {missingBuyDate === 1 ? 'stock has' : 'stocks have'} no buy date, so the period numbers count {missingBuyDate === 1 ? 'it' : 'them'} for the whole period.
              </Alert>
            )}
            {/* Overall is since-buy and 1D has too few points, so neither shows a chart. */}
            {!isOverall && period !== '1d' && (
              <Box sx={{ mb: 2 }}>
                <Typography variant="subtitle2" color="text.secondary" sx={{ mb: 1 }}>Progression</Typography>
                <PortfolioChart data={progression} />
              </Box>
            )}
            <Stock
              title="Portfolio"
              showTitle={false}
              rows={portfolio}
              showOwnedColumns={true}
              performance={isOverall ? undefined : summary?.positions}
              maskMoney={!moneyVisible}
              createHandler={() => openCreate({ name: '', status: true } as WalletStock)}
              editHandler={openEdit}
              deleteHandler={openDelete}
            />
          </Paper>
          <Paper sx={dashboardPaperStyle}>
            <Title>Wishlist</Title>
            <Stock
              title="Wishlist"
              showTitle={false}
              rows={wishlist}
              showOwnedColumns={false}
              createHandler={() => openCreate({ name: '', status: false } as WalletStock)}
              editHandler={openEdit}
              deleteHandler={openDelete}
            />
          </Paper>
        </Stack>
      </Container>

      <StockImportModal
        open={importOpen}
        onClose={() => setImportOpen(false)}
        onSuccess={() => { getStocks(); loadPeriod(period) }}
      />
      <WalletStockModal
        mode={modal?.mode ?? null}
        stock={modal?.item ?? null}
        onClose={close}
        onSuccess={onSuccess}
      />
    </>
  )
}
