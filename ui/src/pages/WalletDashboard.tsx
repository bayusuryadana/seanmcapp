import { Box, Container, Grid, Paper, Typography } from "@mui/material"
import { StatCard } from "../components/StatCard.tsx"
import { AllocationBar } from "../components/AllocationBar.tsx"
import { Chart } from "../components/Chart.tsx"
import { Detail } from "../components/Detail.tsx"
import { Title } from "../components/Title.tsx"
import { AppAlert } from "../components/AppAlert.tsx"
import { WalletPlanned, WalletDetail, WalletDashboardData, ApplyTemplateResult } from "../utils/model.ts"
import { WalletModal } from "../components/Modal.tsx"
import { api } from "../utils/api.ts"
import { useEffect, useState } from "react"
import { dashboardPaperStyle } from "../utils/constant.ts"
import { currentYearMonth } from "../utils/date.ts"
import { useAlert } from "../hooks/useAlert.ts"
import { useModal } from "../hooks/useModal.ts"
import { WalletTemplateConfirm } from "../components/WalletTemplateConfirm.tsx"
import axios from "axios"

export const WalletDashboard = () => {

  const { alert, showError, clearAlert } = useAlert()
  const { alert: notice, showError: showNotice, clearAlert: clearNotice } = useAlert()
  const { modal, openCreate, openEdit, openDelete, close } = useModal<WalletDetail>()
  const [data, setData] = useState<WalletDashboardData|null>(null);
  const [date, setDate] = useState('')
  const [templateOpen, setTemplateOpen] = useState(false)
  const [templateLoading, setTemplateLoading] = useState(false)

  const onSuccess = () => {
    close()
    if (date !== '') {
      getWalletDashboard(date)
    }
  }

  const applyTemplate = () => {
    setTemplateLoading(true)
    api.post<{ data: ApplyTemplateResult }>('/api/wallet/template/apply', { date: parseInt(date) })
      .then((response) => {
        const { inserted, skipped } = response.data.data
        clearAlert()
        showNotice(inserted === 0
          ? 'Nothing to add, all entries already exist'
          : `Added ${inserted} ${inserted === 1 ? 'entry' : 'entries'}, skipped ${skipped} ${skipped === 1 ? 'duplicate' : 'duplicates'}`)
        getWalletDashboard(date)
      })
      .catch((error) => {
        clearNotice()
        showError(axios.isAxiosError(error) && error.response?.status === 404
          ? 'No templates configured'
          : 'Failed to apply template!')
      })
      .finally(() => {
        setTemplateLoading(false)
        setTemplateOpen(false)
      })
  }

  const getWalletDashboard = (dateParam: string) => {
    api.get('/api/wallet/dashboard', { params: { date: dateParam } })
    .then((response) => {
      clearAlert()
      setData(response.data.data)
      setDate(dateParam)
    })
    .catch(() => showError('Data failed to fetch/parse!'))
  }

  useEffect(() => {
    const dateString = currentYearMonth()
    setDate(dateString)
    getWalletDashboard(dateString)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const totalAllocations = data?.allocations.reduce((acc, item) => {
    acc.expense += item.expense;
    acc.alloc += item.alloc;
    return acc;
  }, { expense: 0, alloc: 0 });

  return (
    <>
      <Container maxWidth="lg" sx={{ mt: { xs: 2, sm: 4 }, mb: { xs: 2, sm: 4 }, px: { xs: 2, sm: 3 } }}>
        <AppAlert alert={alert} sx={{ mb: 2 }} />
        <AppAlert alert={notice} severity="success" sx={{ mb: 2 }} />
        <Grid container spacing={3}>
          {/* Summary column: left on desktop, below Detail on mobile */}
          <Grid item xs={12} md={4} sx={{ order: { xs: 2, md: 1 } }}>
            <Grid container spacing={2}>
              <Grid item xs={6}>
                <StatCard label="DBS savings" value={data ? `S$ ${data.savings.dbs.toLocaleString()}` : 'Loading...'} />
              </Grid>
              <Grid item xs={6}>
                <StatCard label="BCA savings" value={data ? `Rp ${data.savings.bca.toLocaleString()}` : 'Loading...'} />
              </Grid>
              <Grid item xs={12}>
                <Paper sx={{ ...dashboardPaperStyle, height: 240 }}>
                  { data?.chart?.balance ? <Chart data={data?.chart.balance} /> : <Typography variant="body2">Loading...</Typography> }
                </Paper>
              </Grid>
              <Grid item xs={12}>
                <Paper sx={dashboardPaperStyle}>
                  <Box sx={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', mb: 2 }}>
                    <Title>Allocations</Title>
                    <Typography variant="caption" color="text.secondary">YTD {date.slice(0, 4)}</Typography>
                  </Box>
                  {totalAllocations && (
                    <Box sx={{ mb: 2.5, pb: 2, borderBottom: 1, borderColor: 'divider' }}>
                      <AllocationBar large name="Total spent" expense={totalAllocations.expense} alloc={totalAllocations.alloc} />
                    </Box>
                  )}
                  <Grid container columnSpacing={4} rowSpacing={2.5}>
                    {data?.allocations.map((item) => (
                      <Grid item xs={12} sm={6} md={12} key={item.name}>
                        <AllocationBar name={item.name} expense={item.expense} alloc={item.alloc} />
                      </Grid>
                    ))}
                  </Grid>
                </Paper>
              </Grid>
            </Grid>
          </Grid>
          {/* Data */}
          <Grid item xs={12} md={8} sx={{ order: { xs: 1, md: 2 } }}>
            <Paper sx={dashboardPaperStyle}>
              <Detail
                date={date}
                rows={data?.detail ?? []} 
                planned={data?.planned ?? { sgd: 0, idr: 0} as WalletPlanned}
                updateDashboard={getWalletDashboard}
                createHandler={() => openCreate()}
                editHandler={openEdit}
                applyTemplateHandler={() => setTemplateOpen(true)}
              />
            </Paper>
          </Grid>
        </Grid>
      </Container>
      
      <WalletModal 
        mode={modal?.mode ?? null}
        detail={modal?.item ?? null}
        date={date}
        onClose={close}
        onSuccess={onSuccess}
        onRequestDelete={() => modal?.item && openDelete(modal.item)}
      />
      <WalletTemplateConfirm
        open={templateOpen}
        date={date}
        loading={templateLoading}
        onClose={() => setTemplateOpen(false)}
        onConfirm={applyTemplate}
      />
    </>
  )
}
