import { useState, type KeyboardEvent, type ReactNode } from 'react'
import { Table, TableBody, TableCell, TableContainer, TableHead, TableRow, TableSortLabel, Typography, type SxProps, type Theme } from '@mui/material'

export interface Column<T> {
  key: string
  header: ReactNode
  render: (row: T) => ReactNode
  align?: 'right'
  // Makes the column sortable. Rows without a value always go last.
  sort?: (row: T) => number | string | undefined
  nowrap?: boolean
  sx?: (row: T) => SxProps<Theme>
}

interface Props<T> {
  rows: T[]
  columns: Column<T>[]
  rowKey: (row: T) => string | number
  onRowClick?: (row: T) => void
  initialSort?: { key: string; order: 'asc' | 'desc' }
  empty?: string
}

const compare = (a: number | string | undefined, b: number | string | undefined, order: 'asc' | 'desc') => {
  if (a === undefined || b === undefined) return a === b ? 0 : a === undefined ? 1 : -1
  const result = typeof a === 'string' || typeof b === 'string' ? String(a).localeCompare(String(b)) : a - b
  return order === 'asc' ? result : -result
}

// A compact table with optional sorting. A row opens on click, tap or Enter/Space.
export const DataTable = <T,>({ rows, columns, rowKey, onRowClick, initialSort, empty }: Props<T>) => {
  const [sort, setSort] = useState(initialSort)
  const column = columns.find((c) => c.key === sort?.key)
  const sorted = column?.sort ? [...rows].sort((a, b) => compare(column.sort!(a), column.sort!(b), sort!.order)) : rows

  const changeSort = (key: string) => setSort({ key, order: sort?.key === key && sort.order === 'asc' ? 'desc' : 'asc' })
  const open = (row: T) => onRowClick && {
    hover: true,
    tabIndex: 0,
    onClick: () => onRowClick(row),
    onKeyDown: (event: KeyboardEvent<HTMLTableRowElement>) => {
      if (event.target === event.currentTarget && (event.key === 'Enter' || event.key === ' ')) {
        event.preventDefault()
        onRowClick(row)
      }
    },
    sx: { cursor: 'pointer', '&:focus-visible': { outline: '2px solid', outlineColor: 'primary.main', outlineOffset: -2 } },
  }

  return (
    <TableContainer sx={{ overflowX: 'auto' }}>
      <Table size="small">
        <TableHead>
          <TableRow>
            {columns.map((c) => (
              <TableCell key={c.key} align={c.align} sortDirection={sort?.key === c.key ? sort.order : false}>
                {c.sort ? (
                  <TableSortLabel active={sort?.key === c.key} direction={sort?.key === c.key ? sort.order : 'asc'} onClick={() => changeSort(c.key)}>{c.header}</TableSortLabel>
                ) : c.header}
              </TableCell>
            ))}
          </TableRow>
        </TableHead>
        <TableBody>
          {sorted.length === 0 && empty && (
            <TableRow><TableCell colSpan={columns.length}><Typography variant="body2" color="text.secondary">{empty}</Typography></TableCell></TableRow>
          )}
          {sorted.map((row) => (
            <TableRow key={rowKey(row)} {...open(row)}>
              {columns.map((c) => (
                <TableCell key={c.key} align={c.align} sx={{ whiteSpace: c.nowrap ? 'nowrap' : undefined, ...c.sx?.(row) }}>{c.render(row)}</TableCell>
              ))}
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </TableContainer>
  )
}
