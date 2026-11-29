import { useState, useEffect, useCallback } from 'react'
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
    } catch {
      // fallback
    }
  }
  // User's physical location baseline (Alandi / Pune)
  return { lat: 18.6778, lon: 73.8969, name: 'Alandi, Pune, Maharashtra, India' }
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
      try {
        localStorage.setItem(SAVED_LOCATION_KEY, JSON.stringify(loc))
      } catch {}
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
      try {
        localStorage.setItem(SAVED_LOCATION_KEY, JSON.stringify(loc))
      } catch {}
      const data = await fetchAirQuality(loc.lat, loc.lon)
      setReadings(data)
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    // 1. Immediately fetch real data for the initial location (from localStorage or Alandi baseline)
    const initial = getInitialLocation()
    fetchAirQuality(initial.lat, initial.lon).then((data) => {
      setReadings(data)
      setLoading(false)
    })

    // 2. Query live GPS/IP to pinpoint the user's latest physical position and update seamlessly
    getCurrentCoords().then((loc) => {
      if (loc.name !== initial.name || Math.abs(loc.lat - initial.lat) > 0.01) {
        setLocation(loc)
        try {
          localStorage.setItem(SAVED_LOCATION_KEY, JSON.stringify(loc))
        } catch {}
        fetchAirQuality(loc.lat, loc.lon).then(setReadings)
      }
    })
  }, [])

  const tabs: { id: Tab; label: string }[] = [
    { id: 'dashboard', label: 'Air Quality' },
    { id: 'routine', label: 'Daily Routine' },
    { id: 'iaq', label: 'Indoor Air' },
    { id: 'impact', label: 'My Impact' },
    { id: 'advisor', label: 'AI Advisor' },
  ]

  return (
    <div className="app">
      <Header
        location={location.name}
        onRefresh={() => selectLocation(location)}
        onSelectCity={selectLocation}
        onUseGps={loadData}
        loading={loading}
      />
      <main className="main-content" role="main">
        <PersonaSetup persona={persona} onChange={setPersona} score={personaScore} />

        <nav aria-label="App sections" style={{ display: 'flex', gap: '0.5rem', margin: '1.5rem 0 1rem', flexWrap: 'wrap' }}>
          {tabs.map((tab) => (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id)}
              className={`btn ${activeTab === tab.id ? 'btn-primary' : 'btn-ghost'}`}
              aria-current={activeTab === tab.id ? 'page' : undefined}
            >
              {tab.label}
            </button>
          ))}
        </nav>

        {activeTab === 'dashboard' && (
          <TelemetryDashboard readings={readings} loading={loading} />
        )}
        {activeTab === 'routine' && routine && currentReading && (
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
      </main>
    </div>
  )
}
