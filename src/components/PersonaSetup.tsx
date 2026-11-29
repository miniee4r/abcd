import { useState } from 'react'
import type { FamilyPersona, PersonaScore } from '../api/types'
import { ShieldIcon } from './Icons'

interface Props {
  persona: FamilyPersona
  score: PersonaScore
  onChange: (p: FamilyPersona) => void
}

const riskColors = {
  low: 'var(--good)',
  moderate: 'var(--moderate)',
  high: '#f97316',
  critical: 'var(--unhealthy)',
} as const

export default function PersonaSetup({ persona, score, onChange }: Props) {
  const [open, setOpen] = useState(false)

  function toggle<K extends keyof FamilyPersona>(key: K, value: FamilyPersona[K]) {
    onChange({ ...persona, [key]: value })
  }

  const riskColor = riskColors[score.riskLevel]

  return (
    <section className="card" aria-label="Household vulnerability profile">
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '0.75rem' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
          <span
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              width: 38,
              height: 38,
              borderRadius: 10,
              background: `${riskColor}1a`,
              border: `1px solid ${riskColor}40`,
              color: riskColor,
            }}
          >
            <ShieldIcon />
          </span>
          <div>
            <h2 style={{ margin: 0, fontSize: '1.05rem' }}>Household Vulnerability Profile</h2>
            <p className="tabular" style={{ fontSize: '0.84rem', color: 'var(--text-secondary)', marginTop: 2 }}>
              Sensitivity index:{' '}
              <strong style={{ color: riskColor }}>
                {score.riskLevel.toUpperCase()} ({score.vulnerabilityIndex}/100)
              </strong>
            </p>
          </div>
        </div>

        <button
          type="button"
          className="btn btn-ghost"
          aria-expanded={open}
          aria-controls="persona-panel"
          onClick={() => setOpen((o) => !o)}
        >
          {open ? 'Hide Settings' : 'Adjust Profile'}
        </button>
      </div>

      {open && (
        <div
          id="persona-panel"
          className="panel-enter"
          style={{
            marginTop: '1.1rem',
            paddingTop: '1rem',
            borderTop: '1px solid var(--border)',
            display: 'flex',
            flexDirection: 'column',
            gap: '0.9rem',
          }}
        >
          <fieldset style={{ border: 'none', padding: 0 }}>
            <legend className="label" style={{ marginBottom: '0.5rem' }}>Household members</legend>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.85rem' }}>
              {([
                ['hasInfants', 'Infants (< 2 yrs)'],
                ['hasChildren', 'Children (2–17)'],
                ['hasElderly', 'Elderly (60+)'],
              ] as const).map(([key, label]) => (
                <label key={key} style={{ display: 'inline-flex', alignItems: 'center', gap: '0.45rem', cursor: 'pointer', fontSize: '0.88rem', minHeight: 32 }}>
                  <input
                    type="checkbox"
                    checked={persona[key]}
                    onChange={(e) => toggle(key, e.target.checked as FamilyPersona[typeof key])}
                    style={{ accentColor: 'var(--accent)', width: 16, height: 16 }}
                  />
                  {label}
                </label>
              ))}
            </div>
          </fieldset>

          <fieldset style={{ border: 'none', padding: 0 }}>
            <legend className="label" style={{ marginBottom: '0.5rem' }}>Respiratory &amp; cardiovascular conditions</legend>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.85rem' }}>
              {([
                ['hasAsthma', 'Asthma'],
                ['hasCOPD', 'COPD'],
                ['hasCardioDisease', 'Heart disease'],
              ] as const).map(([key, label]) => (
                <label key={key} style={{ display: 'inline-flex', alignItems: 'center', gap: '0.45rem', cursor: 'pointer', fontSize: '0.88rem', minHeight: 32 }}>
                  <input
                    type="checkbox"
                    checked={persona[key]}
                    onChange={(e) => toggle(key, e.target.checked as FamilyPersona[typeof key])}
                    style={{ accentColor: 'var(--accent)', width: 16, height: 16 }}
                  />
                  {label}
                </label>
              ))}
            </div>
          </fieldset>

          <div style={{ display: 'flex', gap: '1.25rem', flexWrap: 'wrap', alignItems: 'flex-end' }}>
            <label style={{ display: 'flex', flexDirection: 'column', gap: '0.3rem' }}>
              <span className="label">Housing type</span>
              <select
                value={persona.housingType}
                onChange={(e) => toggle('housingType', e.target.value as 'apartment' | 'house')}
                style={{
                  minHeight: 36,
                  background: 'var(--bg-2)',
                  color: 'var(--text-primary)',
                  border: '1px solid var(--border)',
                  borderRadius: 'var(--radius-sm)',
                  padding: '0.35rem 0.65rem',
                  fontFamily: 'var(--font)',
                  fontSize: '0.85rem',
                }}
              >
                <option value="apartment">Apartment</option>
                <option value="house">House</option>
              </select>
            </label>

            {persona.housingType === 'apartment' && (
              <label style={{ display: 'flex', flexDirection: 'column', gap: '0.3rem' }}>
                <span className="label">Floor level</span>
                <input
                  type="number"
                  min={1}
                  max={50}
                  value={persona.floorLevel}
                  onChange={(e) => toggle('floorLevel', Math.max(1, Math.min(50, Number(e.target.value) || 1)))}
                  className="tabular"
                  style={{
                    width: 82,
                    minHeight: 36,
                    background: 'var(--bg-2)',
                    color: 'var(--text-primary)',
                    border: '1px solid var(--border)',
                    borderRadius: 'var(--radius-sm)',
                    padding: '0.35rem 0.65rem',
                    fontFamily: 'var(--mono)',
                    fontSize: '0.85rem',
                  }}
                />
              </label>
            )}
          </div>

          {score.primaryRisks.length > 0 && (
            <div>
              <p className="label" style={{ marginBottom: '0.35rem' }}>Active risk multipliers</p>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.45rem' }}>
                {score.primaryRisks.map((r) => (
                  <span
                    key={r}
                    style={{
                      fontSize: '0.76rem',
                      color: 'var(--text-secondary)',
                      background: 'var(--bg-2)',
                      border: '1px solid var(--border)',
                      borderRadius: 20,
                      padding: '0.2rem 0.65rem',
                    }}
                  >
                    {r}
                  </span>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </section>
  )
}
