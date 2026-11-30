import { Title } from './Title';
import { WalletDetail, WalletPlanned } from '../utils/model';
import AddIcon from '@mui/icons-material/Add';
import CheckCircleIcon from '@mui/icons-material/CheckCircle';
import PlaylistAddIcon from '@mui/icons-material/PlaylistAdd';
import { Chip, IconButton, TableRow, TableHead, TableCell, TableBody, Table, Button, Popover, Box, TextField, Typography, TableContainer, Tooltip } from '@mui/material';
import ArrowLeftIcon from '@mui/icons-material/ArrowLeft';
import ArrowRightIcon from '@mui/icons-material/ArrowRight';
import { FormEvent, Fragment, useState } from 'react';
import { CellTypography } from './CellTypography';
import { AppAlert } from './AppAlert';
import { useAlert } from '../hooks/useAlert';
import { isValidYearMonth, shiftYearMonth, yearMonthTitle } from '../utils/date';
import { compactTableStyle, tableContainerStyle } from '../utils/constant';
import { clickableRow } from '../utils/table';

// Compact action buttons, visibly smaller than the month pill.
const actionButtonSx = {
  minWidth: 0,
  height: 26,
  px: 1,
  fontSize: '0.7rem',
  '& .MuiButton-startIcon': { mr: { xs: 0, sm: 0.5 }, ml: 0 },
  '& .MuiButton-startIcon > svg': { fontSize: '1rem' },
} as const

interface DetailProps {
  date: string
  rows: WalletDetail[]
  planned: WalletPlanned
  editHandler: (row: WalletDetail) => void
  createHandler: () => void
  updateDashboard: (date: string) => void
  applyTemplateHandler: () => void
}

interface CurrencyTableProps {
  currency: 'SGD' | 'IDR'
  rows: WalletDetail[]
  balance: string
  editHandler: (row: WalletDetail) => void
}

const CurrencyTable = (props: CurrencyTableProps) => (
  <Fragment>
    <Typography variant="subtitle2" sx={{ mt: 2, px: 1, fontWeight: 'bold' }}>{props.currency}</Typography>
    <TableContainer sx={tableContainerStyle}>
      <Table size="small" sx={compactTableStyle}>
        <TableHead>
          <TableRow>
            <TableCell>Name</TableCell>
            <TableCell>Category</TableCell>
            <TableCell align="right">Amount</TableCell>
          </TableRow>
        </TableHead>
        <TableBody>
          {props.rows.length === 0 && (
            <TableRow>
              <TableCell colSpan={3}>
                <Typography variant="body2" color="text.secondary">No {props.currency} entries</Typography>
              </TableCell>
            </TableRow>
          )}
          {props.rows.map((row) => (
            <TableRow key={row.id} {...clickableRow(() => props.editHandler(row))}>
              <TableCell>
                <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.75 }}>
                  {row.done && <CheckCircleIcon aria-label="done" color="success" sx={{ fontSize: '1rem' }} />}
                  <CellTypography done={row.done}>{row.name}</CellTypography>
                </Box>
              </TableCell>
              <TableCell>
                <Chip size="small" variant="outlined" label={row.category} sx={{ height: 22, fontSize: '0.7rem', color: row.done ? 'text.secondary' : 'text.primary' }} />
              </TableCell>
              <TableCell align="right"><CellTypography done={row.done}>{row.amount.toLocaleString()}</CellTypography></TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </TableContainer>
    <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mt: 1, px: 2, py: 1, borderRadius: 2, bgcolor: 'rgba(130,177,255,0.10)', border: 1, borderColor: 'rgba(130,177,255,0.25)' }}>
      <Typography variant="caption" color="text.secondary" sx={{ fontSize: { xs: '0.7rem', sm: '0.75rem' } }}>Cash balance end of month</Typography>
      <Typography sx={{ fontWeight: 700, fontSize: { xs: '0.9rem', sm: '1rem' } }}>{props.balance}</Typography>
    </Box>
  </Fragment>
)

export const Detail = (props: DetailProps) => {
  const sgdRows = props.rows.filter((row) => row.currency === 'SGD')
  const idrRows = props.rows.filter((row) => row.currency === 'IDR')

  const [anchorEl, setAnchorEl] = useState<HTMLButtonElement | null>(null);
  const { alert, showError, clearAlert } = useAlert()

  const handleClick = (event: React.MouseEvent<HTMLButtonElement>) => {
    setAnchorEl(event.currentTarget);
  };

  const handleClose = () => {
    setAnchorEl(null);
  };

  const open = Boolean(anchorEl);
  const id = open ? 'simple-popover' : undefined;

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const input = data.get('dateInput')?.toString() ?? ""
    if (!isValidYearMonth(input)) {
      showError('Salah format goblok!')
    } else {
      props.updateDashboard(input)
      clearAlert()
      handleClose()
    }
  }

  return (
    <Fragment>
      {/* Title | month pill | actions. The outer columns are equal, so the pill is centred. */}
      <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr auto', sm: '1fr auto 1fr' }, alignItems: 'center', gap: 1 }}>
        <Box><Title>Detail</Title></Box>
        <Box sx={{ display: 'flex', alignItems: 'center', border: 1, borderColor: 'divider', borderRadius: 999, order: { xs: 3, sm: 0 }, gridColumn: { xs: '1 / -1', sm: 'auto' }, justifySelf: 'center' }}>
          <IconButton color='primary' size='small' onClick={() => props.updateDashboard(shiftYearMonth(props.date, -1))}>
            <ArrowLeftIcon />
          </IconButton>
          <Button aria-describedby={id} color="inherit" sx={{ fontWeight: 700, borderRadius: 999, px: 2 }} onClick={handleClick}>
            {yearMonthTitle(props.date)}
          </Button>
          <Popover
            id={id}
            open={open}
            anchorEl={anchorEl}
            onClose={handleClose}
            anchorOrigin={{
              vertical: 'bottom',
              horizontal: 'left',
            }}
          >
            <Box component="form" onSubmit={handleSubmit} noValidate sx={{ mt: 1, p: 2 }}>
              <AppAlert alert={alert} />
              <TextField margin="normal" required fullWidth name="dateInput" label="Which month you want?" type="number" id="dateInput"/>
              <Button type="submit" fullWidth variant="contained" sx={{ mt: 3, mb: 2 }}>
                GO!
              </Button>
            </Box> 
          </Popover>
          <IconButton color='primary' size='small' onClick={() => props.updateDashboard(shiftYearMonth(props.date, 1))}>
            <ArrowRightIcon />
          </IconButton>
        </Box>
        <Box sx={{ display: 'flex', gap: 1, justifySelf: 'end' }}>
          <Button
            variant="contained"
            size="small"
            aria-label="add wallet detail"
            startIcon={<AddIcon />}
            onClick={props.createHandler}
            sx={actionButtonSx}
          >
            <Box component="span" sx={{ display: { xs: 'none', sm: 'inline' } }}>Add</Box>
          </Button>
          <Tooltip title="Add template entries to this month">
            <Button
              variant="outlined"
              size="small"
              aria-label="add template"
              startIcon={<PlaylistAddIcon />}
              onClick={props.applyTemplateHandler}
              sx={actionButtonSx}
            >
              <Box component="span" sx={{ display: { xs: 'none', sm: 'inline' } }}>Template</Box>
            </Button>
          </Tooltip>
        </Box>
      </Box>
      <CurrencyTable
        currency="SGD"
        rows={sgdRows}
        balance={`S$ ${props.planned.sgd.toLocaleString()}`}
        editHandler={props.editHandler}
      />
      <CurrencyTable
        currency="IDR"
        rows={idrRows}
        balance={`Rp. ${props.planned.idr.toLocaleString()}`}
        editHandler={props.editHandler}
      />
    </Fragment>
  );
}
