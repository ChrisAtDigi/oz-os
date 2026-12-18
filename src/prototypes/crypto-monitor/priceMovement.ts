export type PriceMovement = 'up' | 'down' | 'neutral'

/**
 * Compares current price against the previous cached price.
 * Returns 'neutral' when there is no previous value to compare.
 */
export function getPriceMovement(
  price: number,
  previousPrice: number | undefined,
): PriceMovement {
  if (previousPrice == null || price === previousPrice) return 'neutral'
  return price > previousPrice ? 'up' : 'down'
}
