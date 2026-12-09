import { useNavigate } from 'react-router-dom'
import { Box, Chip, Container, Grid2 as Grid, Typography } from '@mui/material'
import AccountBalanceWalletIcon from '@mui/icons-material/AccountBalanceWallet'
import DescriptionIcon from '@mui/icons-material/Description'
import LockOutlinedIcon from '@mui/icons-material/LockOutlined'
import ShowChartIcon from '@mui/icons-material/ShowChart'
import SportsEsportsIcon from '@mui/icons-material/SportsEsports'
import type { SvgIconComponent } from '@mui/icons-material'
import { Logo } from '../../components/ui'

interface App {
  title: string
  description: string
  // Omit for apps that are not built yet.
  path?: string
  icon: SvgIconComponent
  color: string
  // Needs the wallet login.
  locked?: boolean
}

// Everything shown on the home page. Add a new app by adding an entry here.
const APPS: App[] = [
  { title: 'Wallet', description: 'Track money and allocations', path: '/wallet', icon: AccountBalanceWalletIcon, color: '#42a5f5', locked: true },
  { title: 'Stocks', description: 'Portfolio and wishlist', path: '/wallet/stock', icon: ShowChartIcon, color: '#66bb6a', locked: true },
  { title: 'Resume', description: 'Who I am and what I do', path: '/resume', icon: DescriptionIcon, color: '#ab47bc' },
  { title: 'Games', description: 'Something fun, later', icon: SportsEsportsIcon, color: '#ffa726' },
]

const Tile = ({ app, index, onOpen }: { app: App; index: number; onOpen: (path: string) => void }) => {
  const disabled = !app.path
  const Icon = app.icon
  return (
    <Box
      component="button" type="button" className="glass" disabled={disabled} aria-label={app.title}
      onClick={() => app.path && onOpen(app.path)}
      sx={{
        position: 'relative', width: '100%', height: '100%', textAlign: 'left', color: '#fff', p: { xs: 2, sm: 3 },
        cursor: disabled ? 'default' : 'pointer', opacity: disabled ? 0.55 : 1,
        transition: 'transform .2s ease, box-shadow .2s ease, border-color .2s ease',
        animation: 'tile-in .5s ease both', animationDelay: `${index * 80}ms`,
        '@keyframes tile-in': { from: { opacity: 0, transform: 'translateY(16px)' }, to: { opacity: disabled ? 0.55 : 1, transform: 'none' } },
        '@media (prefers-reduced-motion: reduce)': { animation: 'none', transition: 'none' },
        ...(!disabled && {
          '&:hover, &:focus-visible': { transform: 'translateY(-4px)', borderColor: app.color, boxShadow: `0 8px 32px ${app.color}55`, outline: 'none' },
          '&:hover .tile-icon': { transform: 'rotate(-8deg) scale(1.08)' },
        }),
      }}
    >
      <Box className="tile-icon" sx={{ width: 48, height: 48, mb: 2, borderRadius: 3, display: 'grid', placeItems: 'center', bgcolor: `${app.color}26`, color: app.color, transition: 'transform .2s ease' }}>
        <Icon />
      </Box>
      <Typography variant="h6" sx={{ fontWeight: 600, fontSize: { xs: '1rem', sm: '1.25rem' } }}>{app.title}</Typography>
      <Typography variant="body2" sx={{ color: 'rgba(255,255,255,0.65)', fontSize: { xs: '0.75rem', sm: '0.875rem' } }}>{app.description}</Typography>
      {app.locked && <LockOutlinedIcon titleAccess="Login required" sx={{ position: 'absolute', top: 14, right: 14, fontSize: 16, color: 'rgba(255,255,255,0.5)' }} />}
      {disabled && <Chip label="Soon" size="small" sx={{ position: 'absolute', top: 12, right: 12, height: 20, fontSize: '0.65rem', color: '#fff', bgcolor: 'rgba(255,255,255,0.15)' }} />}
    </Box>
  )
}

export const HomePage = () => {
  const navigate = useNavigate()
  return (
    <Box component="main" className="hero" sx={{ display: 'flex', alignItems: 'center', py: 6 }}>
      <Container maxWidth="md">
        <Box component="h1" sx={{ m: 0, mb: { xs: 5, sm: 8 }, textAlign: 'center' }}><Logo /></Box>
        <Grid container spacing={{ xs: 1.5, sm: 3 }}>
          {APPS.map((app, index) => (
            <Grid key={app.title} size={{ xs: 6, sm: 4, md: 3 }}><Tile app={app} index={index} onOpen={navigate} /></Grid>
          ))}
        </Grid>
      </Container>
    </Box>
  )
}
