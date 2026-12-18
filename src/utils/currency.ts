// Static USD → ZAR exchange rate.
// Approximate market rate as of 2026-03. Update this value periodically.
// TODO: replace with a live free-tier FX API (e.g. Open Exchange Rates free plan)
//       when an additional API budget is available.
const USD_TO_ZAR = 18.5

export function convertUsdToZar(usd: number): number {
  return usd * USD_TO_ZAR
}

export function formatZar(zar: number): string {
  return new Intl.NumberFormat('en-ZA', {
    style: 'currency',
    currency: 'ZAR',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(zar)
}
