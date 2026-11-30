import { Alert, Box, Button, Checkbox, Chip, Modal, Stack, Table, TableBody, TableCell, TableHead, TableRow, Typography } from "@mui/material"
import UploadFileIcon from "@mui/icons-material/UploadFile"
import { ModalHeader } from "./ModalHeader.tsx"
import axios from "axios"
import { ChangeEvent, useState } from "react"
import { api } from "../utils/api.ts"
import { modalBodySx, modalStyle } from "../utils/constant.ts"
import { ImportAction, ImportPreview, ImportResult, ImportRow } from "../utils/model.ts"

interface Props {
  open: boolean
  onClose: () => void
  onSuccess: () => void
}

const ACTION_LABEL: Record<ImportAction, { label: string; color: 'default' | 'success' | 'warning' | 'error' | 'info' }> = {
  update: { label: 'Update', color: 'info' },
  update_fair: { label: 'Update fair price only', color: 'info' },
  insert: { label: 'Insert', color: 'success' },
  consider_sell: { label: 'Consider to sell', color: 'warning' },
  remove: { label: 'Remove', color: 'error' },
}

const price = (value: number) => value.toLocaleString('en-US')

// An unreadable PDF or a refused import comes back as a message from the API.
const errorText = (error: unknown, fallback: string) =>
  axios.isAxiosError(error) && typeof error.response?.data?.error === 'string' ? error.response.data.error : fallback

export const StockImportModal = ({ open, onClose, onSuccess }: Props) => {
  const [rows, setRows] = useState<ImportRow[]>([])
  const [skipped, setSkipped] = useState(0)
  const [selected, setSelected] = useState<Set<string>>(new Set())
  const [error, setError] = useState('')
  const [result, setResult] = useState<ImportResult | null>(null)
  const [loading, setLoading] = useState(false)

  const reset = () => {
    setRows([])
    setSkipped(0)
    setSelected(new Set())
    setError('')
    setResult(null)
  }

  const close = () => {
    reset()
    onClose()
  }

  const upload = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (!file) {
      return
    }
    reset()
    setLoading(true)
    const form = new FormData()
    form.append('file', file)
    api.post('/api/stock/import/preview', form)
      .then((response) => {
        const preview: ImportPreview = response.data.data
        setRows(preview.rows ?? [])
        setSkipped(preview.skipped)
        // Rows with a warning are not ticked by default.
        setSelected(new Set((preview.rows ?? []).filter((row) => !row.warning).map((row) => row.name)))
      })
      .catch((e) => setError(errorText(e, 'Failed to read the PDF!')))
      .finally(() => setLoading(false))
  }

  const toggle = (name: string) =>
    setSelected((current) => {
      const next = new Set(current)
      if (!next.delete(name)) {
        next.add(name)
      }
      return next
    })

  const allSelected = rows.length > 0 && selected.size === rows.length
  const toggleAll = () => setSelected(allSelected ? new Set() : new Set(rows.map((row) => row.name)))

  const chosen = rows.filter((row) => selected.has(row.name))
  const removals = chosen.filter((row) => row.action === 'remove').length

  const apply = () => {
    setLoading(true)
    setError('')
    api.post('/api/stock/import/apply', {
      rows: chosen.map((row) => ({ name: row.name, action: row.action, best_price: row.new_best, fair_price: row.new_fair })),
    })
      .then((response) => {
        setResult(response.data.data)
        setRows([])
        onSuccess()
      })
      .catch((e) => setError(errorText(e, 'Failed to apply the import!')))
      .finally(() => setLoading(false))
  }

  return (
    <Modal open={open} onClose={close} aria-label="Import">
      <Box sx={{ ...modalStyle, width: { xs: 'calc(100% - 32px)', md: 760 } }}>
        <ModalHeader title="Import" onClose={close} />
        <Box sx={modalBodySx}>
        <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
          Upload the quarterly PDF and review the changes before applying. The file is not stored. Prices are refreshed for updated and inserted stocks.
        </Typography>

        {error && <Alert severity="error" sx={{ mb: 2 }}>{error}</Alert>}
        {result && (
          <Alert severity="success" sx={{ mb: 2 }}>
            Done: {result.updated} updated, {result.inserted} inserted, {result.removed} removed, {result.flagged} marked to sell.
          </Alert>
        )}

        {rows.length === 0 && (
          <Button component="label" variant="outlined" startIcon={<UploadFileIcon />} disabled={loading}>
            {loading ? 'Reading...' : result ? 'Upload another PDF' : 'Choose PDF'}
            <input hidden type="file" accept="application/pdf,.pdf" aria-label="PDF file" onChange={upload} />
          </Button>
        )}

        {rows.length > 0 && (
          <>
            <Box sx={{ overflow: 'auto', maxHeight: '50dvh' }}>
              <Table size="small" stickyHeader>
                <TableHead>
                  <TableRow>
                    <TableCell padding="checkbox">
                      <Checkbox
                        size="small"
                        checked={allSelected}
                        indeterminate={selected.size > 0 && !allSelected}
                        onChange={toggleAll}
                        inputProps={{ 'aria-label': 'Select all' }}
                      />
                    </TableCell>
                    <TableCell>Stock</TableCell>
                    <TableCell>Action</TableCell>
                    <TableCell align="right">Best</TableCell>
                    <TableCell align="right">Fair</TableCell>
                  </TableRow>
                </TableHead>
                <TableBody>
                  {rows.map((row) => {
                    const style = ACTION_LABEL[row.action]
                    const changes = row.action !== 'consider_sell' && row.action !== 'remove'
                    return (
                      <TableRow key={row.name} selected={selected.has(row.name)}>
                        <TableCell padding="checkbox">
                          <Checkbox size="small" checked={selected.has(row.name)} onChange={() => toggle(row.name)} inputProps={{ 'aria-label': `Apply ${row.name}` }} />
                        </TableCell>
                        <TableCell>
                          <b>{row.name}</b> <Typography component="span" variant="caption" color="text.secondary">{row.owned ? 'owned' : 'wishlist'}</Typography>
                          {row.warning && <Typography variant="caption" color="error" display="block">{row.warning}</Typography>}
                        </TableCell>
                        <TableCell><Chip size="small" color={style.color} label={style.label} /></TableCell>
                        <TableCell align="right">{changes ? `${price(row.old_best)} → ${price(row.new_best)}` : '-'}</TableCell>
                        <TableCell align="right">{changes ? `${price(row.old_fair)} → ${price(row.new_fair)}` : '-'}</TableCell>
                      </TableRow>
                    )
                  })}
                </TableBody>
              </Table>
            </Box>
            <Typography variant="caption" color="text.secondary" display="block" sx={{ mt: 1 }}>
              {skipped} stock(s) in the PDF were skipped (new and rated A, or no best price).
            </Typography>
            {removals > 0 && <Alert severity="warning" sx={{ mt: 1 }}>{removals} stock(s) will be removed. This can't be undone.</Alert>}
            <Stack direction="row" spacing={1} sx={{ mt: 2 }}>
              <Button fullWidth variant="contained" disabled={loading || chosen.length === 0} onClick={apply}>
                {loading ? 'Applying...' : removals > 0 ? `Apply (${removals} removals)` : 'Apply'}
              </Button>
              <Button fullWidth onClick={close}>Cancel</Button>
            </Stack>
          </>
        )}

        {rows.length === 0 && <Button fullWidth onClick={close} sx={{ mt: 2 }}>Close</Button>}
        </Box>
      </Box>
    </Modal>
  )
}
