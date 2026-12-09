import { useState, type ChangeEvent } from 'react'
import { Alert, Box, Button, Checkbox, Chip, Dialog, DialogContent, DialogTitle, IconButton, Stack, Table, TableBody, TableCell, TableHead, TableRow, Typography } from '@mui/material'
import CloseIcon from '@mui/icons-material/Close'
import UploadFileIcon from '@mui/icons-material/UploadFile'
import { useSend } from '../../useApi'
import { api, type ImportAction, type ImportPreview, type ImportResult, type ImportRow } from '../../api'

const ACTIONS: Record<ImportAction, { label: string; color: 'success' | 'warning' | 'error' | 'info' }> = {
  update: { label: 'Update', color: 'info' },
  update_fair: { label: 'Update fair price only', color: 'info' },
  insert: { label: 'Insert', color: 'success' },
  consider_sell: { label: 'Consider to sell', color: 'warning' },
  remove: { label: 'Remove', color: 'error' },
}

const price = (value: number) => value.toLocaleString('en-US')

interface Props { onClose: () => void }

// Upload the quarterly PDF, review the planned changes, then apply the ticked rows.
export const ImportDialog = ({ onClose }: Props) => {
  const previewFile = useSend((form: FormData) => api.post<ImportPreview>('/api/stocks/import/preview', form))
  const applyRows = useSend((body: { rows: unknown[] }) => api.post<ImportResult>('/api/stocks/import', body), '/api/stocks')
  const [rows, setRows] = useState<ImportRow[]>([])
  const [skipped, setSkipped] = useState(0)
  const [selected, setSelected] = useState(new Set<string>())
  const [error, setError] = useState('')
  const [result, setResult] = useState<ImportResult>()
  const [loading, setLoading] = useState(false)

  // Runs a request; its error message (from the API) is shown in the dialog.
  const run = async (action: () => Promise<void>) => {
    setLoading(true)
    setError('')
    try {
      await action()
    } catch (e) {
      setError((e as Error).message)
    } finally {
      setLoading(false)
    }
  }

  const upload = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (!file) return
    const form = new FormData()
    form.append('file', file)
    setResult(undefined)
    run(async () => {
      const preview = await previewFile.mutateAsync(form)
      setRows(preview.rows)
      setSkipped(preview.skipped)
      // Rows with a warning are not ticked by default.
      setSelected(new Set(preview.rows.filter((r) => !r.warning).map((r) => r.name)))
    })
  }

  const toggle = (name: string) => setSelected((current) => { const next = new Set(current); if (!next.delete(name)) next.add(name); return next })
  const all = rows.length > 0 && selected.size === rows.length
  const chosen = rows.filter((r) => selected.has(r.name))
  const removals = chosen.filter((r) => r.action === 'remove').length

  const apply = () => run(async () => {
    const body = { rows: chosen.map((r) => ({ name: r.name, action: r.action, best_price: r.new_best, fair_price: r.new_fair })) }
    setResult(await applyRows.mutateAsync(body))
    setRows([])
  })

  return (
    <Dialog open onClose={onClose} fullWidth maxWidth="md" aria-label="Import">
      <DialogTitle sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderBottom: 1, borderColor: 'divider', py: 1.5 }}>
        Import
        <IconButton aria-label="close" onClick={onClose} size="small" edge="end"><CloseIcon /></IconButton>
      </DialogTitle>
      <DialogContent sx={{ mt: 2 }}>
        <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
          Upload the quarterly PDF and review the changes before applying. The file is not stored. Prices are refreshed for updated and inserted stocks.
        </Typography>
        {error && <Alert severity="error" sx={{ mb: 2 }}>{error}</Alert>}
        {result && <Alert severity="success" sx={{ mb: 2 }}>Done: {result.updated} updated, {result.inserted} inserted, {result.removed} removed, {result.flagged} marked to sell.</Alert>}

        {rows.length === 0 ? (
          <>
            <Button component="label" variant="outlined" startIcon={<UploadFileIcon />} disabled={loading}>
              {loading ? 'Reading...' : result ? 'Upload another PDF' : 'Choose PDF'}
              <input hidden type="file" accept="application/pdf,.pdf" aria-label="PDF file" onChange={upload} />
            </Button>
            <Button fullWidth onClick={onClose} sx={{ mt: 2 }}>Close</Button>
          </>
        ) : (
          <>
            <Box sx={{ overflow: 'auto', maxHeight: '50dvh' }}>
              <Table size="small" stickyHeader>
                <TableHead>
                  <TableRow>
                    <TableCell padding="checkbox">
                      <Checkbox size="small" checked={all} indeterminate={selected.size > 0 && !all} onChange={() => setSelected(all ? new Set() : new Set(rows.map((r) => r.name)))} inputProps={{ 'aria-label': 'Select all' }} />
                    </TableCell>
                    <TableCell>Stock</TableCell><TableCell>Action</TableCell><TableCell align="right">Best</TableCell><TableCell align="right">Fair</TableCell>
                  </TableRow>
                </TableHead>
                <TableBody>
                  {rows.map((r) => {
                    const action = ACTIONS[r.action]
                    const changes = r.action !== 'consider_sell' && r.action !== 'remove'
                    return (
                      <TableRow key={r.name} selected={selected.has(r.name)}>
                        <TableCell padding="checkbox"><Checkbox size="small" checked={selected.has(r.name)} onChange={() => toggle(r.name)} inputProps={{ 'aria-label': `Apply ${r.name}` }} /></TableCell>
                        <TableCell>
                          <b>{r.name}</b> <Typography component="span" variant="caption" color="text.secondary">{r.owned ? 'owned' : 'wishlist'}</Typography>
                          {r.warning && <Typography variant="caption" color="error" display="block">{r.warning}</Typography>}
                        </TableCell>
                        <TableCell><Chip size="small" color={action.color} label={action.label} /></TableCell>
                        <TableCell align="right">{changes ? `${price(r.old_best)} → ${price(r.new_best)}` : '-'}</TableCell>
                        <TableCell align="right">{changes ? `${price(r.old_fair)} → ${price(r.new_fair)}` : '-'}</TableCell>
                      </TableRow>
                    )
                  })}
                </TableBody>
              </Table>
            </Box>
            <Typography variant="caption" color="text.secondary" display="block" sx={{ mt: 1 }}>{skipped} stock(s) in the PDF were skipped (new and rated A, or no best price).</Typography>
            {removals > 0 && <Alert severity="warning" sx={{ mt: 1 }}>{removals} stock(s) will be removed. This can't be undone.</Alert>}
            <Stack direction="row" spacing={1} sx={{ mt: 2 }}>
              <Button fullWidth variant="contained" disabled={loading || chosen.length === 0} onClick={apply}>
                {loading ? 'Applying...' : removals > 0 ? `Apply (${removals} removals)` : 'Apply'}
              </Button>
              <Button fullWidth onClick={onClose}>Cancel</Button>
            </Stack>
          </>
        )}
      </DialogContent>
    </Dialog>
  )
}
