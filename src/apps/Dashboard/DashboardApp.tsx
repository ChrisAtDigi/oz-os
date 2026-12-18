import styles from './DashboardApp.module.css'

const metrics = [
  { label: 'Active Users',    value: '14,293', delta: '+8.2%',  up: true  },
  { label: 'Data Processed',  value: '4.7 TB',  delta: '+12.1%', up: true  },
  { label: 'Alerts Fired',    value: '23',       delta: '-5',     up: false },
  { label: 'Uptime',          value: '99.98%',   delta: '0.01%',  up: true  },
]

// Simple sparkline using SVG path
function Sparkline({ values, color }: { values: number[]; color: string }) {
  const w = 80
  const h = 32
  const max = Math.max(...values)
  const min = Math.min(...values)
  const range = max - min || 1
  const points = values.map((v, i) => {
    const x = (i / (values.length - 1)) * w
    const y = h - ((v - min) / range) * h
    return `${x},${y}`
  })
  return (
    <svg width={w} height={h} style={{ overflow: 'visible' }}>
      <polyline
        points={points.join(' ')}
        fill="none"
        stroke={color}
        strokeWidth={1.5}
        strokeLinejoin="round"
        strokeLinecap="round"
        opacity={0.8}
      />
    </svg>
  )
}

const sparkData = [12, 18, 14, 22, 19, 28, 24, 32, 27, 35]

export function DashboardApp({ windowId: _ }: { windowId: string }) {
  return (
    <div className={styles.root}>
      <div className={styles.header}>
        <h2 className={styles.title}>Mission Control</h2>
        <span className={styles.live}>● Live</span>
      </div>

      {/* KPI cards */}
      <div className={styles.kpiGrid}>
        {metrics.map((m) => (
          <div key={m.label} className={styles.kpiCard}>
            <div className={styles.kpiLabel}>{m.label}</div>
            <div className={styles.kpiValue}>{m.value}</div>
            <div className={`${styles.kpiDelta} ${m.up ? styles.up : styles.down}`}>
              {m.up ? '↑' : '↓'} {m.delta}
            </div>
            <div className={styles.kpiSpark}>
              <Sparkline values={sparkData} color="var(--color-accent)" />
            </div>
          </div>
        ))}
      </div>

      {/* Placeholder chart area */}
      <div className={styles.chartArea}>
        <div className={styles.chartHeader}>
          <span className={styles.chartTitle}>Data Stream (24h)</span>
          <div className={styles.chartLegend}>
            <span>● Inbound</span>
            <span>● Outbound</span>
          </div>
        </div>
        <div className={styles.chartPlaceholder}>
          <span className={styles.chartHint}>Chart visualization — Phase 3 (ECharts)</span>
        </div>
      </div>
    </div>
  )
}
