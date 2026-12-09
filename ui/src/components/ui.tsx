import { Box, Paper, Typography } from '@mui/material'
import type { ReactNode } from 'react'

export const Title = ({ children }: { children: ReactNode }) => (
  <Typography component="h2" variant="h6" color="primary" gutterBottom sx={{ display: 'inline' }}>{children}</Typography>
)

// Small card used for the stats rows.
export const StatCard = ({ label, period, value, detail, color, children }: {
  label: string; period?: string; value: string; detail?: string; color?: string; children?: ReactNode
}) => (
  <Paper variant="outlined" sx={{ p: 1.5, height: '100%' }}>
    <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', gap: 1 }}>
      <Typography variant="caption" color="text.secondary">{label}</Typography>
      {period && <Typography variant="caption" color="text.disabled">{period}</Typography>}
    </Box>
    <Typography variant="h6" sx={{ color: color ?? 'text.primary', fontWeight: 600, fontSize: { xs: '1rem', sm: '1.15rem' }, wordBreak: 'break-word' }}>{value}</Typography>
    {detail && <Typography variant="caption" sx={{ color: color ?? 'text.secondary' }}>{detail}</Typography>}
    {children}
  </Paper>
)

// "sean" in white, "mcrayz" in the accent gradient, with a small spark.
export const Logo = ({ size = 'large' }: { size?: 'large' | 'small' }) => {
  const fontSize = size === 'large' ? { xs: '2.6rem', sm: '4rem' } : '1.5rem'
  const spark = size === 'large' ? { xs: 16, sm: 24 } : 12
  return (
    <Box component="span" aria-label="seanmcrayz" role="img" sx={{ display: 'inline-flex', alignItems: 'center', gap: 0.5, fontSize, letterSpacing: '-0.03em', lineHeight: 1 }}>
      <Box component="span" aria-hidden sx={{ fontWeight: 300, color: '#fff' }}>sean</Box>
      <Box component="span" aria-hidden sx={{ fontWeight: 800, background: 'linear-gradient(90deg, #7c4dff, #29b6f6 60%, #69f0ae)', WebkitBackgroundClip: 'text', WebkitTextFillColor: 'transparent', backgroundClip: 'text' }}>mcrayz</Box>
      <Box component="svg" aria-hidden viewBox="0 0 24 24" sx={{ width: spark, height: spark, alignSelf: 'flex-start', fill: '#69f0ae' }}>
        <path d="M12 0l2.6 9.4L24 12l-9.4 2.6L12 24l-2.6-9.4L0 12l9.4-2.6z" />
      </Box>
    </Box>
  )
}
