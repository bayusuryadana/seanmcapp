import { useNavigate } from "react-router-dom";
import { Box, Container, Grid } from "@mui/material";
import { Logo } from "./components/Logo.tsx";
import { AppTile } from "./components/AppTile.tsx";
import { APPS } from "./utils/apps.ts";

const blob = (color: string, sx: object) => ({
  position: 'absolute' as const,
  width: { xs: 260, sm: 420 },
  height: { xs: 260, sm: 420 },
  borderRadius: '50%',
  background: color,
  filter: 'blur(110px)',
  opacity: 0.45,
  pointerEvents: 'none' as const,
  ...sx,
})

export const Home = () => {
  const navigate = useNavigate()

  return (
    <Box
      component="main"
      sx={{
        position: 'relative',
        overflow: 'hidden',
        minHeight: '100dvh',
        display: 'flex',
        alignItems: 'center',
        background: 'linear-gradient(160deg, #0b1020 0%, #151a3d 55%, #1d1650 100%)',
        py: 6,
      }}
    >
      <Box aria-hidden sx={blob('#5e35b1', { top: -120, left: -100 })} />
      <Box aria-hidden sx={blob('#0288d1', { bottom: -140, right: -100 })} />
      <Container maxWidth="md" sx={{ position: 'relative' }}>
        <Box component="h1" sx={{ m: 0, mb: { xs: 5, sm: 8 }, textAlign: 'center' }}>
          <Logo />
        </Box>
        <Grid container spacing={{ xs: 1.5, sm: 3 }}>
          {APPS.map((app, index) => (
            <Grid item xs={6} sm={4} md={3} key={app.title}>
              <AppTile app={app} index={index} onOpen={navigate} />
            </Grid>
          ))}
        </Grid>
      </Container>
    </Box>
  )
}
