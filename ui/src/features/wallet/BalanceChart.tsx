import { Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { Box, Typography, useTheme } from '@mui/material'
import type { Dashboard } from '../../api'
import { monthShort, monthTitle } from '../../lib/format'
import { Title } from '../../components/ui'

type Point = Dashboard['chart']['balance'][number]

const Tip = ({ active, payload }: { active?: boolean; payload?: { payload: Point }[] }) => {
  const point = payload?.[0]?.payload
  if (!active || !point) return null
  return (
    <Box sx={{ bgcolor: 'background.paper', border: 1, borderColor: 'divider', borderRadius: 1, px: 1.5, py: 1 }}>
      <Typography variant="caption" display="block" color="text.secondary">{monthTitle(point.date)}</Typography>
      <Typography variant="body2" sx={{ fontWeight: 700 }}>S$ {point.sum.toLocaleString()}</Typography>
    </Box>
  )
}

// Balance of the last three months as a smooth gradient area.
export const BalanceChart = ({ data }: { data: Point[] }) => {
  const theme = useTheme()
  const color = theme.palette.primary.main
  const tick = { fill: theme.palette.text.secondary, fontSize: 12 }
  const points = [...data].sort((a, b) => a.date - b.date).slice(-3)
  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', height: '100%' }}>
      <Title>Balance</Title>
      <Box sx={{ flex: 1, minHeight: 0 }}>
        <ResponsiveContainer width="100%" height="100%">
          <AreaChart data={points} margin={{ top: 8, right: 12, bottom: 0, left: 0 }}>
            <defs>
              <linearGradient id="balanceFill" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor={color} stopOpacity={0.45} />
                <stop offset="100%" stopColor={color} stopOpacity={0} />
              </linearGradient>
            </defs>
            <CartesianGrid vertical={false} stroke={theme.palette.divider} />
            <XAxis dataKey="date" tickFormatter={monthShort} axisLine={false} tickLine={false} padding={{ left: 16, right: 16 }} tick={tick} />
            <YAxis width={44} axisLine={false} tickLine={false} tickCount={4} tickFormatter={(v) => (v === 0 ? '0' : `${Math.round(v / 1000)}k`)} tick={tick} />
            <Tooltip content={<Tip />} cursor={{ stroke: theme.palette.divider }} />
            <Area
              isAnimationActive={false} type="monotone" dataKey="sum" stroke={color} strokeWidth={2.5} fill="url(#balanceFill)"
              dot={{ r: 3, fill: theme.palette.background.paper, stroke: color, strokeWidth: 2 }}
              activeDot={{ r: 5, fill: color, stroke: theme.palette.background.paper, strokeWidth: 2 }}
            />
          </AreaChart>
        </ResponsiveContainer>
      </Box>
    </Box>
  )
}
