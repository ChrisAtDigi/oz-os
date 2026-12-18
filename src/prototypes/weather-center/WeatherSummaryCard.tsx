import { weatherEmoji, describeWeather } from '../../services/apis/openMeteoService'
import type { WeatherData } from '../../services/apis/openMeteoService'
import styles from './WeatherCenterWindow.module.css'

function formatHour(isoTime: string): string {
  const date = new Date(isoTime)
  return date.toLocaleTimeString('en-US', { hour: 'numeric', hour12: true })
}

interface Props {
  data: WeatherData
}

export function WeatherSummaryCard({ data }: Props) {
  const { current, hourly } = data

  return (
    <>
      {/* Current conditions */}
      <div className={styles.currentCard}>
        <span className={styles.weatherEmoji}>
          {weatherEmoji(current.weatherCode)}
        </span>
        <div className={styles.currentDetails}>
          <div className={styles.tempRow}>
            <span className={styles.temperature}>{Math.round(current.temperature)}</span>
            <span className={styles.tempUnit}>°C</span>
          </div>
          <div className={styles.condition}>{describeWeather(current.weatherCode)}</div>
          <div className={styles.wind}>💨 {current.windspeed} km/h wind</div>
        </div>
      </div>

      {/* Hourly forecast */}
      <div className={styles.hourlySection}>
        <div className={styles.sectionLabel}>Next 12 hours</div>
        <div className={styles.hourlyRow}>
          {hourly.times.map((t, i) => (
            <div key={t} className={styles.hourChip}>
              <span className={styles.hourTime}>{formatHour(t)}</span>
              <span className={styles.hourTemp}>{Math.round(hourly.temperatures[i])}°</span>
            </div>
          ))}
        </div>
      </div>
    </>
  )
}
