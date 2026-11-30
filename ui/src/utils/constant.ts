import { createTheme } from '@mui/material/styles';
import { SxProps, Theme } from '@mui/material';


// Same navy/indigo tones as the home page, so the whole site matches.
export const defaultTheme = createTheme({
  palette: {
    mode: 'dark',
    primary: { main: '#82b1ff' },
    secondary: { main: '#f48fb1' },
    background: { default: '#0b1020', paper: '#141a33' },
    divider: 'rgba(255,255,255,0.10)',
  },
  shape: { borderRadius: 12 },
  components: {
    MuiButton: { defaultProps: { disableElevation: true } },
    // Dark surfaces: a thin border instead of a shadow, and no elevation tint.
    MuiPaper: {
      defaultProps: { elevation: 0 },
      styleOverrides: { root: { backgroundImage: 'none', border: '1px solid rgba(255,255,255,0.08)' } },
    },
    MuiAppBar: {
      defaultProps: { elevation: 0, enableColorOnDark: true },
      styleOverrides: { root: { backgroundColor: '#0f1530', color: '#e6e9f5', backgroundImage: 'none', borderBottom: '1px solid rgba(255,255,255,0.08)' } },
    },
    MuiBottomNavigation: { styleOverrides: { root: { backgroundColor: '#0f1530' } } },
  },
});

// Tracks of the progress bars (price range, allocations).
export const barTrackColor = 'rgba(255,255,255,0.12)'

export const modalStyle = {
    position: 'absolute' as const,
    top: '50%',
    left: '50%',
    transform: 'translate(-50%, -50%)',
    width: { xs: 'calc(100% - 32px)', sm: 400 },
    maxHeight: 'calc(100dvh - 32px)',
    display: 'flex',
    flexDirection: 'column' as const,
    overflow: 'hidden',
    bgcolor: 'background.paper',
    border: '1px solid rgba(255,255,255,0.12)',
    borderRadius: 3,
    boxShadow: 24,
  };

// Scrollable content area under the dialog header.
export const modalBodySx: SxProps<Theme> = { p: 3, overflowY: 'auto', minHeight: 0 };

// Shared Paper styling used across the dashboards.
export const dashboardPaperStyle: SxProps<Theme> = {
  p: 2,
  display: 'flex',
  flexDirection: 'column',
};

// Shared styling for the main scrollable content area.
export const mainContentBoxStyle: SxProps<Theme> = {
  background: 'linear-gradient(160deg, #0b1020 0%, #121735 60%, #171340 100%)',
  backgroundAttachment: 'fixed',
  flexGrow: 1,
  minHeight: '100dvh',
  overflow: 'auto',
  pb: { xs: 'calc(56px + env(safe-area-inset-bottom))', sm: 0 },
};

// Shared styling for the data tables: roomy on desktop, compact on mobile.
export const tableContainerStyle: SxProps<Theme> = { overflowX: 'auto' };
export const compactTableStyle: SxProps<Theme> = {
  '& td, & th': {
    px: { xs: 0.5, sm: 1.5 },
    py: { xs: 0.5, sm: 1.25 },
    fontSize: { xs: '0.75rem', sm: '0.875rem' },
    borderColor: 'divider',
    fontVariantNumeric: 'tabular-nums',
  },
  '& th': {
    fontSize: { xs: '0.65rem', sm: '0.7rem' },
    fontWeight: 600,
    letterSpacing: '0.06em',
    textTransform: 'uppercase',
    color: 'text.secondary',
    whiteSpace: 'nowrap',
  },
  '& tbody tr:last-child td': { borderBottom: 0 },
};

export const API_URL = import.meta.env.MODE === "development" ? "" : "https://seanmcapp.herokuapp.com"

const stockPoolMoneyEnv = Number(import.meta.env.VITE_STOCK_POOL)
export const STOCK_POOL_MONEY = Number.isFinite(stockPoolMoneyEnv) ? stockPoolMoneyEnv : 0
