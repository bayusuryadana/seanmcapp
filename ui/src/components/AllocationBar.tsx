import { Box, LinearProgress, Typography } from "@mui/material"
import { barTrackColor } from "../utils/constant.ts"
import { allocationColor, remainingText, spentPercent } from "../utils/allocation.ts"

interface AllocationBarProps {
  name: string
  expense: number
  alloc: number
  // Larger figures, used for the total tile.
  large?: boolean
}

// Spent / allocated with a colored progress bar and what is left. Without an allocation there is no bar.
export const AllocationBar = ({ name, expense, alloc, large = false }: AllocationBarProps) => {
  const percent = spentPercent(expense, alloc)
  return (
    <Box>
      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', gap: 1 }}>
        <Typography sx={{ fontWeight: 700, fontSize: large ? '0.95rem' : '0.85rem' }}>{name}</Typography>
        <Typography sx={{ fontVariantNumeric: 'tabular-nums', fontWeight: large ? 700 : 400, fontSize: large ? '1.1rem' : '0.85rem' }}>
          {expense.toLocaleString()}
          <Typography component="span" color="text.secondary" sx={{ fontSize: 'inherit' }}> / {alloc.toLocaleString()}</Typography>
        </Typography>
      </Box>
      {alloc > 0 && (
        <LinearProgress
          variant="determinate"
          aria-label={`${name} spent`}
          value={Math.min(100, percent)}
          sx={{ height: large ? 12 : 8, borderRadius: 6, my: 0.75, bgcolor: barTrackColor, '& .MuiLinearProgress-bar': { bgcolor: allocationColor(percent) } }}
        />
      )}
      {alloc > 0 && (
        <Box sx={{ display: 'flex', justifyContent: 'space-between' }}>
          <Typography variant="caption" color="text.secondary">{Math.round(percent)}%</Typography>
          <Typography variant="caption" sx={{ color: percent > 100 ? 'error.main' : 'text.secondary' }}>{remainingText(expense, alloc)}</Typography>
        </Box>
      )}
    </Box>
  )
}
