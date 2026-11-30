import { Box, Typography } from "@mui/material"

// "sean" in white, "mcrayz" in the accent gradient, with a small spark.
export const Logo = ({ size = 'large' }: { size?: 'large' | 'small' }) => (
  <Box component="span" aria-label="seanmcrayz" role="img" sx={{ display: 'inline-flex', alignItems: 'center', gap: 0.5 }}>
    <Typography
      component="span"
      aria-hidden
      sx={{ fontSize: size === 'large' ? { xs: '2.6rem', sm: '4rem' } : '1.5rem', fontWeight: 300, letterSpacing: '-0.03em', color: '#fff', lineHeight: 1 }}
    >
      sean
    </Typography>
    <Typography
      component="span"
      aria-hidden
      sx={{
        fontSize: size === 'large' ? { xs: '2.6rem', sm: '4rem' } : '1.5rem',
        fontWeight: 800,
        letterSpacing: '-0.03em',
        lineHeight: 1,
        background: 'linear-gradient(90deg, #7c4dff, #29b6f6 60%, #69f0ae)',
        WebkitBackgroundClip: 'text',
        WebkitTextFillColor: 'transparent',
        backgroundClip: 'text',
      }}
    >
      mcrayz
    </Typography>
    <Box component="svg" aria-hidden viewBox="0 0 24 24" sx={{ width: size === 'large' ? { xs: 16, sm: 24 } : 12, height: size === 'large' ? { xs: 16, sm: 24 } : 12, alignSelf: 'flex-start', fill: '#69f0ae' }}>
      <path d="M12 0l2.6 9.4L24 12l-9.4 2.6L12 24l-2.6-9.4L0 12l9.4-2.6z" />
    </Box>
  </Box>
)
