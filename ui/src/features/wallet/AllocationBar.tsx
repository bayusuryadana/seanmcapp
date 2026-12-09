import { Box, LinearProgress, Typography } from '@mui/material'

// Bar colour by how much of the allocation is spent.
const color = (percent: number) => (percent < 60 ? 'primary.main' : percent < 80 ? '#fbc02d' : percent < 100 ? 'warning.main' : 'error.main')

interface Props {
  name: string
  expense: number
  alloc: number
  // Larger figures, used for the total.
  large?: boolean
}

// Spent / allocated with a coloured progress bar and what is left. Without an allocation there is no bar.
export const AllocationBar = ({ name, expense, alloc, large = false }: Props) => {
  // No allocation counts as fully spent. Allocations are in SGD (the backend converts BCA amounts).
  const percent = alloc > 0 ? (expense / alloc) * 100 : 100
  const left = alloc - expense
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
        <>
          <LinearProgress
            variant="determinate" aria-label={`${name} spent`} value={Math.min(100, percent)}
            sx={{ height: large ? 12 : 8, borderRadius: 6, my: 0.75, bgcolor: 'rgba(255,255,255,0.12)', '& .MuiLinearProgress-bar': { bgcolor: color(percent) } }}
          />
          <Box sx={{ display: 'flex', justifyContent: 'space-between' }}>
            <Typography variant="caption" color="text.secondary">{Math.round(percent)}%</Typography>
            <Typography variant="caption" sx={{ color: percent > 100 ? 'error.main' : 'text.secondary' }}>
              {left >= 0 ? `S$ ${left.toLocaleString()} left` : `over by S$ ${Math.abs(left).toLocaleString()}`}
            </Typography>
          </Box>
        </>
      )}
    </Box>
  )
}
