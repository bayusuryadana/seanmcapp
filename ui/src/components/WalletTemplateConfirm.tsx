import { Alert } from "@mui/material"
import { FormEvent } from "react"
import { FormModal } from "./FormModal.tsx"
import { yearMonthTitle } from "../utils/date.ts"

interface Props {
  open: boolean
  date: string
  loading: boolean
  onClose: () => void
  onConfirm: () => void
}

export const WalletTemplateConfirm = (props: Props) => {
  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    props.onConfirm()
  }

  return (
    <FormModal
      open={props.open}
      title="Add Template"
      submitLabel={props.loading ? 'Adding...' : 'Add'}
      submitDisabled={props.loading}
      onClose={props.onClose}
      onSubmit={handleSubmit}
    >
      <Alert severity="info">
        Add template entries to <b>{yearMonthTitle(props.date)}</b>? Entries that already exist will be skipped.
      </Alert>
    </FormModal>
  )
}
