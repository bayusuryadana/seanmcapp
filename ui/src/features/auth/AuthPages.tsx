import { useEffect, useState, type FormEvent } from 'react'
import { Link, Navigate, Outlet, useLocation, useNavigate } from 'react-router-dom'
import { useQueryClient } from '@tanstack/react-query'
import { Alert, AppBar, Avatar, BottomNavigation, BottomNavigationAction, Box, Button, Paper, TextField, Toolbar, Typography } from '@mui/material'
import DashboardIcon from '@mui/icons-material/Dashboard'
import LockOutlinedIcon from '@mui/icons-material/LockOutlined'
import LogoutIcon from '@mui/icons-material/Logout'
import ShowChartIcon from '@mui/icons-material/ShowChart'
import { api, ApiError } from '../../api'
import { setToken, useAuth } from '../../auth'
import { Logo } from '../../components/ui'
import { useSend } from '../../useApi'

const TABS = [
  { label: 'Dashboard', path: '/wallet', icon: <DashboardIcon /> },
  { label: 'Stock', path: '/wallet/stock', icon: <ShowChartIcon /> },
]

const toolbarOffset = { minHeight: { xs: 'calc(56px + env(safe-area-inset-top)) !important', sm: '64px !important' } }

const HomeLink = () => (
  <Box component={Link} to="/" aria-label="Home" sx={{ display: 'inline-flex', alignItems: 'center', minHeight: 44, textDecoration: 'none' }}><Logo size="small" /></Box>
)

export const LoginPage = () => {
  const token = useAuth()
  const [error, setError] = useState('')
  const login = useSend((password: string) => api.post<{ token: string }>('/api/session', { password }))

  if (token) return <Navigate to="/wallet" />

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const password = String(new FormData(event.currentTarget).get('password') ?? '')
    try {
      setToken((await login.mutateAsync(password)).token)
    } catch (e) {
      setError(e instanceof ApiError && e.status === 401 ? 'Salah password goblok!' : 'Gatau nih gabisanya kenapa tot!')
    }
  }

  return (
    <>
      <AppBar position="fixed"><Toolbar sx={{ pt: 'env(safe-area-inset-top)' }}><HomeLink /></Toolbar></AppBar>
      <Box component="main" sx={{ display: 'flex', justifyContent: 'center', p: { xs: 2, sm: 4 }, pt: { xs: 14, sm: 20 } }}>
        <Paper sx={{ p: { xs: 2.5, sm: 3 }, width: '100%', maxWidth: 400, display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
          <Avatar sx={{ m: 1, bgcolor: 'secondary.main' }}><LockOutlinedIcon /></Avatar>
          <Typography component="h1" variant="h5">Sign in</Typography>
          <Box component="form" onSubmit={submit} noValidate sx={{ mt: 1, width: '100%' }}>
            {error && <Alert severity="error">{error}</Alert>}
            <TextField margin="normal" required fullWidth name="password" label="Password" type="password" autoComplete="current-password" />
            <Button type="submit" fullWidth variant="contained" sx={{ mt: 3, mb: 2 }}>Sign In</Button>
          </Box>
        </Paper>
      </Box>
    </>
  )
}

// Layout of the logged-in area: app bar, bottom tabs on mobile, and the page below.
export const WalletLayout = () => {
  const token = useAuth()
  const { pathname } = useLocation()
  const navigate = useNavigate()
  const client = useQueryClient()
  // Logging out, or an expired session, must not leave the previous data in the cache.
  useEffect(() => { if (!token) client.clear() }, [token, client])
  if (!token) return <Navigate to="/wallet/login" />

  return (
    <>
      <AppBar position="fixed">
        <Toolbar sx={{ pr: { xs: 1, sm: 3 }, pl: { xs: 2, sm: 3 }, pt: 'env(safe-area-inset-top)', position: 'relative' }}>
          <HomeLink />
          <Box sx={{ display: { xs: 'none', sm: 'flex' }, position: 'absolute', left: '50%', transform: 'translateX(-50%)', p: 0.5, gap: 0.5, borderRadius: 999, bgcolor: 'rgba(255,255,255,0.06)', border: 1, borderColor: 'divider' }}>
            {TABS.map((tab) => {
              const active = pathname === tab.path
              return (
                <Button
                  key={tab.path} size="small" aria-current={active ? 'page' : undefined} onClick={() => navigate(tab.path)}
                  sx={{ borderRadius: 999, px: 2.5, fontWeight: active ? 700 : 500, color: active ? 'primary.contrastText' : 'text.secondary', bgcolor: active ? 'primary.main' : 'transparent', '&:hover': { bgcolor: active ? 'primary.main' : 'rgba(255,255,255,0.08)' } }}
                >
                  {tab.label}
                </Button>
              )
            })}
          </Box>
          <Box sx={{ flexGrow: 1 }} />
          <Button color="inherit" aria-label="Log out" onClick={() => setToken(null)} startIcon={<LogoutIcon />} sx={{ color: 'text.secondary', minWidth: 0, '& .MuiButton-startIcon': { mr: { xs: 0, sm: 1 }, ml: 0 } }}>
            <Box component="span" sx={{ display: { xs: 'none', sm: 'inline' } }}>Log out</Box>
          </Button>
        </Toolbar>
      </AppBar>
      <BottomNavigation
        value={pathname} showLabels
        sx={{ display: { xs: 'flex', sm: 'none' }, position: 'fixed', bottom: 0, left: 0, right: 0, zIndex: (t) => t.zIndex.appBar, height: 'calc(56px + env(safe-area-inset-bottom))', pb: 'env(safe-area-inset-bottom)', borderTop: 1, borderColor: 'divider' }}
      >
        {TABS.map((tab) => <BottomNavigationAction key={tab.path} aria-label={`${tab.label} tab`} label={tab.label} value={tab.path} icon={tab.icon} onClick={() => navigate(tab.path)} />)}
      </BottomNavigation>
      <Box component="main" sx={{ pb: { xs: 'calc(56px + env(safe-area-inset-bottom))', sm: 0 } }}>
        <Toolbar sx={toolbarOffset} />
        <Outlet />
      </Box>
    </>
  )
}
