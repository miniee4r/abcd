import { Component, useState, useEffect, useCallback, type ReactNode } from 'react'
import type { AqiReading, FamilyPersona } from './api/types'
import { fetchAirQuality, getCurrentCoords, getCurrentHourReading } from './api/airQuality'
import { scorePersona, DEFAULT_PERSONA } from './core/personaEngine'
import { buildDailyRoutine } from './core/routineOptimizer'
import { calculateImpact } from './core/impactCalculator'
import Header from './components/Header'
import TelemetryDashboard from './components/TelemetryDashboard'
import PersonaSetup from './components/PersonaSetup'
import RoutinePlanner from './components/RoutinePlanner'
import IaqHacksGrid from './components/IaqHacksGrid'
import ImpactMetrics from './components/ImpactMetrics'
import AdvisorChat from './components/AdvisorChat'

type Tab = 'dashboard' | 'routine' | 'iaq' | 'impact' | 'advisor'

const SAVED_LOCATION_KEY = 'aerovane_user_location'

function getInitialLocation(): { lat: number; lon: number; name: string } {
  if (typeof window !== 'undefined') {
    try {
      const saved = localStorage.getItem(SAVED_LOCATION_KEY)
      if (saved) {
        const parsed = JSON.parse(saved)
        if (typeof parsed.lat === 'number' && typeof parsed.lon === 'number' && parsed.name) {
          return parsed
        }
      }
    } catch (err) {
      console.debug('[Storage] Could not parse saved location:', err)
    }
  }
  return { lat: 18.6778, lon: 73.8969, name: 'Alandi, Pune, Maharashtra, India' }
}

function saveLocation(loc: { lat: number; lon: number; name: string }) {
  try {
    localStorage.setItem(SAVED_LOCATION_KEY, JSON.stringify(loc))
  } catch (err) {
    console.debug('[Storage] Could not persist location:', err)
  }
}

class ErrorBoundary extends Component<{ children: ReactNode }, { hasError: boolean }> {
  state = { hasError: false }

  static getDerivedStateFromError() {
    return { hasError: true }
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="card" role="alert" style={{ margin: '2rem auto', maxWidth: 520, textAlign: 'center' }}>
          <h2>Something went wrong</h2>
          <p style={{ color: 'var(--text-secondary)', marginBottom: '1rem', fontSize: '0.9rem' }}>
            Unable to render this telemetry panel. Reload to restore your session.
          </p>
          <button type="button" className="btn btn-primary" onClick={() => this.setState({ hasError: false })}>
            Try Again
          </button>
        </div>
      )
    }
    return this.props.children
  }
}

export default function App() {
  const [readings, setReadings] = useState<AqiReading[]>([])
  const [persona, setPersona] = useState<FamilyPersona>(DEFAULT_PERSONA)
  const [activeTab, setActiveTab] = useState<Tab>('dashboard')
  const [loading, setLoading] = useState(true)
  const [location, setLocation] = useState<{ lat: number; lon: number; name: string }>(getInitialLocation)

  const personaScore = scorePersona(persona)
  const routine = readings.length > 0 ? buildDailyRoutine(readings, personaScore) : null
  const impactMetrics = readings.length > 0
    ? calculateImpact(readings, 2, routine?.safeWindows.length ?? 0, ['carToPublicTransit'])
    : null
  const currentReading = getCurrentHourReading(readings) || readings[0] || null

  const loadData = useCallback(async () => {
    setLoading(true)
    try {
      const loc = await getCurrentCoords()
      setLocation(loc)
      saveLocation(loc)
      const data = await fetchAirQuality(loc.lat, loc.lon)
      setReadings(data)
    } catch (err) {
      console.warn('[LOAD_DATA_ERROR]', err)
    } finally {
      setLoading(false)
    }
  }, [])

  const selectLocation = useCallback(async (loc: { name: string; lat: number; lon: number }) => {
    setLoading(true)
    try {
      setLocation(loc)
      saveLocation(loc)
      const data = await fetchAirQuality(loc.lat, loc.lon)
      setReadings(data)
    } catch (err) {
      console.warn('[SELECT_LOCATION_ERROR]', err)
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    const controller = new AbortController()
    const initial = getInitialLocation()

    fetchAirQuality(initial.lat, initial.lon, controller.signal)
      .then((data) => {
        if (!controller.signal.aborted) {
          setReadings(data)
          setLoading(false)
        }
      })
      .catch((err) => {
        if (!(err instanceof Error && err.name === 'AbortError')) {
          setLoading(false)
        }
      })

    getCurrentCoords()
      .then(async (loc) => {
        if (controller.signal.aborted) return
        if (loc.name !== initial.name || Math.abs(loc.lat - initial.lat) > 0.01) {
          setLocation(loc)
          saveLocation(loc)
          const updated = await fetchAirQuality(loc.lat, loc.lon, controller.signal)
          if (!controller.signal.aborted) setReadings(updated)
        }
      })
      .catch((err) => {
        if (!(err instanceof Error && err.name === 'AbortError')) {
          console.debug('[AutoGeolocation] Background update skipped:', err)
        }
      })

    return () => controller.abort()
  }, [])

  const tabs: { id: Tab; label: string }[] = [
    { id: 'dashboard', label: 'Air Quality' },
    { id: 'routine', label: 'Daily Routine' },
    { id: 'iaq', label: 'Indoor Air' },
    { id: 'impact', label: 'My Impact' },
    { id: 'advisor', label: 'AI Advisor' },
  ]

  const handleTabKeyDown = (e: React.KeyboardEvent, idx: number) => {
    if (e.key === 'ArrowRight') {
      e.preventDefault()
      setActiveTab(tabs[(idx + 1) % tabs.length].id)
    } else if (e.key === 'ArrowLeft') {
      e.preventDefault()
      setActiveTab(tabs[(idx - 1 + tabs.length) % tabs.length].id)
    }
  }

  return (
    <div className="app">
      <a href="#main-content" className="skip-link">
        Skip to main content
      </a>

      <Header
        location={location.name}
        onRefresh={() => selectLocation(location)}
        onSelectCity={selectLocation}
        onUseGps={loadData}
        loading={loading}
      />

      <main id="main-content" className="main-content" role="main" tabIndex={-1}>
        <ErrorBoundary>
          <PersonaSetup persona={persona} onChange={setPersona} score={personaScore} />

          <div role="tablist" aria-label="App sections" className="tablist">
            {tabs.map((tab, idx) => (
              <button
                key={tab.id}
                type="button"
                role="tab"
                id={`tab-${tab.id}`}
                aria-selected={activeTab === tab.id}
                aria-controls={`panel-${tab.id}`}
                tabIndex={activeTab === tab.id ? 0 : -1}
                className="tab-btn"
                onClick={() => setActiveTab(tab.id)}
                onKeyDown={(e) => handleTabKeyDown(e, idx)}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <div role="tabpanel" id={`panel-${activeTab}`} aria-labelledby={`tab-${activeTab}`}>
            {activeTab === 'dashboard' && (
              <TelemetryDashboard readings={readings} loading={loading} />
            )}
            {activeTab === 'routine' && routine && (
              <RoutinePlanner routine={routine} personaScore={personaScore} />
            )}
            {activeTab === 'iaq' && <IaqHacksGrid />}
            {activeTab === 'impact' && impactMetrics && (
              <ImpactMetrics metrics={impactMetrics} />
            )}
            {activeTab === 'advisor' && currentReading && (
              <AdvisorChat
                currentReading={currentReading}
                persona={persona}
                personaScore={personaScore}
              />
            )}
          </div>
        </ErrorBoundary>
      </main>
    </div>
  )
}
