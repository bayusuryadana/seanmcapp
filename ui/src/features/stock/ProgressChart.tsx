import { Box, Typography, useMediaQuery, useTheme } from '@mui/material'
import { Area, CartesianGrid, ComposedChart, Legend, Line, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import type { ProgressPoint } from '../../api'
import { signedPercent } from '../../lib/format'
import { zeroOffset } from '../../lib/stock'

const GREEN = '#66bb6a'
const RED = '#ef5350'
const day = (date: string) => new Date(`${date}T00:00:00`)

const Tip = ({ active, payload, label }: { active?: boolean; payload?: { payload: ProgressPoint }[]; label?: string }) => {
  const point = payload?.[0]?.payload
  if (!active || !point) return null
  const gap = point.portfolio - point.index
  return (
    <Box sx={{ bgcolor: 'background.paper', border: 1, borderColor: 'divider', borderRadius: 1, p: 1, fontSize: '0.75rem' }}>
      <Typography variant="caption" display="block" color="text.secondary">{day(String(label)).toLocaleDateString()}</Typography>
      <Typography variant="caption" display="block" sx={{ color: point.portfolio >= 0 ? GREEN : RED, fontWeight: 600 }}>Portfolio {signedPercent(point.portfolio)}</Typography>
      <Typography variant="caption" display="block" color="text.secondary">Index {signedPercent(point.index)}</Typography>
      <Typography variant="caption" display="block" sx={{ color: gap >= 0 ? GREEN : RED }}>{signedPercent(gap)} vs index</Typography>
    </Box>
  )
}

// Portfolio vs index return, with a 0% line and a fill that is green above 0% and red below.
export const ProgressChart = ({ data }: { data: ProgressPoint[] }) => {
  const mobile = useMediaQuery(useTheme().breakpoints.down('sm'))
  if (data.length === 0) return <Typography color="text.secondary" variant="body2">Price progression will appear after prices are available.</Typography>
  const offset = zeroOffset(data.map((p) => p.portfolio))
  return (
    <ResponsiveContainer width="100%" height={mobile ? 180 : 260}>
      <ComposedChart data={data} margin={{ top: 8, right: 12, left: 0, bottom: 4 }}>
        <defs>
          <linearGradient id="portfolioFill" x1="0" y1="0" x2="0" y2="1">
            <stop offset={0} stopColor={GREEN} stopOpacity={0.35} />
            <stop offset={offset} stopColor={GREEN} stopOpacity={0.05} />
            <stop offset={offset} stopColor={RED} stopOpacity={0.05} />
            <stop offset={1} stopColor={RED} stopOpacity={0.35} />
          </linearGradient>
        </defs>
        <CartesianGrid horizontal={false} vertical stroke="rgba(128,128,128,0.16)" />
        <XAxis dataKey="date" minTickGap={32} tickFormatter={(d) => day(d).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })} />
        <YAxis tickFormatter={(v) => `${v.toFixed(0)}%`} width={46} />
        <Tooltip content={<Tip />} />
        <Legend verticalAlign="top" height={28} />
        <ReferenceLine y={0} stroke="rgba(128,128,128,0.7)" strokeDasharray="4 4" />
        <Area type="monotone" dataKey="portfolio" legendType="none" stroke="none" fill="url(#portfolioFill)" isAnimationActive={false} />
        <Line type="monotone" dataKey="index" name="Index" stroke="rgba(144, 164, 174, 0.8)" strokeWidth={1.5} strokeDasharray="6 5" dot={false} />
        <Line type="monotone" dataKey="portfolio" name="Portfolio" stroke={GREEN} strokeWidth={3} dot={false} />
      </ComposedChart>
    </ResponsiveContainer>
  )
}
