import { Box, Tooltip, Typography } from '@mui/material'
import { priceZone } from '../../lib/stock'

const COLOR = { buy: 'success.main', target: 'warning.main', between: 'primary.main', none: 'text.disabled' }
const LABEL = { buy: 'at or below best price', target: 'at or above fair price', between: 'between best and fair price' }

interface Props { best?: number | null; fair?: number | null; current?: number | null }

// Best -> fair range with a marker for the current price. Colours follow the Telegram alert conditions.
export const PriceRangeBar = ({ best, fair, current }: Props) => {
  const zone = priceZone(best, fair, current)
  const color = COLOR[zone ?? 'none']
  const description = `Best ${best ?? '-'} · Current ${current ?? '-'} · Fair ${fair ?? '-'}${zone ? ` (${LABEL[zone]})` : ''}`
  // Position between best (0%) and fair (100%), clamped to the bar.
  const marker = best != null && fair != null && current != null && fair > best ? Math.min(100, Math.max(0, ((current - best) / (fair - best)) * 100)) : 50
  return (
    <Tooltip title={description}>
      <Box aria-label={description} role="img" sx={{ minWidth: { xs: 110, sm: 200 }, py: 0.5 }}>
        <Box sx={{ position: 'relative', height: 8, borderRadius: 4, bgcolor: 'rgba(255,255,255,0.12)' }}>
          {zone && <Box data-testid="price-marker" sx={{ position: 'absolute', top: -4, left: `${marker}%`, width: 16, height: 16, ml: '-8px', borderRadius: '50%', bgcolor: color, border: 2, borderColor: 'background.paper' }} />}
        </Box>
        <Box sx={{ display: 'flex', justifyContent: 'space-between', mt: 0.5 }}>
          <Typography variant="caption" color="text.secondary">{best ?? '-'}</Typography>
          <Typography variant="caption" sx={{ color, fontWeight: 600 }}>{current ?? '-'}</Typography>
          <Typography variant="caption" color="text.secondary">{fair ?? '-'}</Typography>
        </Box>
      </Box>
    </Tooltip>
  )
}
