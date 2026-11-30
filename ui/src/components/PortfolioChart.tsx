import { Box, Typography, useMediaQuery, useTheme } from "@mui/material"
import { Area, CartesianGrid, ComposedChart, Legend, Line, ReferenceLine, ResponsiveContainer, Tooltip, TooltipProps, XAxis, YAxis } from "recharts"
import { StockProgressPoint } from "../utils/model.ts"
import { zeroOffset } from "../utils/stock.ts"

const GREEN = '#66bb6a'
const RED = '#ef5350'

const formatDate = (date: string) => new Date(`${date}T00:00:00`).toLocaleDateString()
const signedPercentage = (value: number) => `${value > 0 ? '+' : ''}${value.toFixed(2)}%`

const ChartTooltip = ({ active, payload, label }: TooltipProps<number, string>) => {
  const point = payload?.[0]?.payload as StockProgressPoint | undefined
  if (!active || !point) {
    return null
  }
  const gap = point.portfolio - point.index
  return (
    <Box sx={{ bgcolor: 'background.paper', border: 1, borderColor: 'divider', borderRadius: 1, p: 1, fontSize: '0.75rem' }}>
      <Typography variant="caption" display="block" color="text.secondary">{formatDate(String(label))}</Typography>
      <Typography variant="caption" display="block" sx={{ color: point.portfolio >= 0 ? GREEN : RED, fontWeight: 600 }}>Portfolio {signedPercentage(point.portfolio)}</Typography>
      <Typography variant="caption" display="block" color="text.secondary">Index {signedPercentage(point.index)}</Typography>
      <Typography variant="caption" display="block" sx={{ color: gap >= 0 ? GREEN : RED }}>{signedPercentage(gap)} vs index</Typography>
    </Box>
  )
}

// Portfolio vs Index return over the selected range, with a 0% reference line and
// a fill that is green while the portfolio is above 0% and red below.
export const PortfolioChart = ({ data }: { data: StockProgressPoint[] }) => {
  const isMobile = useMediaQuery(useTheme().breakpoints.down('sm'))

  if (data.length === 0) {
    return <Typography color="text.secondary" variant="body2">Price progression will appear after prices are available.</Typography>
  }

  const offset = zeroOffset(data.map((point) => point.portfolio))

  return (
    <ResponsiveContainer width="100%" height={isMobile ? 180 : 260}>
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
        <XAxis dataKey="date" axisLine={{ stroke: 'rgba(128,128,128,0.28)' }} tickLine={{ stroke: 'rgba(128,128,128,0.22)' }} tickFormatter={(date) => new Date(`${date}T00:00:00`).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })} minTickGap={32} />
        <YAxis tickFormatter={(value) => `${value.toFixed(0)}%`} width={46} />
        <Tooltip content={<ChartTooltip />} />
        <Legend verticalAlign="top" height={28} />
        <ReferenceLine y={0} stroke="rgba(128,128,128,0.7)" strokeDasharray="4 4" />
        <Area type="monotone" dataKey="portfolio" legendType="none" stroke="none" fill="url(#portfolioFill)" isAnimationActive={false} />
        <Line type="monotone" dataKey="index" name="Index" stroke="rgba(144, 164, 174, 0.8)" strokeWidth={1.5} strokeDasharray="6 5" dot={false} />
        <Line type="monotone" dataKey="portfolio" name="Portfolio" stroke={GREEN} strokeWidth={3} dot={false} />
      </ComposedChart>
    </ResponsiveContainer>
  )
}
