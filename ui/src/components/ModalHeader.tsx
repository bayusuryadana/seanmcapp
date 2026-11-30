import { Box, IconButton, Typography } from "@mui/material"
import CloseIcon from "@mui/icons-material/Close"

interface ModalHeaderProps {
  title: string
  onClose: () => void
}

// Fixed header of the dialogs: title on the left, close button on the right, divider below.
export const ModalHeader = ({ title, onClose }: ModalHeaderProps) => (
  <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 1, px: 3, py: 1.5, borderBottom: 1, borderColor: 'divider', flexShrink: 0 }}>
    <Typography variant="h6" component="h2" noWrap>{title}</Typography>
    <IconButton aria-label="close" onClick={onClose} size="small" edge="end">
      <CloseIcon />
    </IconButton>
  </Box>
)
