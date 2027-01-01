import { useState, type FormEvent, type ReactNode } from 'react'
import { Alert, Box, Button, Checkbox, Dialog, DialogContent, DialogTitle, FormControlLabel, IconButton, InputLabel, MenuItem, Select, Switch, TextField } from '@mui/material'
import CloseIcon from '@mui/icons-material/Close'

export type Values = Record<string, string | number | boolean | null | undefined>

export interface Field {
  name: string
  label: string
  type?: 'text' | 'number' | 'date' | 'select' | 'switch' | 'check'
  // Plain strings, or a stored value with a different label.
  options?: (string | { value: string; label: string })[]
  // Half width (two fields per row).
  half?: boolean
  disabled?: boolean
  helper?: string
  show?: (values: Values) => boolean
  inputProps?: Record<string, unknown>
}

interface Props {
  title: string
  fields: Field[]
  initial: Values
  onClose: () => void
  // Rejects with an Error whose message is shown in the dialog.
  onSubmit: (values: Values) => Promise<unknown>
  // Asks for confirmation, then deletes.
  onDelete?: () => Promise<unknown>
  submitLabel?: string
  // Returns an error message, or nothing when the values are fine.
  validate?: (values: Values) => string | undefined
  // Derives other values after a change (e.g. the account from the currency).
  derive?: (values: Values) => Values
  footer?: (values: Values) => ReactNode
  children?: ReactNode
}

// One dialog for every create/edit form: the fields come from a config. Mount it to open, unmount to close.
export const FormDialog = ({ title, fields, initial, onClose, onSubmit, onDelete, submitLabel = 'Submit', validate, derive, footer, children }: Props) => {
  const [values, setValues] = useState(initial)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  const set = (name: string, value: Values[string]) => setValues((v) => { const next = { ...v, [name]: value }; return derive ? derive(next) : next })

  const run = async (action: () => Promise<unknown>) => {
    setBusy(true)
    try {
      await action()
    } catch (e) {
      setError((e as Error).message)
      setBusy(false)
    }
  }

  const submit = (event: FormEvent) => {
    event.preventDefault()
    const problem = validate?.(values)
    if (problem) return setError(problem)
    run(() => onSubmit(values))
  }

  const remove = () => window.confirm(`Delete this entry?`) && run(onDelete!)

  const render = (field: Field) => {
    const value = values[field.name]
    if (field.type === 'switch' || field.type === 'check') {
      const Control = field.type === 'switch' ? Switch : Checkbox
      return <FormControlLabel label={field.label} control={<Control color="secondary" name={field.name} checked={Boolean(value)} onChange={(e) => set(field.name, e.target.checked)} />} />
    }
    if (field.type === 'select') {
      return (
        <>
          <InputLabel id={`${field.name}-label`}>{field.label}</InputLabel>
          <Select required fullWidth variant="standard" labelId={`${field.name}-label`} name={field.name} value={value ?? ''} onChange={(e) => set(field.name, e.target.value)}>
            {field.options!.map((o) => { const { value, label } = typeof o === 'string' ? { value: o, label: o } : o; return <MenuItem key={value} value={value}>{label}</MenuItem> })}
          </Select>
        </>
      )
    }
    return (
      <>
        <InputLabel htmlFor={field.name}>{field.label}</InputLabel>
        <TextField
          required fullWidth variant="standard" id={field.name} name={field.name} type={field.type ?? 'text'}
          value={value ?? ''} disabled={field.disabled} helperText={field.helper} inputProps={field.inputProps}
          onChange={(e) => set(field.name, field.type === 'number' ? (e.target.value === '' ? undefined : Number(e.target.value)) : e.target.value)}
        />
      </>
    )
  }

  return (
    <Dialog open onClose={onClose} fullWidth maxWidth="xs" aria-label={title}>
      <DialogTitle sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderBottom: 1, borderColor: 'divider', py: 1.5 }}>
        {title}
        <IconButton aria-label="close" onClick={onClose} size="small" edge="end"><CloseIcon /></IconButton>
      </DialogTitle>
      <DialogContent sx={{ mt: 2 }}>
        <Box component="form" onSubmit={submit} noValidate>
          {error && <Alert severity="error" sx={{ mb: 1 }}>{error}</Alert>}
          {children}
          <Box sx={{ display: 'grid', gridTemplateColumns: '1fr 1fr', columnGap: 1, rowGap: 1 }}>
            {fields.filter((f) => f.show?.(values) ?? true).map((f) => (
              <Box key={f.name} sx={{ gridColumn: f.half ? 'span 1' : 'span 2' }}>{render(f)}</Box>
            ))}
          </Box>
          {footer?.(values)}
          <Button type="submit" fullWidth variant="contained" disabled={busy} sx={{ mt: 3, mb: 1 }}>{submitLabel}</Button>
          {onDelete && <Button fullWidth color="error" variant="outlined" disabled={busy} onClick={remove}>Delete</Button>}
        </Box>
      </DialogContent>
    </Dialog>
  )
}
