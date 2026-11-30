// Same conditions as the Telegram alert: wishlist hits best price, owned reaches fair price.
export type PriceZone = 'buy' | 'target' | 'between'

export const getPriceZone = (best?: number, fair?: number, current?: number): PriceZone | undefined => {
  if (current === undefined || best === undefined || fair === undefined) {
    return undefined
  }
  if (current <= best) return 'buy'
  if (current >= fair) return 'target'
  return 'between'
}
