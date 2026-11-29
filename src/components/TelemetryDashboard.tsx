import type { AqiReading } from '../api/types'
import { categorizeUsAqi, aqiColor, getCurrentHourReading } from '../api/airQuality'

interface Props {
  readings: AqiReading[]
  loading: boolean
}

interface StatProps {
  label: string
  value: string | number
  unit?: string
  whoGuideline?: string
  ratioPct?: number
}

function Stat({ label, value, unit, whoGuideline, ratioPct }: StatProps) {
  const barWidth = Math.min(100, Math.max(4, ratioPct ?? 0))
  const barColor =
    barWidth > 80 ? 'var(--unhealthy)' : barWidth > 45 ? 'var(--moderate)' : 'var(--good)'

  return (
    <div className="card card-interactive" style={{ display: 'flex', flexDirection: 'column', gap: '0.45rem' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <p className="label">{label}</p>
        {whoGuideline && (
          <span style={{ fontSize: '0.7rem', color: 'var(--text-muted)' }}>WHO {whoGuideline}</span>
        )}
      </div>
      <p className="tabular" style={{ fontSize: '1.85rem', fontWeight: 700, color: 'var(--text-primary)', lineHeight: 1.1 }}>
        {value}
        {unit && (
          <span style={{ fontSize: '0.82rem', fontWeight: 400, color: 'var(--text-secondary)', marginLeft: 5 }}>
            {unit}
          </span>
        )}
      </p>
      {ratioPct !== undefined && (
        <div
          aria-hidden="true"
          style={{
            height: 4,
            width: '100%',
            background: 'var(--bg-2)',
            borderRadius: 4,
            overflow: 'hidden',
            marginTop: '0.2rem',
          }}
        >
          <div style={{ width: `${barWidth}%`, height: '100%', background: barColor, borderRadius: 4 }} />
        </div>
      )}
    </div>
  )
}

export default function TelemetryDashboard({ readings, loading }: Props) {
  if (loading && readings.length === 0) {
    return (
      <section aria-label="Air quality loading" aria-busy="true">
        <div className="skeleton" style={{ height: 120, marginBottom: '1rem' }} />
        <div className="grid-3">
          {Array.from({ length: 6 }, (_, i) => (
            <div key={i} className="skeleton" style={{ height: 108 }} />
          ))}
        </div>
      </section>
    )
  }

  if (readings.length === 0) return null

  const current = getCurrentHourReading(readings) || readings[0]
  const category = categorizeUsAqi(current.usAqi)
  const color = aqiColor(category)
  const scaleMarkerPct = Math.min(98, Math.max(2, (current.usAqi / 350) * 100))

  const obsDate = new Date(current.time)
  const timeFormatted = obsDate.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
  const dateFormatted = obsDate.toLocaleDateString([], { month: 'short', day: 'numeric' })

  const forecast = readings.slice(0, 24)
  const minForecast = Math.min(...forecast.map((r) => r.usAqi))
  const maxForecast = Math.max(...forecast.map((r) => r.usAqi))

  return (
    <section aria-label="Current air quality" className="panel-enter">
      {/* Real-time telemetry status strip */}
      <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', marginBottom: '0.9rem', flexWrap: 'wrap' }}>
        <span
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: 6,
            fontSize: '0.73rem',
            fontWeight: 600,
            color: 'var(--good)',
            background: 'rgba(34, 197, 94, 0.12)',
            border: '1px solid rgba(34, 197, 94, 0.28)',
            padding: '0.2rem 0.65rem',
            borderRadius: 20,
          }}
        >
          <span
            aria-hidden="true"
            style={{ width: 7, height: 7, borderRadius: '50%', background: 'var(--good)', display: 'inline-block' }}
          />
          LIVE TELEMETRY
        </span>
        <span className="tabular" style={{ fontSize: '0.82rem', color: 'var(--text-secondary)' }}>
          Observed {dateFormatted} at {timeFormatted}
        </span>
        <span style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>
          Copernicus CAMS &amp; NOAA Dispersion Grid
        </span>
      </div>

      {/* Primary AQI Hero Summary */}
      <div
        className="card"
        style={{
          background: `linear-gradient(135deg, ${color}1c 0%, var(--bg-card) 65%)`,
          borderColor: `${color}55`,
          marginBottom: '1rem',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '1.75rem', flexWrap: 'wrap' }}>
          <div>
            <p className="label" style={{ color: 'var(--text-secondary)' }}>US Air Quality Index</p>
            <div style={{ display: 'flex', alignItems: 'baseline', gap: '0.75rem', marginTop: 4 }}>
              <span className="tabular" style={{ fontSize: '3.5rem', fontWeight: 800, color, lineHeight: 1, letterSpacing: '-0.03em' }}>
                {current.usAqi}
              </span>
              <span style={{ fontSize: '1.05rem', fontWeight: 650, color }}>{category}</span>
            </div>
          </div>
          <p className="prose" style={{ flex: 1, minWidth: 220, color: 'var(--text-secondary)', fontSize: '0.92rem' }}>
            {getCategoryAdvice(category)}
          </p>
        </div>

        {/* EPA 0–350+ spectrum gauge */}
        <div style={{ marginTop: '1.15rem' }}>
          <div
            aria-hidden="true"
            style={{
              position: 'relative',
              height: 6,
              borderRadius: 6,
              background: 'linear-gradient(90deg, #22c55e 0%, #eab308 25%, #f97316 45%, #ef4444 65%, #8b5cf6 85%, #7f1d1d 100%)',
            }}
          >
            <div
              style={{
                position: 'absolute',
                left: `${scaleMarkerPct}%`,
                top: '50%',
                transform: 'translate(-50%, -50%)',
                width: 14,
                height: 14,
                borderRadius: '50%',
                background: '#ffffff',
                border: `3px solid ${color}`,
                boxShadow: '0 2px 6px rgba(0,0,0,0.6)',
              }}
            />
          </div>
          <div className="tabular" style={{ display: 'flex', justifyContent: 'space-between', marginTop: 6, fontSize: '0.7rem', color: 'var(--text-muted)' }}>
            <span>0 Good</span>
            <span>100 Moderate</span>
            <span>150 Sensitive</span>
            <span>200+ Unhealthy</span>
            <span>300+ Hazardous</span>
          </div>
        </div>
      </div>

      {/* Pollutant breakdown */}
      <div className="grid-3" style={{ marginBottom: '1.25rem' }}>
        <Stat label="PM2.5 Fine Particulates" value={current.pm2_5} unit="μg/m³" whoGuideline="15" ratioPct={(current.pm2_5 / 75) * 100} />
        <Stat label="PM10 Coarse Dust" value={current.pm10} unit="μg/m³" whoGuideline="45" ratioPct={(current.pm10 / 150) * 100} />
        <Stat label="NO₂ Nitrogen Dioxide" value={current.no2.toFixed(1)} unit="μg/m³" whoGuideline="25" ratioPct={(current.no2 / 100) * 100} />
        <Stat label="SO₂ Sulfur Dioxide" value={current.so2.toFixed(1)} unit="μg/m³" whoGuideline="40" ratioPct={(current.so2 / 80) * 100} />
        <Stat label="CO Carbon Monoxide" value={current.co.toFixed(0)} unit="μg/m³" ratioPct={(current.co / 2000) * 100} />
        <Stat label="European AQI" value={current.euAqi} unit="EAQI" ratioPct={(current.euAqi / 100) * 100} />
      </div>

      {/* 24h forecast */}
      <div className="card" aria-label="24-hour AQI forecast">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', marginBottom: '0.85rem', flexWrap: 'wrap', gap: '0.5rem' }}>
          <h2 style={{ margin: 0 }}>24-Hour Dispersion Forecast</h2>
          <span className="tabular" style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>
            Range: {minForecast}–{maxForecast} US AQI
          </span>
        </div>
        <div
          style={{
            display: 'flex',
            gap: 4,
            alignItems: 'flex-end',
            height: 92,
            overflow: 'hidden',
            paddingTop: 8,
          }}
          role="img"
          aria-label={`24-hour AQI forecast ranging from ${minForecast} to ${maxForecast}`}
        >
          {forecast.map((r, i) => {
            const h = Math.max(8, Math.min(100, (r.usAqi / Math.max(250, maxForecast)) * 100))
            const c = aqiColor(categorizeUsAqi(r.usAqi))
            const hour = new Date(r.time).getHours()
            return (
              <div
                key={i}
                title={`${hour}:00 — AQI ${r.usAqi}`}
                style={{
                  flex: 1,
                  height: `${h}%`,
                  background: c,
                  borderRadius: '4px 4px 1px 1px',
                  opacity: 0.88,
                  minWidth: 6,
                }}
              />
            )
          })}
        </div>
        <div className="tabular" style={{ display: 'flex', justifyContent: 'space-between', marginTop: 8, fontSize: '0.74rem', color: 'var(--text-muted)' }}>
          <span>Now</span>
          <span>+6h</span>
          <span>+12h</span>
          <span>+18h</span>
          <span>+24h</span>
        </div>
      </div>
    </section>
  )
}

function getCategoryAdvice(category: string): string {
  switch (category) {
    case 'Good':
      return 'Air quality is clean and low-risk. Safe for outdoor walks, cycling, and opening windows for ventilation.'
    case 'Moderate':
      return 'Acceptable air quality overall, though unusually sensitive individuals should limit prolonged heavy outdoor exertion.'
    case 'Unhealthy for Sensitive Groups':
      return 'Children, older adults, and people with asthma or heart conditions should reduce prolonged outdoor activity and wear N95 masks.'
    case 'Unhealthy':
      return 'Health impacts are possible for everyone. Move exercise indoors, seal drafts, and run HEPA or box-fan filtration.'
    case 'Very Unhealthy':
      return 'High pollution alert. Avoid outdoor exposure, wear a fitted N95/FFP2 respirator if travel is unavoidable, and filter indoor air continuously.'
    case 'Hazardous':
      return 'Emergency smog conditions. Stay indoors with windows sealed and filtration active. Seek medical care for any breathing symptoms.'
    default:
      return 'Monitor local hourly readings closely.'
  }
}
