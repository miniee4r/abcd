import { useState, useEffect, useRef } from 'react'
import { POPULAR_CITIES, searchGlobalCities, isValidCityQuery } from '../api/airQuality'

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
  const [results, setResults] = useState<Array<{ name: string; country: string; admin1?: string; lat: number; lon: number; population?: number }>>([])
  const [searching, setSearching] = useState(false)
  const [showDropdown, setShowDropdown] = useState(false)
  const [inputError, setInputError] = useState<string | null>(null)
  const [showSourcesModal, setShowSourcesModal] = useState(false)
  const dropdownRef = useRef<HTMLDivElement>(null)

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

    const timer = setTimeout(async () => {
      setSearching(true)
      const res = await searchGlobalCities(query)
      setResults(res)
      setSearching(false)
      setShowDropdown(true)
    }, 250)

    return () => clearTimeout(timer)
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
        background: 'var(--bg-1)',
        borderBottom: '1px solid var(--border)',
        padding: '0.75rem 1.5rem',
      }}
    >
      <div
        style={{
          maxWidth: 1200,
          margin: '0 auto',
          display: 'flex',
          flexDirection: 'column',
          gap: '0.75rem',
        }}
      >
        {/* Top bar */}
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '0.75rem' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
            <svg width="28" height="28" viewBox="0 0 28 28" fill="none" aria-hidden="true">
              <circle cx="14" cy="14" r="13" stroke="#3b82f6" strokeWidth="1.5" />
              <path d="M14 4 L18 14 L14 12 L10 14 Z" fill="#3b82f6" />
              <path d="M14 24 L10 14 L14 16 L18 14 Z" fill="#3b82f640" />
              <circle cx="14" cy="14" r="2" fill="#3b82f6" />
            </svg>
            <div>
              <h1 style={{ fontSize: '1.15rem', fontWeight: 700, lineHeight: 1.2 }}>AeroVane</h1>
              <p style={{ fontSize: '0.7rem', color: 'var(--text-muted)', letterSpacing: '0.05em' }}>
                GLOBAL WINTER SMOG & AIR QUALITY ASSISTANT
              </p>
            </div>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', flexWrap: 'wrap' }}>
            <span style={{ fontSize: '0.85rem', color: 'var(--text-primary)', fontWeight: 500, background: 'var(--bg-2)', padding: '0.3rem 0.75rem', borderRadius: 20, border: '1px solid var(--border)' }}>
              📍 {location}
            </span>
            <button
              onClick={onUseGps}
              className="btn btn-ghost"
              aria-label="Detect my GPS location"
              disabled={loading}
              style={{ fontSize: '0.8rem', padding: '0.35rem 0.75rem' }}
            >
              🎯 My Location
            </button>
            <button
              onClick={onRefresh}
              className="btn btn-ghost"
              aria-label="Refresh air quality data"
              disabled={loading}
              style={{ fontSize: '0.8rem', padding: '0.35rem 0.75rem' }}
            >
              {loading ? '⟳ Loading…' : '⟳ Refresh'}
            </button>
            <button
              onClick={() => setShowSourcesModal(true)}
              className="btn btn-ghost"
              aria-label="View API data sources"
              style={{ fontSize: '0.8rem', padding: '0.35rem 0.75rem', color: '#60a5fa', borderColor: '#3b82f640' }}
            >
              ℹ️ Data Sources
            </button>
          </div>
        </div>

        {/* Global city search & quick picks */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', flexWrap: 'wrap', position: 'relative' }} ref={dropdownRef}>
          <div style={{ flex: '1 1 300px', position: 'relative' }}>
            <div style={{ position: 'relative', display: 'flex', alignItems: 'center' }}>
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                onFocus={() => query.trim().length >= 2 && setShowDropdown(true)}
                onKeyDown={handleKeyDown}
                placeholder="🔍 Search verified global cities (e.g. Alandi, Pune, London, Tokyo)..."
                aria-label="Search city anywhere in the world"
                style={{
                  width: '100%',
                  background: 'var(--bg-2)',
                  border: inputError ? '1px solid #ef4444' : '1px solid var(--border)',
                  borderRadius: 'var(--radius-sm)',
                  padding: '0.45rem 2rem 0.45rem 0.75rem',
                  color: 'var(--text-primary)',
                  fontFamily: 'var(--font)',
                  fontSize: '0.85rem',
                }}
              />
              {query && (
                <button
                  type="button"
                  onClick={() => { setQuery(''); setResults([]); setInputError(null); setShowDropdown(false) }}
                  aria-label="Clear city search query"
                  style={{
                    position: 'absolute',
                    right: 8,
                    background: 'transparent',
                    border: 'none',
                    color: 'var(--text-muted)',
                    cursor: 'pointer',
                    fontSize: '0.85rem',
                    padding: '2px 6px',
                  }}
                >
                  ✕
                </button>
              )}
            </div>

            {/* Error Message for invalid / garbage submission */}
            {inputError && (
              <p style={{ margin: '4px 0 0', fontSize: '0.75rem', color: '#ef4444' }}>
                ⚠️ {inputError}
              </p>
            )}

            {/* Autocomplete Dropdown */}
            {showDropdown && query.trim().length >= 2 && (
              <div
                style={{
                  position: 'absolute',
                  top: '100%',
                  left: 0,
                  right: 0,
                  marginTop: 4,
                  background: 'var(--bg-card)',
                  border: '1px solid var(--border)',
                  borderRadius: 'var(--radius-sm)',
                  boxShadow: '0 8px 24px rgba(0,0,0,0.5)',
                  zIndex: 100,
                  maxHeight: 240,
                  overflowY: 'auto',
                }}
              >
                {searching ? (
                  <div style={{ padding: '0.75rem', color: 'var(--text-muted)', fontSize: '0.8rem', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                    <span className="spinner" style={{ width: 14, height: 14 }} />
                    Searching verified global database…
                  </div>
                ) : !isValidCityQuery(query) ? (
                  <div style={{ padding: '0.75rem', color: '#ef4444', fontSize: '0.8rem', background: '#ef444415' }}>
                    ⚠️ Please enter a valid geographic name with letters (e.g., Alandi, Mumbai, New York).
                  </div>
                ) : results.length === 0 ? (
                  <div style={{ padding: '0.75rem', color: '#f87171', fontSize: '0.8rem', background: '#ef444410' }}>
                    ❌ No verified city found for "<strong>{query}</strong>". Please check spelling or select from quick picks below.
                  </div>
                ) : (
                  results.map((city, idx) => (
                    <button
                      key={`${city.lat}-${city.lon}-${idx}`}
                      onClick={() => handleSelectCity(city)}
                      style={{
                        width: '100%',
                        textAlign: 'left',
                        background: 'transparent',
                        border: 'none',
                        borderBottom: '1px solid var(--border)',
                        padding: '0.5rem 0.75rem',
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
                        <strong>{city.name}</strong>{city.admin1 ? `, ${city.admin1}` : ''}, {city.country}
                        {city.population ? (
                          <span style={{ marginLeft: 6, fontSize: '0.72rem', color: '#60a5fa', background: '#3b82f620', padding: '0.1rem 0.45rem', borderRadius: 10, fontWeight: 500 }}>
                            {city.population >= 1_000_000 ? `${(city.population / 1_000_000).toFixed(1)}M` : `${Math.round(city.population / 1_000)}k`}
                          </span>
                        ) : null}
                      </span>
                      <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>{city.lat.toFixed(2)}, {city.lon.toFixed(2)}</span>
                    </button>
                  ))
                )}
              </div>
            )}
          </div>

          {/* Quick city pills */}
          <div style={{ display: 'flex', gap: '0.4rem', flexWrap: 'wrap', alignItems: 'center' }}>
            <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>Quick picks:</span>
            {POPULAR_CITIES.map((c) => (
              <button
                key={c.name}
                onClick={() => onSelectCity({ name: `${c.name}, ${c.country}`, lat: c.lat, lon: c.lon })}
                className="btn btn-ghost"
                style={{ fontSize: '0.75rem', padding: '0.2rem 0.5rem', borderRadius: 14 }}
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
            background: 'rgba(0, 0, 0, 0.75)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            zIndex: 1000,
            padding: '1rem',
          }}
          onClick={() => setShowSourcesModal(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            style={{
              background: 'var(--bg-1)',
              border: '1px solid var(--border)',
              borderRadius: 'var(--radius)',
              maxWidth: 580,
              width: '100%',
              padding: '1.5rem',
              boxShadow: '0 20px 40px rgba(0,0,0,0.6)',
              maxHeight: '90vh',
              overflowY: 'auto',
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem' }}>
              <h2 id="sources-modal-title" style={{ fontSize: '1.15rem', fontWeight: 700, margin: 0 }}>
                🌍 Real-Time Data Sources & Provenance
              </h2>
              <button
                onClick={() => setShowSourcesModal(false)}
                className="btn btn-ghost"
                aria-label="Close modal"
                style={{ fontSize: '1rem', padding: '0.2rem 0.5rem' }}
              >
                ✕
              </button>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem', fontSize: '0.85rem', color: 'var(--text-secondary)' }}>
              <div style={{ background: 'var(--bg-2)', padding: '0.75rem 1rem', borderRadius: 'var(--radius-sm)', border: '1px solid var(--border)' }}>
                <h3 style={{ color: '#60a5fa', fontSize: '0.9rem', marginBottom: 4 }}>1. Real-Time Air Quality & Dispersion (AQI)</h3>
                <p style={{ margin: '0 0 6px' }}>
                  <strong>Provider:</strong> Open-Meteo Air Quality API
                </p>
                <p style={{ margin: 0 }}>
                  <strong>Scientific Foundation:</strong> European Union Copernicus Atmosphere Monitoring Service (CAMS), European Environment Agency (EEA), and NOAA GFS Atmospheric Chemical & Aerosol Dispersion Model. Delivers hourly readings for PM2.5, PM10, NO₂, SO₂, CO, and US AQI calibrated to EPA breakpoints.
                </p>
              </div>

              <div style={{ background: 'var(--bg-2)', padding: '0.75rem 1rem', borderRadius: 'var(--radius-sm)', border: '1px solid var(--border)' }}>
                <h3 style={{ color: '#34d399', fontSize: '0.9rem', marginBottom: 4 }}>2. Global City Search & Population Ranking</h3>
                <p style={{ margin: '0 0 6px' }}>
                  <strong>Provider:</strong> Open-Meteo Geocoding API & GeoNames
                </p>
                <p style={{ margin: 0 }}>
                  Queries real-world geographic coordinates with population metadata. Filters out unverified entries and ranks results by verified municipal populations.
                </p>
              </div>

              <div style={{ background: 'var(--bg-2)', padding: '0.75rem 1rem', borderRadius: 'var(--radius-sm)', border: '1px solid var(--border)' }}>
                <h3 style={{ color: '#f59e0b', fontSize: '0.9rem', marginBottom: 4 }}>3. Reverse Geocoding & Local Municipality</h3>
                <p style={{ margin: '0 0 6px' }}>
                  <strong>Provider:</strong> OpenStreetMap Nominatim
                </p>
                <p style={{ margin: 0 }}>
                  High-resolution crowd-verified administrative boundaries with hierarchical mapping (Village $\to$ Town $\to$ Municipal Council $\to$ Suburb $\to$ District) and subdistrict normalization.
                </p>
              </div>

              <div style={{ background: 'var(--bg-2)', padding: '0.75rem 1rem', borderRadius: 'var(--radius-sm)', border: '1px solid var(--border)' }}>
                <h3 style={{ color: '#a78bfa', fontSize: '0.9rem', marginBottom: 4 }}>4. AI Air Quality Safety Advisor</h3>
                <p style={{ margin: '0 0 6px' }}>
                  <strong>Provider:</strong> Google Gemini API (<code>gemini-3.5-flash</code>)
                </p>
                <p style={{ margin: 0 }}>
                  Official Google Generative AI integration configured with EPA & WHO health guidelines, actionable indoor air quality mitigation advice, and medical safety guardrails.
                </p>
              </div>
            </div>

            <div style={{ marginTop: '1.25rem', textAlign: 'right' }}>
              <button
                onClick={() => setShowSourcesModal(false)}
                className="btn btn-primary"
                style={{ padding: '0.4rem 1rem', fontSize: '0.85rem' }}
              >
                Close & Return
              </button>
            </div>
          </div>
        </div>
      )}
    </header>
  )
}
