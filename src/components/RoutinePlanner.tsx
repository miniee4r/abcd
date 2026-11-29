import type { DailyRoutine, PersonaScore } from '../api/types'
import { aqiColor, categorizeUsAqi } from '../api/airQuality'
import { CarIcon, CheckCircleIcon, AlertTriangleIcon } from './Icons'

interface Props {
  routine: DailyRoutine
  personaScore: PersonaScore
}

export default function RoutinePlanner({ routine, personaScore }: Props) {
  return (
    <section aria-label="Daily routine optimizer" className="panel-enter">
      {/* Commute advice */}
      <div
        className="card"
        style={{
          marginBottom: '1.25rem',
          background: 'rgba(59, 130, 246, 0.08)',
          borderColor: 'rgba(59, 130, 246, 0.28)',
        }}
      >
        <h2 style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '0.4rem' }}>
          <CarIcon style={{ color: 'var(--accent-bright)' }} />
          Commute &amp; Transit Strategy
        </h2>
        <p className="prose" style={{ color: 'var(--text-secondary)', fontSize: '0.9rem' }}>
          {routine.commuteAdvice}
        </p>
      </div>

      <div className="grid-2">
        {/* Safe windows */}
        <div>
          <h2 style={{ color: 'var(--good)', display: 'flex', alignItems: 'center', gap: '0.45rem', marginBottom: '0.75rem' }}>
            <CheckCircleIcon />
            <span className="tabular">Safe Outdoor Windows ({routine.safeWindows.length}h)</span>
          </h2>
          {routine.safeWindows.length === 0 ? (
            <div className="card">
              <p className="prose" style={{ color: 'var(--text-secondary)', fontSize: '0.88rem' }}>
                No safe outdoor windows today for your household sensitivity level. Prioritize indoor filtered spaces.
              </p>
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.6rem' }}>
              {routine.safeWindows.slice(0, 8).map((slot) => (
                <SlotCard key={slot.hour} slot={slot} />
              ))}
            </div>
          )}
        </div>

        {/* Avoid windows */}
        <div>
          <h2 style={{ color: 'var(--unhealthy)', display: 'flex', alignItems: 'center', gap: '0.45rem', marginBottom: '0.75rem' }}>
            <AlertTriangleIcon />
            <span className="tabular">High-Exposure Hours ({routine.avoidWindows.length}h)</span>
          </h2>
          {routine.avoidWindows.length === 0 ? (
            <div className="card">
              <p className="prose" style={{ color: 'var(--text-secondary)', fontSize: '0.88rem' }}>
                All hours remain within safe exposure thresholds today.
              </p>
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.6rem' }}>
              {routine.avoidWindows.slice(0, 8).map((slot) => (
                <SlotCard key={slot.hour} slot={slot} />
              ))}
            </div>
          )}
        </div>
      </div>

      <p style={{ fontSize: '0.76rem', color: 'var(--text-muted)', marginTop: '1.15rem' }}>
        Thresholds calibrated to your household risk level ({personaScore.riskLevel}). Consult a clinician for respiratory symptoms.
      </p>
    </section>
  )
}

function SlotCard({ slot }: { slot: { label: string; activity: string; safetyNote: string; usAqi: number } }) {
  const color = aqiColor(categorizeUsAqi(slot.usAqi))
  return (
    <div
      className="card"
      style={{
        padding: '0.85rem 1rem',
        borderColor: `${color}38`,
      }}
    >
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 4 }}>
        <span className="tabular" style={{ fontFamily: 'var(--mono)', fontSize: '0.84rem', fontWeight: 600 }}>
          {slot.label}
        </span>
        <span
          className="tabular"
          style={{
            fontSize: '0.74rem',
            fontWeight: 600,
            color,
            background: `${color}1a`,
            border: `1px solid ${color}35`,
            borderRadius: 12,
            padding: '0.1rem 0.55rem',
          }}
        >
          AQI {slot.usAqi}
        </span>
      </div>
      <p style={{ fontSize: '0.9rem', fontWeight: 600, color: 'var(--text-primary)', margin: '2px 0' }}>{slot.activity}</p>
      <p style={{ fontSize: '0.8rem', color: 'var(--text-secondary)' }}>{slot.safetyNote}</p>
    </div>
  )
}
