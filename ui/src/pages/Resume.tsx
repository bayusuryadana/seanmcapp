import { Link as RouterLink } from "react-router-dom"
import { Box, Button, Typography } from "@mui/material"
import ArrowBackIcon from "@mui/icons-material/ArrowBack"

// Placeholder until the resume is ready.
export const Resume = () => (
  <Box component="main" sx={{ minHeight: '100dvh', display: 'grid', placeItems: 'center', textAlign: 'center', p: 3 }}>
    <Box>
      <Typography component="h1" variant="h4" sx={{ fontWeight: 600, mb: 1 }}>Resume</Typography>
      <Typography color="text.secondary" sx={{ mb: 3 }}>Coming soon.</Typography>
      <Button component={RouterLink} to="/" startIcon={<ArrowBackIcon />}>Back to home</Button>
    </Box>
  </Box>
)
