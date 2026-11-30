import { Box, Tooltip, Typography } from "@mui/material"
import { PriceZone, getPriceZone } from "../utils/stock.ts"
import { barTrackColor } from "../utils/constant.ts"

interface PriceRangeBarProps {
  best?: number
  fair?: number
  current?: number
}

const ZONE_COLOR: Record<PriceZone | 'none', string> = {
  buy: 'success.main',
  target: 'warning.main',
  between: 'primary.main',
  none: 'text.disabled',
}

const ZONE_LABEL: Record<PriceZone, string> = {
  buy: 'at or below best price',
  target: 'at or above fair price',
  between: 'between best and fair price',
}

// Position of the current price between best (0%) and fair (100%), clamped to the bar.
const markerPercent = (best: number, fair: number, current: number) => {
  if (fair <= best) return 50
  return Math.min(100, Math.max(0, ((current - best) / (fair - best)) * 100))
}

// Best -> Fair range with a marker for the current price. The colors follow the
// same conditions as the Telegram alert (buy zone / target reached).
export const PriceRangeBar = ({ best, fair, current }: PriceRangeBarProps) => {
  const zone = getPriceZone(best, fair, current)
  const color = ZONE_COLOR[zone ?? 'none']
  const hasRange = best !== undefined && fair !== undefined
  const description = `Best ${best ?? '-'} · Current ${current ?? '-'} · Fair ${fair ?? '-'}${zone ? ` (${ZONE_LABEL[zone]})` : ''}`

  return (
    <Tooltip title={description}>
      <Box aria-label={description} role="img" sx={{ minWidth: { xs: 110, sm: 200 }, py: 0.5 }}>
        <Box sx={{ position: 'relative', height: 8, borderRadius: 4, bgcolor: barTrackColor }}>
          {hasRange && current !== undefined && (
            <Box
              data-testid="price-marker"
              sx={{
                position: 'absolute',
                top: -4,
                left: `${markerPercent(best, fair, current)}%`,
                width: 16,
                height: 16,
                ml: '-8px',
                borderRadius: '50%',
                bgcolor: color,
                border: 2,
                borderColor: 'background.paper',
              }}
            />
          )}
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
