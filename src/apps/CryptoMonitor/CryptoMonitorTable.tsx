import { useState } from 'react'
import type { CoinlayerRate } from '../../services/apis/coinlayerService'
import { getIconUrl } from './cryptoIcons'
import { getPriceMovement } from './priceMovement'
import { convertUsdToZar, formatZar } from '../../utils/currency'
import styles from './CryptoMonitorWindow.module.css'

interface Props {
  rates: CoinlayerRate[]
}

function formatUsd(price: number): string {
  if (price >= 1000) {
    return price.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
  }
  if (price >= 1) {
    return price.toLocaleString('en-US', { minimumFractionDigits: 4, maximumFractionDigits: 4 })
  }
  return price.toLocaleString('en-US', { minimumFractionDigits: 6, maximumFractionDigits: 6 })
}

function CryptoLogo({ symbol }: { symbol: string }) {
  const [errored, setErrored] = useState(false)
  const url = getIconUrl(symbol)

  if (!url || errored) {
    return <span className={styles.logoFallback}>{symbol.slice(0, 3)}</span>
  }

  return (
    <img
      src={url}
      alt={symbol}
      className={styles.logoImg}
      onError={() => setErrored(true)}
    />
  )
}

function MovementArrow({ price, previousPrice }: { price: number; previousPrice?: number }) {
  const dir = getPriceMovement(price, previousPrice)
  if (dir === 'up')   return <span className={styles.arrowUp}   title="Up since last fetch">↑</span>
  if (dir === 'down') return <span className={styles.arrowDown} title="Down since last fetch">↓</span>
  return <span className={styles.arrowNeutral}>→</span>
}

export function CryptoMonitorTable({ rates }: Props) {
  return (
    <div className={styles.tableWrapper}>
      <table className={styles.table}>
        <thead>
          <tr>
            <th className={styles.th}></th>
            <th className={styles.th}>Symbol</th>
            <th className={styles.th}>Name</th>
            <th className={`${styles.th} ${styles.right}`}>Price (ZAR)</th>
            <th className={`${styles.th} ${styles.right}`}>Price (USD)</th>
            <th className={`${styles.th} ${styles.right}`}>24h Change</th>
          </tr>
        </thead>
        <tbody>
          {rates.map((rate) => (
            <tr key={rate.symbol} className={styles.row}>
              <td className={styles.logoCell}>
                <CryptoLogo symbol={rate.symbol} />
              </td>
              <td className={styles.td}>
                <span className={styles.symbol}>{rate.symbol}</span>
              </td>
              <td className={`${styles.td} ${styles.muted}`}>{rate.name}</td>
              <td className={`${styles.td} ${styles.right} ${styles.price} ${styles.muted}`}>
                {formatZar(convertUsdToZar(rate.price))}
              </td>
              <td className={`${styles.td} ${styles.right} ${styles.price}`}>
                <span className={styles.priceWithArrow}>
                  ${formatUsd(rate.price)}
                  <MovementArrow price={rate.price} previousPrice={rate.previousPrice} />
                </span>
              </td>
              <td className={`${styles.td} ${styles.right}`}>
                {rate.change != null ? (
                  <span className={rate.change >= 0 ? styles.positive : styles.negative}>
                    {rate.change >= 0 ? '+' : ''}{rate.change.toFixed(2)}%
                  </span>
                ) : (
                  <span className={styles.muted}>—</span>
                )}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}
