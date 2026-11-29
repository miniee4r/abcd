import { useState } from 'react'
import { IAQ_HACKS, calculateRequiredCadr } from '../core/iaqPlaybook'
import { WrenchIcon } from './Icons'

export default function IaqHacksGrid() {
  const [roomL, setRoomL] = useState(5)
  const [roomW, setRoomW] = useState(4)
  const [roomH, setRoomH] = useState(2.7)

  const { cadrM3h, boxFanCount } = calculateRequiredCadr(roomL, roomW, roomH)

  return (
    <section aria-label="Indoor air quality improvements" className="panel-enter">
      {/* Corsi-Rosenthal Calculator */}
      <div className="card" style={{ marginBottom: '1.5rem' }}>
        <h2 style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
          <WrenchIcon style={{ color: 'var(--accent-bright)' }} />
          DIY Air Cleaner Sizing Calculator
        </h2>
        <p className="prose" style={{ color: 'var(--text-secondary)', fontSize: '0.88rem', marginBottom: '1rem' }}>
          A Corsi-Rosenthal box fan filter delivers 400–600 m³/h Clean Air Delivery Rate (CADR) at ~5 ACH. Enter room dimensions:
        </p>
        <div style={{ display: 'flex', gap: '1rem', flexWrap: 'wrap', alignItems: 'flex-end', marginBottom: '1rem' }}>
          {([
            ['Length (m)', roomL, setRoomL],
            ['Width (m)', roomW, setRoomW],
            ['Ceiling Height (m)', roomH, setRoomH],
          ] as const).map(([label, value, setter]) => (
            <label key={label} style={{ display: 'flex', flexDirection: 'column', gap: 4, fontSize: '0.8rem', color: 'var(--text-secondary)' }}>
              {label}
              <input
                type="number"
                min={1}
                max={30}
                step={0.1}
                value={value}
                onChange={(e) => setter(Math.max(1, Math.min(30, parseFloat(e.target.value) || 1)))}
                className="tabular"
                style={{
                  width: 96,
                  minHeight: 36,
                  background: 'var(--bg-2)',
                  color: 'var(--text-primary)',
                  border: '1px solid var(--border)',
                  borderRadius: 'var(--radius-sm)',
                  padding: '0.35rem 0.6rem',
                  fontFamily: 'var(--mono)',
                }}
              />
            </label>
          ))}
        </div>
        <div
          style={{
            background: 'var(--bg-2)',
            border: '1px solid var(--border)',
            borderRadius: 'var(--radius-sm)',
            padding: '0.85rem 1rem',
            display: 'flex',
            gap: '2rem',
            flexWrap: 'wrap',
          }}
        >
          <p className="tabular" style={{ fontSize: '0.9rem' }}>
            Required CADR: <strong style={{ color: 'var(--accent-bright)' }}>{cadrM3h} m³/h</strong>
          </p>
          <p className="tabular" style={{ fontSize: '0.9rem' }}>
            Recommended DIY units:{' '}
            <strong style={{ color: 'var(--good)' }}>
              {boxFanCount} Corsi-Rosenthal unit{boxFanCount > 1 ? 's' : ''}
            </strong>
          </p>
        </div>
      </div>

      {/* Hacks grid */}
      <h2>Indoor Exposure Reduction Playbook</h2>
      <div className="grid-2">
        {IAQ_HACKS.map((hack) => (
          <div key={hack.id} className="card card-interactive">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '0.75rem', marginBottom: '0.5rem' }}>
              <h3 style={{ color: 'var(--text-primary)', fontSize: '0.96rem', margin: 0 }}>{hack.title}</h3>
              <CostBadge tier={hack.costTier} />
            </div>
            <p className="prose" style={{ fontSize: '0.85rem', color: 'var(--text-secondary)', lineHeight: 1.5 }}>
              {hack.description}
            </p>
            {hack.cadrBoost > 0 && (
              <p className="tabular" style={{ marginTop: '0.6rem', fontSize: '0.76rem', fontWeight: 600, color: 'var(--accent-bright)' }}>
                +{hack.cadrBoost} m³/h CADR boost
              </p>
            )}
          </div>
        ))}
      </div>
    </section>
  )
}

function CostBadge({ tier }: { tier: 'free' | 'low' | 'medium' }) {
  const map = {
    free: ['Free', 'var(--good)'],
    low: ['Low cost', 'var(--moderate)'],
    medium: ['Medium cost', '#f97316'],
  } as const
  const [label, color] = map[tier]
  return (
    <span
      style={{
        fontSize: '0.72rem',
        fontWeight: 600,
        background: 'var(--bg-2)',
        color,
        border: '1px solid var(--border)',
        borderRadius: 20,
        padding: '0.15rem 0.6rem',
        whiteSpace: 'nowrap',
      }}
    >
      {label}
    </span>
  )
}
