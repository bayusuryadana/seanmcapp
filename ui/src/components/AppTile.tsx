import { Box, Chip, Typography } from "@mui/material"
import LockOutlinedIcon from "@mui/icons-material/LockOutlined"
import { AppEntry } from "../utils/apps.ts"

interface AppTileProps {
  app: AppEntry
  onOpen: (path: string) => void
  // Position in the grid, used to stagger the entrance animation.
  index?: number
}

export const AppTile = ({ app, onOpen, index = 0 }: AppTileProps) => {
  const Icon = app.icon
  const disabled = app.soon || !app.path

  return (
    <Box
      component="button"
      type="button"
      disabled={disabled}
      aria-label={app.title}
      onClick={() => app.path && onOpen(app.path)}
      sx={{
        position: 'relative',
        width: '100%',
        height: '100%',
        textAlign: 'left',
        font: 'inherit',
        color: '#fff',
        cursor: disabled ? 'default' : 'pointer',
        opacity: disabled ? 0.55 : 1,
        p: { xs: 2, sm: 3 },
        borderRadius: 4,
        border: '1px solid rgba(255,255,255,0.12)',
        background: 'rgba(255,255,255,0.06)',
        backdropFilter: 'blur(12px)',
        transition: 'transform .2s ease, box-shadow .2s ease, border-color .2s ease',
        animation: 'tile-in .5s ease both',
        animationDelay: `${index * 80}ms`,
        '@keyframes tile-in': { from: { opacity: 0, transform: 'translateY(16px)' }, to: { opacity: disabled ? 0.55 : 1, transform: 'none' } },
        '@media (prefers-reduced-motion: reduce)': { animation: 'none', transition: 'none' },
        ...(!disabled && {
          '&:hover, &:focus-visible': {
            transform: 'translateY(-4px)',
            borderColor: app.color,
            boxShadow: `0 8px 32px ${app.color}55`,
            outline: 'none',
          },
          '&:hover .tile-icon': { transform: 'rotate(-8deg) scale(1.08)' },
        }),
      }}
    >
      <Box
        className="tile-icon"
        sx={{
          width: 48, height: 48, mb: 2, borderRadius: 3, display: 'grid', placeItems: 'center',
          bgcolor: `${app.color}26`, color: app.color, transition: 'transform .2s ease',
        }}
      >
        <Icon />
      </Box>
      <Typography variant="h6" sx={{ fontWeight: 600, fontSize: { xs: '1rem', sm: '1.25rem' } }}>{app.title}</Typography>
      <Typography variant="body2" sx={{ color: 'rgba(255,255,255,0.65)', fontSize: { xs: '0.75rem', sm: '0.875rem' } }}>{app.description}</Typography>
      {app.locked && (
        <LockOutlinedIcon titleAccess="Login required" sx={{ position: 'absolute', top: 14, right: 14, fontSize: 16, color: 'rgba(255,255,255,0.5)' }} />
      )}
      {app.soon && (
        <Chip label="Soon" size="small" sx={{ position: 'absolute', top: 12, right: 12, height: 20, fontSize: '0.65rem', color: '#fff', bgcolor: 'rgba(255,255,255,0.15)' }} />
      )}
    </Box>
  )
}
