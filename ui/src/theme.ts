import { createTheme } from '@mui/material/styles'

const line = '1px solid rgba(255,255,255,0.08)'

// Same navy/indigo tones as the home page, so the whole site matches.
export const theme = createTheme({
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
    MuiPaper: { defaultProps: { elevation: 0 }, styleOverrides: { root: { backgroundImage: 'none', border: line } } },
    MuiAppBar: {
      defaultProps: { elevation: 0, enableColorOnDark: true },
      styleOverrides: { root: { backgroundColor: 'rgba(15,21,48,0.8)', backdropFilter: 'blur(12px)', color: '#e6e9f5', backgroundImage: 'none', borderBottom: line } },
    },
    MuiBottomNavigation: { styleOverrides: { root: { backgroundColor: '#0f1530' } } },
    // Compact tables: roomy on desktop, tight on mobile.
    MuiTableCell: {
      styleOverrides: {
        root: ({ theme: t }) => ({
          borderColor: t.palette.divider,
          fontVariantNumeric: 'tabular-nums',
          fontSize: '0.875rem',
          padding: '10px 12px',
          [t.breakpoints.down('sm')]: { padding: '4px', fontSize: '0.75rem' },
        }),
        head: ({ theme: t }) => ({
          fontSize: '0.7rem',
          fontWeight: 600,
          letterSpacing: '0.06em',
          textTransform: 'uppercase',
          color: t.palette.text.secondary,
          whiteSpace: 'nowrap',
          [t.breakpoints.down('sm')]: { fontSize: '0.65rem' },
        }),
      },
    },
  },
})
