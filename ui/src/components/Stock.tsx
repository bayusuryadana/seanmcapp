import { Fragment, useState } from "react";
import { Chip, Grid, IconButton, Table, TableBody, TableCell, TableContainer, TableHead, TableRow, TableSortLabel, Tooltip, Typography } from "@mui/material";
import { Title } from "./Title.tsx";
import { RowActions } from "./RowActions.tsx";
import { PriceRangeBar } from "./PriceRangeBar.tsx";
import { StatusChip } from "./StatusChip.tsx";
import AddIcon from "@mui/icons-material/Add";
import { DashboardPerformance, WalletStock } from "../utils/model.ts";
import { compactTableStyle, tableContainerStyle } from "../utils/constant.ts";

interface StockProps {
  title: string
  rows: WalletStock[]
  editHandler: (row: WalletStock) => void
  deleteHandler: (row: WalletStock) => void
  createHandler: () => void
  showOwnedColumns?: boolean
  showTitle?: boolean
  performance?: Record<string, DashboardPerformance>
  maskMoney?: boolean
}

type SortKey = 'name' | 'range' | 'position'
type SortOrder = 'asc' | 'desc'

const MASK = '••••••'

const getTotalBought = (row: WalletStock) =>
  row.buy_price !== undefined && row.lot !== undefined ? row.buy_price * row.lot * 100 : undefined

const getProfitLossPercentage = (row: WalletStock) => {
  if (row.buy_price === undefined || row.current_price === undefined || row.buy_price <= 0) {
    return undefined
  }
  return ((row.current_price - row.buy_price) / row.buy_price) * 100
}

const getProfitLossAmount = (row: WalletStock) => {
  if (row.buy_price === undefined || row.current_price === undefined || row.lot === undefined) {
    return undefined
  }
  return (row.current_price - row.buy_price) * row.lot * 100
}

// How far the current price is above the best (buy) price, in percent. <= 0 means buy zone.
const getDistanceToBest = (row: WalletStock) => {
  if (row.best_price === undefined || row.current_price === undefined || row.best_price <= 0) {
    return undefined
  }
  return ((row.current_price - row.best_price) / row.best_price) * 100
}

const getProfitLossColor = (value: number | undefined) => {
  if (value === undefined) {
    return 'text.secondary'
  }
  if (value > 0) {
    return 'success.main'
  }
  if (value < 0) {
    return 'error.main'
  }
  return 'warning.main'
}

const signed = (value: number) => `${value > 0 ? '+' : ''}${value.toLocaleString()}`

export const Stock = (props: StockProps) => {
  const showOwnedColumns = props.showOwnedColumns ?? true
  const showTitle = props.showTitle ?? true
  // Portfolio: best P/L % first. Wishlist: closest to the best price first.
  const [orderBy, setOrderBy] = useState<SortKey>(showOwnedColumns ? 'position' : 'range')
  const [order, setOrder] = useState<SortOrder>(showOwnedColumns ? 'desc' : 'asc')

  const changeSort = (key: SortKey) => {
    setOrder(orderBy === key && order === 'asc' ? 'desc' : 'asc')
    setOrderBy(key)
  }

  const valueFor = (row: WalletStock, key: SortKey) => {
    if (key === 'name') return row.name
    if (key === 'range') return getDistanceToBest(row)
    // Same percentage the Position column shows (period performance, else since buy).
    return props.performance?.[row.name]?.percentage ?? getProfitLossPercentage(row)
  }

  // Rows without a value always go last, regardless of the direction.
  const rows = [...props.rows].sort((a, b) => {
    const aValue = valueFor(a, orderBy)
    const bValue = valueFor(b, orderBy)
    if (aValue === undefined && bValue === undefined) return 0
    if (aValue === undefined) return 1
    if (bValue === undefined) return -1
    const compared = typeof aValue === 'string' || typeof bValue === 'string'
      ? String(aValue).localeCompare(String(bValue))
      : Number(aValue) - Number(bValue)
    return order === 'asc' ? compared : -compared
  })

  const header = (label: string, key: SortKey) => (
    <TableCell sortDirection={orderBy === key ? order : false}>
      <TableSortLabel active={orderBy === key} direction={orderBy === key ? order : 'asc'} onClick={() => changeSort(key)}>{label}</TableSortLabel>
    </TableCell>
  )

  const renderPosition = (row: WalletStock) => {
    const totalBought = getTotalBought(row)
    const periodPerformance = props.performance?.[row.name]
    const percentage = periodPerformance?.percentage ?? getProfitLossPercentage(row)
    const amount = periodPerformance?.delta ?? getProfitLossAmount(row)
    const amountText = props.maskMoney ? `Rp ${MASK}` : amount === undefined ? undefined : `Rp ${signed(amount)}`
    const percentageText = percentage === undefined ? undefined : `${percentage.toFixed(2)}%`
    const profitLoss = amountText && percentageText ? `${amountText} (${percentageText})` : amountText ?? percentageText ?? '-'

    return (
      <TableCell sx={{ whiteSpace: 'nowrap' }}>
        <Typography variant="body2" sx={{ fontSize: 'inherit' }}>
          Bought {totalBought === undefined ? '-' : props.maskMoney ? `Rp ${MASK}` : `Rp ${totalBought.toLocaleString()}`}
        </Typography>
        <Typography variant="body2" sx={{ fontSize: 'inherit', color: getProfitLossColor(amount ?? percentage), fontWeight: 600 }}>
          {profitLoss}
        </Typography>
      </TableCell>
    )
  }

  const renderDistance = (row: WalletStock) => {
    const distance = getDistanceToBest(row)
    if (distance === undefined) {
      return <Typography variant="body2" color="text.secondary" sx={{ fontSize: 'inherit' }}>-</Typography>
    }
    if (distance <= 0) {
      return <Typography variant="body2" sx={{ fontSize: 'inherit', color: 'success.main', fontWeight: 600 }}>{distance === 0 ? 'At best' : `${Math.abs(distance).toFixed(1)}% below best`}</Typography>
    }
    return <Typography variant="body2" sx={{ fontSize: 'inherit' }}>+{distance.toFixed(1)}% above best</Typography>
  }

  return (
    <Fragment>
      {showTitle && (
        <Grid container>
          <Grid item><Title>{props.title}</Title></Grid>
        </Grid>
      )}
      <TableContainer sx={tableContainerStyle}>
        <Table size="small" sx={compactTableStyle}>
          <TableHead>
            <TableRow>
              {header('Name', 'name')}
              {header('Price range', 'range')}
              {showOwnedColumns ? header('Position', 'position') : <TableCell>Distance to best</TableCell>}
              <TableCell align="right"><IconButton color="primary" size="small" aria-label="add stock" onClick={props.createHandler}><AddIcon /></IconButton></TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {rows.map((row) => (
              <TableRow key={row.name}>
                <TableCell>
                  <Typography variant="body2" sx={{ fontSize: 'inherit', fontWeight: 600 }}>{row.name}</Typography>
                  <StatusChip signal={row.signal} />
                  {row.consider_sell && (
                    <Tooltip title="Not in the latest EIP edition">
                      <Chip size="small" color="warning" variant="outlined" label="Consider to sell" sx={{ mt: 0.5, height: 20, fontSize: '0.7rem' }} />
                    </Tooltip>
                  )}
                </TableCell>
                <TableCell><PriceRangeBar best={row.best_price} fair={row.fair_price} current={row.current_price} /></TableCell>
                {showOwnedColumns ? renderPosition(row) : <TableCell sx={{ whiteSpace: 'nowrap' }}>{renderDistance(row)}</TableCell>}
                <RowActions onEdit={() => props.editHandler(row)} onDelete={() => props.deleteHandler(row)} />
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </TableContainer>
    </Fragment>
  )
}
