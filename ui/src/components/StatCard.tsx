import { Box, Paper, Typography } from "@mui/material"
import { ReactNode } from "react"

interface StatCardProps {
  label: string
  // Active period shown next to the label, e.g. "1D".
  period?: string
  value: string
  detail?: string
  color?: string
  children?: ReactNode
}

// Small card used in the stock dashboard stats row.
export const StatCard = ({ label, period, value, detail, color, children }: StatCardProps) => (
  <Paper variant="outlined" sx={{ p: 1.5, height: '100%' }}>
    <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', gap: 1 }}>
      <Typography variant="caption" color="text.secondary">{label}</Typography>
      {period && <Typography variant="caption" color="text.disabled">{period}</Typography>}
    </Box>
    <Typography variant="h6" sx={{ color: color ?? 'text.primary', fontWeight: 600, fontSize: { xs: '1rem', sm: '1.15rem' }, wordBreak: 'break-word' }}>
      {value}
    </Typography>
    {detail && <Typography variant="caption" sx={{ color: color ?? 'text.secondary' }}>{detail}</Typography>}
    {children}
  </Paper>
)
