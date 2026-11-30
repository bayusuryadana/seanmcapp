import { Chip, Tooltip } from "@mui/material"
import { StockSignal } from "../utils/model.ts"

type ChipColor = 'default' | 'success' | 'warning' | 'error'

interface SignalStyle {
  label: string
  description: string
  color: ChipColor
  filled: boolean
}

// Wording and colors for the status computed by the backend (same enums as the Telegram alert).
const SIGNAL_STYLE: Partial<Record<StockSignal, SignalStyle>> = {
  time_to_sell: { label: 'Time to sell', description: 'Price reached your fair price', color: 'warning', filled: true },
  consider_sell_or_double_down: { label: 'Consider sell or double-down', description: 'Price is 20% or more below your buy price', color: 'error', filled: true },
  consider_double_down: { label: 'Consider double-down', description: 'Price is at or below your best price and below what you paid', color: 'success', filled: true },
  good_price_to_add: { label: 'Good price to add', description: 'Price is at or below your best price', color: 'success', filled: false },
  near_target: { label: 'Near target', description: 'Price is within 5% of your fair price', color: 'warning', filled: false },
  hold: { label: 'Hold', description: 'Nothing to do for now', color: 'default', filled: false },
  buy_zone: { label: 'In buy zone', description: 'Price is at or below your best price', color: 'success', filled: true },
  no_price: { label: 'No price', description: 'Waiting for a price refresh', color: 'default', filled: false },
}

// Small status chip shown under the ticker. "watch" (wishlist, above best price) has no chip.
export const StatusChip = ({ signal }: { signal?: StockSignal }) => {
  const style = signal ? SIGNAL_STYLE[signal] : undefined
  if (!style) {
    return null
  }
  return (
    <Tooltip title={style.description}>
      <Chip
        size="small"
        label={style.label}
        color={style.color}
        variant={style.filled ? 'filled' : 'outlined'}
        sx={{ mt: 0.5, height: 20, fontSize: '0.65rem', maxWidth: '100%' }}
      />
    </Tooltip>
  )
}
