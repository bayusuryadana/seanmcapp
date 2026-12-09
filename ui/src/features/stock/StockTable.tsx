import { Box, Chip, Tooltip, Typography } from '@mui/material'
import type { Performance, Stock } from '../../api'
import { DataTable, type Column } from '../../components/DataTable'
import { MASK, changeColor, signed } from '../../lib/format'
import { distanceToBest, gainAmount, gainPercent, totalBought } from '../../lib/stock'
import { PriceRangeBar } from './PriceRangeBar'
import { StatusChip } from './StatusChip'

interface Props {
  rows: Stock[]
  onEdit: (stock: Stock) => void
  // Owned stocks show the position (profit or loss); the wishlist shows the distance to the best price.
  owned: boolean
  performance?: Record<string, Performance>
  maskMoney?: boolean
}

export const StockTable = ({ rows, onEdit, owned, performance, maskMoney }: Props) => {
  // The period performance when there is one, else the gain since buying.
  const percentage = (s: Stock) => performance?.[s.name]?.percentage ?? gainPercent(s)
  const money = (value: number | undefined) => (maskMoney ? `Rp ${MASK}` : value === undefined ? '-' : `Rp ${value.toLocaleString()}`)

  const name: Column<Stock> = {
    key: 'name', header: 'Name', sort: (s) => s.name,
    // A thin coloured edge: profit or loss for owned stocks, the buy zone for the wishlist.
    sx: (s) => ({ boxShadow: (theme) => `inset 3px 0 0 ${owned ? (percentage(s) === undefined ? 'transparent' : accent(theme, changeColor(percentage(s)))) : s.signal === 'buy_zone' ? theme.palette.success.main : 'transparent'}` }),
    render: (s) => (
      <>
        <Typography sx={{ fontSize: { xs: '0.85rem', sm: '1rem' }, fontWeight: 700, lineHeight: 1.2 }}>{s.name}</Typography>
        <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 0.5, mt: 0.5 }}>
          <StatusChip signal={s.signal} />
          {s.consider_sell && <Tooltip title="Not in the latest EIP edition"><Chip size="small" color="warning" variant="outlined" label="Consider to sell" sx={{ height: 20, fontSize: '0.65rem' }} /></Tooltip>}
        </Box>
      </>
    ),
  }
  const range: Column<Stock> = {
    key: 'range', header: 'Price range', sort: distanceToBest,
    render: (s) => <PriceRangeBar best={s.best_price} fair={s.fair_price} current={s.current_price} />,
  }
  const position: Column<Stock> = {
    key: 'position', header: 'Position', sort: percentage, nowrap: true,
    render: (s) => {
      const pct = percentage(s)
      const amount = performance?.[s.name]?.delta ?? gainAmount(s)
      const color = changeColor(pct ?? amount)
      const pctText = pct === undefined ? undefined : `${signed(Number(pct.toFixed(2)))}%`
      const amountText = maskMoney ? `Rp ${MASK}` : amount === undefined ? undefined : `Rp ${signed(amount)}`
      return (
        <>
          <Typography sx={{ fontSize: { xs: '0.9rem', sm: '1.05rem' }, fontWeight: 700, lineHeight: 1.2, color }}>{pctText ?? amountText ?? '-'}</Typography>
          {pctText && amountText && <Typography variant="body2" sx={{ fontSize: 'inherit', color }}>{amountText}</Typography>}
          <Typography variant="caption" color="text.secondary" sx={{ display: 'block', lineHeight: 1.3 }}>Bought {money(totalBought(s))}</Typography>
        </>
      )
    },
  }
  const distance: Column<Stock> = {
    key: 'distance', header: 'Distance to best', nowrap: true,
    render: (s) => {
      const d = distanceToBest(s)
      if (d === undefined) return <Typography variant="body2" color="text.secondary" sx={{ fontSize: 'inherit' }}>-</Typography>
      if (d > 0) return <Typography variant="body2" sx={{ fontSize: 'inherit' }}>+{d.toFixed(1)}% above best</Typography>
      return <Typography variant="body2" sx={{ fontSize: 'inherit', color: 'success.main', fontWeight: 600 }}>{d === 0 ? 'At best' : `${Math.abs(d).toFixed(1)}% below best`}</Typography>
    },
  }

  // Owned: best gain first. Wishlist: closest to the best price first.
  return (
    <DataTable
      rows={rows} columns={owned ? [name, range, position] : [name, range, distance]} rowKey={(s) => s.name} onRowClick={onEdit}
      initialSort={owned ? { key: 'position', order: 'desc' } : { key: 'range', order: 'asc' }}
    />
  )
}

// Resolves a palette path such as 'success.main' to a CSS colour (box-shadow does not resolve it).
const accent = (theme: { palette: object }, path: string) => {
  const [group, shade] = path.split('.')
  return (theme.palette as Record<string, Record<string, string> | undefined>)[group]?.[shade] ?? path
}
