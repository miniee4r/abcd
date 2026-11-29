import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, fireEvent } from '@testing-library/react'
import Header from '../components/Header'
import PersonaSetup from '../components/PersonaSetup'
import TelemetryDashboard from '../components/TelemetryDashboard'
import IaqHacksGrid from '../components/IaqHacksGrid'
import { generateMockReadings } from '../api/airQuality'
import { DEFAULT_PERSONA, scorePersona } from '../core/personaEngine'

beforeEach(() => {
  vi.restoreAllMocks()
})

describe('Header UI & Accessibility', () => {
  it('displays current location and quick picks cleanly without emojis', () => {
    const onSelect = vi.fn()
    render(
      <Header
        location="Alandi, Pune, Maharashtra, India"
        onRefresh={vi.fn()}
        onSelectCity={onSelect}
        onUseGps={vi.fn()}
        loading={false}
      />
    )
    expect(screen.getByText('Alandi, Pune, Maharashtra, India')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Pune' }))
    expect(onSelect).toHaveBeenCalledWith(expect.objectContaining({ name: 'Pune, India' }))
  })

  it('rejects garbage numeric search queries and blocks Enter submission', () => {
    const onSelect = vi.fn()
    render(
      <Header
        location="Alandi, Pune, Maharashtra, India"
        onRefresh={vi.fn()}
        onSelectCity={onSelect}
        onUseGps={vi.fn()}
        loading={false}
      />
    )
    const input = screen.getByLabelText('Search city anywhere in the world')
    fireEvent.change(input, { target: { value: '123456' } })
    expect(screen.getByText(/Enter a valid geographic city name with letters/i)).toBeInTheDocument()

    fireEvent.keyDown(input, { key: 'Enter' })
    expect(screen.getByRole('alert')).toHaveTextContent('Cannot find "123456"')
    expect(onSelect).not.toHaveBeenCalled()
  })

  it('opens Data Sources modal, closes on Escape, and restores focus to trigger', () => {
    render(
      <Header
        location="Alandi, Pune, Maharashtra, India"
        onRefresh={vi.fn()}
        onSelectCity={vi.fn()}
        onUseGps={vi.fn()}
        loading={false}
      />
    )
    const trigger = screen.getByRole('button', { name: /Data Sources/i })
    fireEvent.click(trigger)
    expect(screen.getByRole('dialog')).toBeInTheDocument()
    expect(screen.getByText(/Copernicus \(CAMS\)/i)).toBeInTheDocument()

    fireEvent.keyDown(document, { key: 'Escape' })
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(document.activeElement).toBe(trigger)
  })
})

describe('PersonaSetup accessibility', () => {
  it('uses semantic toggle button with aria-expanded (no clickable div)', () => {
    const onChange = vi.fn()
    const score = scorePersona(DEFAULT_PERSONA)
    render(<PersonaSetup persona={DEFAULT_PERSONA} score={score} onChange={onChange} />)

    const toggleBtn = screen.getByRole('button', { name: /Adjust Profile/i })
    expect(toggleBtn).toHaveAttribute('aria-expanded', 'false')
    fireEvent.click(toggleBtn)
    expect(toggleBtn).toHaveAttribute('aria-expanded', 'true')

    const asthmaCheckbox = screen.getByLabelText('Asthma')
    fireEvent.click(asthmaCheckbox)
    expect(onChange).toHaveBeenCalledWith(expect.objectContaining({ hasAsthma: true }))
  })
})

describe('TelemetryDashboard rendering', () => {
  it('renders loading skeleton cleanly with aria-busy', () => {
    render(<TelemetryDashboard readings={[]} loading={true} />)
    expect(screen.getByLabelText('Air quality loading')).toHaveAttribute('aria-busy', 'true')
  })

  it('renders deterministic telemetry values and 24-hour forecast', () => {
    const readings = generateMockReadings(18.6778, 73.8969, 1_700_000_000_000)
    render(<TelemetryDashboard readings={readings} loading={false} />)
    expect(screen.getByText('LIVE TELEMETRY')).toBeInTheDocument()
    expect(screen.getByText('24-Hour Dispersion Forecast')).toBeInTheDocument()
  })
})

describe('IaqHacksGrid CADR calculator boundaries', () => {
  it('updates required CADR safely when room dimensions change', () => {
    render(<IaqHacksGrid />)
    expect(screen.getByText(/270 m³\/h/i)).toBeInTheDocument()
    const lengthInput = screen.getByLabelText('Length (m)')
    fireEvent.change(lengthInput, { target: { value: '10' } })
    expect(screen.getByText(/540 m³\/h/i)).toBeInTheDocument()
  })
})
