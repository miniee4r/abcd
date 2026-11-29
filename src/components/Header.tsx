import { useState, useEffect, useRef } from 'react'
import { POPULAR_CITIES, searchGlobalCities, isValidCityQuery } from '../api/airQuality'
import {
  PinIcon,
  GpsIcon,
  RefreshIcon,
  SearchIcon,
  InfoIcon,
  CloseIcon,
  AlertTriangleIcon,
  SparklesIcon,
} from './Icons'

interface HeaderProps {
  location: string
  onRefresh: () => void
  onSelectCity: (city: { name: string; lat: number; lon: number }) => void
  onUseGps: () => void
  loading: boolean
}

export default function Header({
  location,
  onRefresh,
  onSelectCity,
  onUseGps,
  loading,
}: HeaderProps) {
  const [query, setQuery] = useState('')
  const [results, setResults] = useState<
    Array<{ name: string; country: string; admin1?: string; lat: number; lon: number; population?: number }>
  >([])
  const [searching, setSearching] = useState(false)
  const [showDropdown, setShowDropdown] = useState(false)
  const [inputError, setInputError] = useState<string | null>(null)
  const [showSourcesModal, setShowSourcesModal] = useState(false)

  const dropdownRef = useRef<HTMLDivElement>(null)
  const sourcesTriggerRef = useRef<HTMLButtonElement>(null)
  const modalCloseRef = useRef<HTMLButtonElement>(null)

  useEffect(() => {
    setInputError(null)
    if (!query.trim() || query.trim().length < 2) {
      setResults([])
      setSearching(false)
      setShowDropdown(false)
      return
    }

    if (!isValidCityQuery(query)) {
      setResults([])
      setSearching(false)
      setShowDropdown(true)
      return
    }

    const controller = new AbortController()
    const timer = setTimeout(async () => {
      setSearching(true)
      try {
        const res = await searchGlobalCities(query, controller.signal)
        if (!controller.signal.aborted) {
          setResults(res)
          setSearching(false)
          setShowDropdown(true)
        }
      } catch (err) {
        if (!(err instanceof Error && err.name === 'AbortError')) {
          setSearching(false)
        }
      }
    }, 250)

    return () => {
      clearTimeout(timer)
      controller.abort()
    }
  }, [query])

  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setShowDropdown(false)
      }
    }
    document.addEventListener('mousedown', handleClickOutside)
    return () => document.removeEventListener('mousedown', handleClickOutside)
  }, [])

  // Accessible modal lifecycle: focus close button on open, Escape to close, restore focus
  useEffect(() => {
    if (!showSourcesModal) return
    modalCloseRef.current?.focus()
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setShowSourcesModal(false)
        sourcesTriggerRef.current?.focus()
      }
    }
    document.addEventListener('keydown', handleEsc)
    return () => document.removeEventListener('keydown', handleEsc)
  }, [showSourcesModal])

  const closeSourcesModal = () => {
    setShowSourcesModal(false)
    sourcesTriggerRef.current?.focus()
  }

  const handleSelectCity = (city: { name: string; admin1?: string; country: string; lat: number; lon: number }) => {
    onSelectCity({
      name: `${city.name}${city.admin1 ? `, ${city.admin1}` : ''}, ${city.country}`,
      lat: city.lat,
      lon: city.lon,
    })
    setShowDropdown(false)
    setQuery('')
    setInputError(null)
  }

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter') {
      e.preventDefault()
      if (results.length > 0) {
        handleSelectCity(results[0])
      } else if (query.trim().length > 0) {
        setInputError(`Cannot find "${query.trim()}". Please enter a valid geographic city or town name.`)
        setShowDropdown(true)
      }
    } else if (e.key === 'Escape') {
      setShowDropdown(false)
    }
  }

  return (
    <header
      style={{
        background: 'rgba(12, 20, 39, 0.92)',
        backdropFilter: 'blur(12px)',
        borderBottom: '1px solid var(--border)',
        padding: '0.85rem 1.5rem',
        position: 'sticky',
        top: 0,
        zIndex: 50,
      }}
    >
      <div
        style={{
          maxWidth: 1200,
          margin: '0 auto',
          display: 'flex',
          flexDirection: 'column',
          gap: '0.8rem',
        }}
      >
        {/* Top bar */}
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '0.75rem' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
            <svg width="30" height="30" viewBox="0 0 28 28" fill="none" aria-hidden="true">
              <circle cx="14" cy="14" r="12.5" stroke="#3b82f6" strokeWidth="1.5" />
              <path d="M14 4.5 L18 14 L14 12 L10 14 Z" fill="#60a5fa" />
              <path d="M14 23.5 L10 14 L14 16 L18 14 Z" fill="rgba(59, 130, 246, 0.3)" />
              <circle cx="14" cy="14" r="2" fill="#3b82f6" />
            </svg>
            <div>
              <h1 style={{ fontSize: '1.15rem', fontWeight: 700, lineHeight: 1.15 }}>AeroVane</h1>
              <p style={{ fontSize: '0.7rem', color: 'var(--text-muted)', letterSpacing: '0.07em', textTransform: 'uppercase' }}>
                Urban Winter Smog & Air Safety
              </p>
            </div>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '0.55rem', flexWrap: 'wrap' }}>
            <span
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '0.4rem',
                fontSize: '0.83rem',
                color: 'var(--text-primary)',
                fontWeight: 500,
                background: 'var(--bg-2)',
                padding: '0.38rem 0.8rem',
                borderRadius: 20,
                border: '1px solid var(--border)',
              }}
            >
              <PinIcon style={{ color: 'var(--accent-bright)' }} />
              {location}
            </span>

            <button
              type="button"
              onClick={onUseGps}
              className="btn btn-ghost"
              disabled={loading}
              style={{ fontSize: '0.8rem', padding: '0.35rem 0.75rem' }}
            >
              <GpsIcon />
              My Location
            </button>

            <button
              type="button"
              onClick={onRefresh}
              className="btn btn-ghost"
              disabled={loading}
              style={{ fontSize: '0.8rem', padding: '0.35rem 0.75rem' }}
            >
              <RefreshIcon className={loading ? 'spin' : undefined} />
              {loading ? 'Updating…' : 'Refresh'}
            </button>

            <button
              ref={sourcesTriggerRef}
              type="button"
              onClick={() => setShowSourcesModal(true)}
              className="btn btn-ghost"
              style={{ fontSize: '0.8rem', padding: '0.35rem 0.75rem', color: 'var(--accent-bright)' }}
            >
              <InfoIcon />
              Data Sources
            </button>
          </div>
        </div>

        {/* Global city search & quick picks */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', flexWrap: 'wrap', position: 'relative' }} ref={dropdownRef}>
          <div style={{ flex: '1 1 300px', position: 'relative' }}>
            <div style={{ position: 'relative', display: 'flex', alignItems: 'center' }}>
              <SearchIcon
                style={{
                  position: 'absolute',
                  left: 11,
                  color: 'var(--text-muted)',
                  pointerEvents: 'none',
                }}
              />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                onFocus={() => query.trim().length >= 2 && setShowDropdown(true)}
                onKeyDown={handleKeyDown}
                placeholder="Search any verified city worldwide (e.g. Alandi, Pune, London, Tokyo)..."
                aria-label="Search city anywhere in the world"
                aria-invalid={Boolean(inputError)}
                style={{
                  width: '100%',
                  minHeight: 38,
                  background: 'var(--bg-2)',
                  border: inputError ? '1px solid var(--unhealthy)' : '1px solid var(--border)',
                  borderRadius: 'var(--radius-sm)',
                  padding: '0.45rem 2.1rem 0.45rem 2.15rem',
                  color: 'var(--text-primary)',
                  fontFamily: 'var(--font)',
                  fontSize: '0.85rem',
                }}
              />
              {query && (
                <button
                  type="button"
                  onClick={() => {
                    setQuery('')
                    setResults([])
                    setInputError(null)
                    setShowDropdown(false)
                  }}
                  aria-label="Clear city search query"
                  style={{
                    position: 'absolute',
                    right: 6,
                    display: 'inline-flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    width: 26,
                    height: 26,
                    background: 'transparent',
                    border: 'none',
                    borderRadius: 6,
                    color: 'var(--text-muted)',
                    cursor: 'pointer',
                  }}
                >
                  <CloseIcon />
                </button>
              )}
            </div>

            {inputError && (
              <p role="alert" style={{ margin: '5px 0 0', fontSize: '0.78rem', color: '#fca5a5', display: 'flex', alignItems: 'center', gap: 5 }}>
                <AlertTriangleIcon width={14} height={14} />
                {inputError}
              </p>
            )}

            {/* Autocomplete Dropdown */}
            {showDropdown && query.trim().length >= 2 && (
              <div
                role="region"
                aria-label="City search results"
                style={{
                  position: 'absolute',
                  top: '100%',
                  left: 0,
                  right: 0,
                  marginTop: 6,
                  background: 'var(--bg-card)',
                  border: '1px solid var(--border-strong)',
                  borderRadius: 'var(--radius-sm)',
                  boxShadow: 'var(--shadow-card)',
                  zIndex: 100,
                  maxHeight: 260,
                  overflowY: 'auto',
                }}
              >
                {searching ? (
                  <div style={{ padding: '0.75rem 1rem', color: 'var(--text-muted)', fontSize: '0.82rem' }}>
                    Searching verified global database…
                  </div>
                ) : !isValidCityQuery(query) ? (
                  <div style={{ padding: '0.75rem 1rem', color: '#fca5a5', fontSize: '0.82rem', display: 'flex', alignItems: 'center', gap: 6 }}>
                    <AlertTriangleIcon width={15} height={15} />
                    Enter a valid geographic city name with letters (e.g. Alandi, Mumbai, Tokyo).
                  </div>
                ) : results.length === 0 ? (
                  <div style={{ padding: '0.75rem 1rem', color: '#fca5a5', fontSize: '0.82rem', display: 'flex', alignItems: 'center', gap: 6 }}>
                    <AlertTriangleIcon width={15} height={15} />
                    <span>
                      No verified city found for <strong>&ldquo;{query}&rdquo;</strong>. Try another spelling or a quick pick.
                    </span>
                  </div>
                ) : (
                  results.map((city, idx) => (
                    <button
                      key={`${city.lat}-${city.lon}-${idx}`}
                      type="button"
                      onClick={() => handleSelectCity(city)}
                      style={{
                        width: '100%',
                        textAlign: 'left',
                        background: 'transparent',
                        border: 'none',
                        borderBottom: idx < results.length - 1 ? '1px solid var(--border)' : 'none',
                        padding: '0.55rem 0.85rem',
                        color: 'var(--text-primary)',
                        cursor: 'pointer',
                        fontSize: '0.85rem',
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        fontFamily: 'var(--font)',
                      }}
                      onMouseEnter={(e) => { e.currentTarget.style.background = 'var(--bg-2)' }}
                      onMouseLeave={(e) => { e.currentTarget.style.background = 'transparent' }}
                    >
                      <span>
                        <strong>{city.name}</strong>
                        {city.admin1 ? `, ${city.admin1}` : ''}, {city.country}
                        {city.population ? (
                          <span
                            className="tabular"
                            style={{
                              marginLeft: 8,
                              fontSize: '0.72rem',
                              color: 'var(--accent-bright)',
                              background: 'var(--accent-glow)',
                              padding: '0.1rem 0.45rem',
                              borderRadius: 10,
                              fontWeight: 600,
                            }}
                          >
                            {city.population >= 1_000_000
                              ? `${(city.population / 1_000_000).toFixed(1)}M`
                              : `${Math.round(city.population / 1_000)}k`}
                          </span>
                        ) : null}
                      </span>
                      <span className="tabular" style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>
                        {city.lat.toFixed(2)}, {city.lon.toFixed(2)}
                      </span>
                    </button>
                  ))
                )}
              </div>
            )}
          </div>

          {/* Quick city pills */}
          <div style={{ display: 'flex', gap: '0.35rem', flexWrap: 'wrap', alignItems: 'center' }}>
            <span className="label" style={{ marginRight: 2 }}>Quick picks</span>
            {POPULAR_CITIES.map((c) => (
              <button
                key={c.name}
                type="button"
                onClick={() => onSelectCity({ name: `${c.name}, ${c.country}`, lat: c.lat, lon: c.lon })}
                className="btn btn-ghost"
                style={{ fontSize: '0.76rem', minHeight: 30, padding: '0.2rem 0.6rem', borderRadius: 16 }}
              >
                {c.name}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Data Sources Provenance Modal */}
      {showSourcesModal && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="sources-modal-title"
          style={{
            position: 'fixed',
            inset: 0,
            background: 'rgba(4, 7, 16, 0.78)',
            backdropFilter: 'blur(6px)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            zIndex: 1000,
            padding: '1rem',
          }}
          onClick={closeSourcesModal}
        >
          <div
            className="panel-enter"
            onClick={(e) => e.stopPropagation()}
            style={{
              background: 'var(--bg-1)',
              border: '1px solid var(--border-strong)',
              borderRadius: 'var(--radius)',
              maxWidth: 560,
              width: '100%',
              padding: '1.5rem',
              boxShadow: 'var(--shadow-card)',
              maxHeight: '90vh',
              overflowY: 'auto',
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem' }}>
              <h2 id="sources-modal-title" style={{ margin: 0, display: 'flex', alignItems: 'center', gap: 8 }}>
                <InfoIcon style={{ color: 'var(--accent-bright)' }} />
                Real-Time Data Sources
              </h2>
              <button
                ref={modalCloseRef}
                type="button"
                onClick={closeSourcesModal}
                className="btn btn-ghost"
                aria-label="Close data sources dialog"
                style={{ padding: '0.3rem 0.55rem' }}
              >
                <CloseIcon />
              </button>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.85rem', fontSize: '0.85rem', color: 'var(--text-secondary)' }}>
              <div style={{ background: 'var(--bg-2)', padding: '0.85rem 1rem', borderRadius: 'var(--radius-sm)', border: '1px solid var(--border)' }}>
                <h3 style={{ color: 'var(--accent-bright)' }}>1. Air Quality Telemetry & Forecasts</h3>
                <p className="prose">
                  <strong>Open-Meteo Air Quality API</strong> backed by European Union <strong>Copernicus (CAMS)</strong> and <strong>NOAA GFS</strong> atmospheric chemical dispersion models. Delivers hourly PM2.5, PM10, NO₂, SO₂, CO, US AQI, and EU AQI.
                </p>
              </div>

              <div style={{ background: 'var(--bg-2)', padding: '0.85rem 1rem', borderRadius: 'var(--radius-sm)', border: '1px solid var(--border)' }}>
                <h3 style={{ color: 'var(--good)' }}>2. Global City Search & Coordinates</h3>
                <p className="prose">
                  <strong>Open-Meteo Geocoding API & GeoNames</strong> sorted deterministically by verified municipal population.
                </p>
              </div>

              <div style={{ background: 'var(--bg-2)', padding: '0.85rem 1rem', borderRadius: 'var(--radius-sm)', border: '1px solid var(--border)' }}>
                <h3 style={{ color: 'var(--moderate)' }}>3. Locality Hierarchy & Reverse Geocoding</h3>
                <p className="prose">
                  <strong>OpenStreetMap Nominatim</strong> resolving municipal towns, villages, suburbs, and districts accurately (with BigDataCloud fallback).
                </p>
              </div>

              <div style={{ background: 'var(--bg-2)', padding: '0.85rem 1rem', borderRadius: 'var(--radius-sm)', border: '1px solid var(--border)' }}>
                <h3 style={{ color: '#c084fc', display: 'flex', alignItems: 'center', gap: 6 }}>
                  <SparklesIcon width={15} height={15} />
                  4. AI Air Safety Advisor
                </h3>
                <p className="prose">
                  <strong>Google Gemini (gemini-3.5-flash)</strong> via the official <code>@google/genai</code> SDK, calibrated to EPA and WHO safety guardrails.
                </p>
              </div>
            </div>

            <div style={{ marginTop: '1.25rem', textAlign: 'right' }}>
              <button type="button" onClick={closeSourcesModal} className="btn btn-primary">
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </header>
  )
}
