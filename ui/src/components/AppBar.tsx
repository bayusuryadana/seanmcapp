import MuiAppBar from '@mui/material/AppBar';
import { styled } from '@mui/material/styles';
import { Toolbar, Button, Box, BottomNavigation, BottomNavigationAction } from '@mui/material';
import LogoutIcon from '@mui/icons-material/Logout';
import DashboardIcon from '@mui/icons-material/Dashboard';
import ShowChartIcon from '@mui/icons-material/ShowChart';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import { Logo } from './Logo';

export const AppBar = styled(MuiAppBar)(({ theme }) => ({
  zIndex: theme.zIndex.drawer + 1,
}));

interface WalletAppBarProps {
  logoutHandler: () => void
}

const navItems = [
  { label: 'Dashboard', path: '/wallet' },
  { label: 'Stock', path: '/wallet/stock' },
]

export const WalletAppBar = (props: WalletAppBarProps) => {
  const navigate = useNavigate()
  const location = useLocation()

  return (
    <>
    <AppBar position="fixed" sx={{ backdropFilter: 'blur(12px)', backgroundColor: 'rgba(15,21,48,0.8)' }}>
      <Toolbar sx={{ pr: { xs: 1, sm: 3 }, pl: { xs: 2, sm: 3 }, pt: 'env(safe-area-inset-top)', position: 'relative' }}>
        <Box component={Link} to="/" aria-label="Home" sx={{ display: 'inline-flex', alignItems: 'center', minHeight: 44, textDecoration: 'none' }}>
          <Logo size="small" />
        </Box>
        <Box
          sx={{
            display: { xs: 'none', sm: 'flex' },
            position: 'absolute', left: '50%', transform: 'translateX(-50%)',
            p: 0.5, gap: 0.5, borderRadius: 999, bgcolor: 'rgba(255,255,255,0.06)', border: 1, borderColor: 'divider',
          }}
        >
          {navItems.map((item) => {
            const active = location.pathname === item.path
            return (
              <Button
                key={item.path}
                color="inherit"
                size="small"
                aria-current={active ? 'page' : undefined}
                onClick={() => navigate(item.path)}
                sx={{
                  borderRadius: 999, px: 2.5,
                  fontWeight: active ? 700 : 500,
                  color: active ? 'primary.contrastText' : 'text.secondary',
                  bgcolor: active ? 'primary.main' : 'transparent',
                  '&:hover': { bgcolor: active ? 'primary.main' : 'rgba(255,255,255,0.08)' },
                }}
              >
                {item.label}
              </Button>
            )
          })}
        </Box>
        <Box sx={{ flexGrow: 1 }} />
        <Button
          color="inherit"
          aria-label="Log out"
          onClick={props.logoutHandler}
          startIcon={<LogoutIcon />}
          sx={{ color: 'text.secondary', minWidth: 0, '& .MuiButton-startIcon': { mr: { xs: 0, sm: 1 }, ml: 0 } }}
        >
          <Box component="span" sx={{ display: { xs: 'none', sm: 'inline' } }}>Log out</Box>
        </Button>
      </Toolbar>
    </AppBar>
    <BottomNavigation
      value={location.pathname}
      showLabels
      sx={{
        display: { xs: 'flex', sm: 'none' },
        position: 'fixed', bottom: 0, left: 0, right: 0, zIndex: (theme) => theme.zIndex.appBar,
        height: 'calc(56px + env(safe-area-inset-bottom))', pb: 'env(safe-area-inset-bottom)',
        borderTop: 1, borderColor: 'divider',
      }}
    >
      <BottomNavigationAction aria-label="Dashboard tab" label="Dashboard" value="/wallet" icon={<DashboardIcon />} onClick={() => navigate('/wallet')} />
      <BottomNavigationAction aria-label="Stock tab" label="Stock" value="/wallet/stock" icon={<ShowChartIcon />} onClick={() => navigate('/wallet/stock')} />
    </BottomNavigation>
    </>
  )
}
