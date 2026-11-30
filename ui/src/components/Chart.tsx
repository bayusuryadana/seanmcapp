import { useTheme } from '@mui/material/styles';
import { Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, TooltipProps, XAxis, YAxis } from 'recharts';
import { Box, Typography } from '@mui/material';
import { Title } from './Title.tsx';
import { WalletChartBalance } from '../utils/model.ts';
import { yearMonthShort, yearMonthTitle } from '../utils/date.ts';

// The chart always shows the last three months.
const MAX_MONTHS = 3;

interface ChartProps {
  data: WalletChartBalance[]
}

const ChartTooltip = ({ active, payload }: TooltipProps<number, string>) => {
  const point = payload?.[0]?.payload as WalletChartBalance | undefined;
  if (!active || !point) {
    return null;
  }
  return (
    <Box sx={{ bgcolor: 'background.paper', border: 1, borderColor: 'divider', borderRadius: 1, px: 1.5, py: 1 }}>
      <Typography variant="caption" display="block" color="text.secondary">{yearMonthTitle(String(point.date))}</Typography>
      <Typography variant="body2" sx={{ fontWeight: 700 }}>S$ {point.sum.toLocaleString()}</Typography>
    </Box>
  );
};

// Balance of the last months as a smooth gradient area, with the latest value in the header.
export function Chart(props: ChartProps) {
  const theme = useTheme();
  const chartData = [...props.data].sort((a, b) => a.date - b.date).slice(-MAX_MONTHS);
  const color = theme.palette.primary.main;

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', height: '100%' }}>
      <Title>Balance</Title>
      <Box sx={{ flex: 1, minHeight: 0 }}>
        <ResponsiveContainer width="100%" height="100%">
          <AreaChart data={chartData} margin={{ top: 8, right: 12, bottom: 0, left: 0 }}>
            <defs>
              <linearGradient id="balanceFill" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor={color} stopOpacity={0.45} />
                <stop offset="100%" stopColor={color} stopOpacity={0} />
              </linearGradient>
            </defs>
            <CartesianGrid vertical={false} stroke={theme.palette.divider} />
            <XAxis
              dataKey="date"
              tickFormatter={yearMonthShort}
              axisLine={false}
              tickLine={false}
              padding={{ left: 16, right: 16 }}
              tick={{ fill: theme.palette.text.secondary, fontSize: 12 }}
            />
            <YAxis
              width={44}
              axisLine={false}
              tickLine={false}
              tickCount={4}
              tickFormatter={(value) => (value === 0 ? '0' : `${Math.round(value / 1000)}k`)}
              tick={{ fill: theme.palette.text.secondary, fontSize: 12 }}
            />
            <Tooltip content={<ChartTooltip />} cursor={{ stroke: theme.palette.divider }} />
            <Area
              isAnimationActive={false}
              type="monotone"
              dataKey="sum"
              stroke={color}
              strokeWidth={2.5}
              fill="url(#balanceFill)"
              dot={{ r: 3, fill: theme.palette.background.paper, stroke: color, strokeWidth: 2 }}
              activeDot={{ r: 5, fill: color, stroke: theme.palette.background.paper, strokeWidth: 2 }}
            />
          </AreaChart>
        </ResponsiveContainer>
      </Box>
    </Box>
  );
}
