// Share of an allocation already spent, in percent. No allocation counts as fully spent.
export const spentPercent = (expense: number, alloc: number) => (alloc > 0 ? (expense / alloc) * 100 : 100)

// Bar color by how much of the allocation is spent.
export const allocationColor = (percent: number) =>
  percent < 60 ? 'primary.main' : percent < 80 ? '#fbc02d' : percent < 100 ? 'warning.main' : 'error.main'

// Allocations are tracked in SGD (the backend converts BCA amounts).
export const remainingText = (expense: number, alloc: number) => {
  const left = alloc - expense
  return left >= 0 ? `S$ ${left.toLocaleString()} left` : `over by S$ ${Math.abs(left).toLocaleString()}`
}
