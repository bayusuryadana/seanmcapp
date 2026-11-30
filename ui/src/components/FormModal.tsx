import { Box, Button, Modal } from "@mui/material"
import { ModalHeader } from "./ModalHeader"
import { FormEvent, ReactNode } from "react"
import { modalBodySx, modalStyle } from "../utils/constant"

interface FormModalProps {
  open: boolean
  title: string
  submitLabel: string
  submitDisabled?: boolean
  onClose: () => void
  onSubmit: (event: FormEvent<HTMLFormElement>) => void
  // When given, a Delete button is shown under the submit button.
  onDelete?: () => void
  children: ReactNode
}

// Shared shell for the create/edit/delete dialogs: modal box, title, form and submit button.
export const FormModal = ({ open, title, submitLabel, submitDisabled = false, onClose, onSubmit, onDelete, children }: FormModalProps) => (
  <Modal open={open} onClose={onClose} aria-label={title}>
    <Box sx={modalStyle}>
      <ModalHeader title={title} onClose={onClose} />
      <Box component="form" onSubmit={onSubmit} sx={modalBodySx}>
        {children}
        <Button type="submit" fullWidth variant="contained" disabled={submitDisabled} sx={{ mt: 3, mb: 2 }}>
          {submitLabel}
        </Button>
        {onDelete && (
          <Button fullWidth color="error" variant="outlined" onClick={onDelete} sx={{ mb: 1 }}>
            Delete
          </Button>
        )}
      </Box>
    </Box>
  </Modal>
)

