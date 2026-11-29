import type { ReactNode } from 'react'
import type { ImpactMetrics as Metrics } from '../api/types'
import { LungsIcon, LeafIcon, HeartPulseIcon, CheckCircleIcon } from './Icons'

interface Props {
  metrics: Metrics
}

export default function ImpactMetrics({ metrics }: Props) {
  return (
    <section aria-label="Your health and environmental impact" className="panel-enter">
      <h2>Daily Health &amp; Emissions Impact</h2>
      <p className="prose" style={{ color: 'var(--text-secondary)', fontSize: '0.9rem', marginBottom: '1.25rem' }}>
        Estimated exposure reduction based on your optimized daily schedule versus an unoptimized urban baseline.
      </p>
      <div className="grid-2">
        <MetricCard
          icon={<LungsIcon />}
          label="PM2.5 Exposure Saved"
          value={`${metrics.pm25ExposureReductionUgh}`}
          unit="μg/m³·h"
          detail="Fine particulate inhalation avoided today compared to baseline outdoor exposure."
          color="#60a5fa"
        />
        <MetricCard
          icon={<LeafIcon />}
          label="CO₂e Emissions Saved"
          value={`${metrics.co2eSavedKgPerDay}`}
          unit="kg today"
          detail="Carbon footprint reduction from low-emission commute and clean transport choices."
          color="#22c55e"
        />
        <MetricCard
          icon={<HeartPulseIcon />}
          label="Health Risk Reduction"
          value={`${metrics.healthRiskDeltaPercent}%`}
          unit=""
          detail="Estimated cardiovascular and respiratory risk delta from EPA exposure-response models."
          color="#f97316"
        />
        <MetricCard
          icon={<CheckCircleIcon width={22} height={22} />}
          label="Safe Windows Scheduled"
          value={`${metrics.activitiesOptimized}`}
          unit="today"
          detail="Outdoor hours aligned below your household vulnerability threshold."
          color="#a78bfa"
        />
      </div>
      <p className="prose" style={{ fontSize: '0.76rem', color: 'var(--text-muted)', marginTop: '1.35rem', lineHeight: 1.55 }}>
        Disclaimer: Health impact estimates are educational and based on EPA linear exposure-response functions.
        They do not constitute medical advice; consult a healthcare professional for symptoms.
      </p>
    </section>
  )
}

function MetricCard({
  icon,
  label,
  value,
  unit,
  detail,
  color,
}: {
  icon: ReactNode
  label: string
  value: string
  unit: string
  detail: string
  color: string
}) {
  return (
    <div className="card card-interactive" style={{ borderColor: `${color}38` }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem', marginBottom: '0.65rem' }}>
        <span
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            justifyContent: 'center',
            width: 36,
            height: 36,
            borderRadius: 10,
            background: `${color}18`,
            border: `1px solid ${color}35`,
            color,
          }}
        >
          {icon}
        </span>
        <p className="label">{label}</p>
      </div>
      <p className="tabular" style={{ fontSize: '2.1rem', fontWeight: 700, color, lineHeight: 1.1 }}>
        {value}
        {unit && (
          <span style={{ fontSize: '0.85rem', fontWeight: 400, color: 'var(--text-secondary)', marginLeft: 5 }}>
            {unit}
          </span>
        )}
      </p>
      <p style={{ fontSize: '0.82rem', color: 'var(--text-secondary)', marginTop: '0.5rem', lineHeight: 1.45 }}>
        {detail}
      </p>
    </div>
  )
}
