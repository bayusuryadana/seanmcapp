import { Title } from './Title';
import { WalletDetail, WalletPlanned } from '../utils/model';
import AddIcon from '@mui/icons-material/Add';
import PlaylistAddIcon from '@mui/icons-material/PlaylistAdd';
import { Grid, IconButton, TableRow, TableHead, TableCell, TableBody, Table, Button, Popover, Box, TextField, Typography, TableContainer, Tooltip } from '@mui/material';
import ArrowLeftIcon from '@mui/icons-material/ArrowLeft';
import ArrowRightIcon from '@mui/icons-material/ArrowRight';
import { FormEvent, Fragment, useState } from 'react';
import { CellTypography } from './CellTypography';
import { AppAlert } from './AppAlert';
import { RowActions } from './RowActions';
import { useAlert } from '../hooks/useAlert';
import { isValidYearMonth, shiftYearMonth, yearMonthTitle } from '../utils/date';
import { compactTableStyle, tableContainerStyle } from '../utils/constant';

interface DetailProps {
  date: string
  rows: WalletDetail[]
  planned: WalletPlanned
  editHandler: (row: WalletDetail) => void
  deleteHandler: (row: WalletDetail) => void
  createHandler: () => void
  updateDashboard: (date: string) => void
  applyTemplateHandler: () => void
}

interface CurrencyTableProps {
  currency: 'SGD' | 'IDR'
  rows: WalletDetail[]
  balance: string
  editHandler: (row: WalletDetail) => void
  deleteHandler: (row: WalletDetail) => void
  // Only the first table shows the add button; the modal lets you pick the currency.
  createHandler?: () => void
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
            <TableCell align="right">
              {props.createHandler && (
                <IconButton color='primary' size='small' aria-label="add wallet detail" onClick={props.createHandler}><AddIcon /></IconButton>
              )}
            </TableCell>
          </TableRow>
        </TableHead>
        <TableBody>
          {props.rows.length === 0 && (
            <TableRow>
              <TableCell colSpan={4}>
                <Typography variant="body2" color="text.secondary">No {props.currency} entries</Typography>
              </TableCell>
            </TableRow>
          )}
          {props.rows.map((row) => (
            <TableRow key={row.id}>
              <TableCell><CellTypography done={row.done}>{row.name}</CellTypography></TableCell>
              <TableCell><CellTypography done={row.done}>{row.category}</CellTypography></TableCell>
              <TableCell align="right"><CellTypography done={row.done}>{row.amount.toLocaleString()}</CellTypography></TableCell>
              <RowActions onEdit={() => props.editHandler(row)} onDelete={() => props.deleteHandler(row)} />
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </TableContainer>
    <Typography sx={{ p: 2, fontSize: { xs: "0.75rem", sm: "0.875rem" } }}>
      Cash balance end of month: <b>{props.balance}</b>
    </Typography>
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
      <Grid container alignItems="center" sx={{ position: 'relative' }}>
        <Grid item sx={{ position: 'absolute', left: 0 }}>
          <Title>Detail</Title>
        </Grid>
        <Grid item sx={{ mx: 'auto' }}>
          <IconButton color='primary' size='medium' sx={{display: 'inline'}} onClick={() => props.updateDashboard(shiftYearMonth(props.date, -1))}>
            <ArrowLeftIcon />
          </IconButton>
          <Button aria-describedby={id} variant="contained" onClick={handleClick}>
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
          <IconButton color='primary' size='medium' sx={{display: 'inline'}} onClick={() => props.updateDashboard(shiftYearMonth(props.date, 1))}>
            <ArrowRightIcon />
          </IconButton>
        </Grid>
        <Grid item sx={{ position: 'absolute', right: 0 }}>
          <Tooltip title="Add template entries to this month">
            <Button
              variant="outlined"
              size="small"
              aria-label="add template"
              startIcon={<PlaylistAddIcon />}
              onClick={props.applyTemplateHandler}
              sx={{ minWidth: 0, '& .MuiButton-startIcon': { mr: { xs: 0, sm: 1 }, ml: { xs: 0, sm: -0.5 } } }}
            >
              <Box component="span" sx={{ display: { xs: 'none', sm: 'inline' } }}>Template</Box>
            </Button>
          </Tooltip>
        </Grid>
      </Grid>
      <CurrencyTable
        currency="SGD"
        rows={sgdRows}
        balance={`S$ ${props.planned.sgd.toLocaleString()}`}
        editHandler={props.editHandler}
        deleteHandler={props.deleteHandler}
        createHandler={props.createHandler}
      />
      <CurrencyTable
        currency="IDR"
        rows={idrRows}
        balance={`Rp. ${props.planned.idr.toLocaleString()}`}
        editHandler={props.editHandler}
        deleteHandler={props.deleteHandler}
      />
    </Fragment>
  );
}
