// Crypto logo URLs from the cryptocurrency-icons CDN (MIT licence).
// Source: https://github.com/spothq/cryptocurrency-icons
const BASE = 'https://cdn.jsdelivr.net/npm/cryptocurrency-icons@0.18.1/svg/color'

export const CRYPTO_ICONS: Record<string, string> = {
  BTC:  `${BASE}/btc.svg`,
  ETH:  `${BASE}/eth.svg`,
  SOL:  `${BASE}/sol.svg`,
  XRP:  `${BASE}/xrp.svg`,
  ADA:  `${BASE}/ada.svg`,
  DOGE: `${BASE}/doge.svg`,
}

export function getIconUrl(symbol: string): string | null {
  return CRYPTO_ICONS[symbol] ?? null
}
