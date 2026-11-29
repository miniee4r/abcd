import { AirQualityResponseSchema, type AqiReading, type AqiCategory } from './types'

// ─── Constants ────────────────────────────────────────────────────────────────
const BASE_URL = 'https://air-quality-api.open-meteo.com/v1/air-quality'
const HOURLY_VARS = 'pm2_5,pm10,nitrogen_dioxide,sulphur_dioxide,carbon_monoxide,us_aqi,european_aqi'

// ─── AQI category helper — O(1) ───────────────────────────────────────────────
export function categorizeUsAqi(aqi: number): AqiCategory {
  if (aqi <= 50) return 'Good'
  if (aqi <= 100) return 'Moderate'
  if (aqi <= 150) return 'Unhealthy for Sensitive Groups'
  if (aqi <= 200) return 'Unhealthy'
  if (aqi <= 300) return 'Very Unhealthy'
  return 'Hazardous'
}

// ─── Color mapping for AQI category — O(1) ───────────────────────────────────
export function aqiColor(category: AqiCategory): string {
  const map: Record<AqiCategory, string> = {
    'Good': '#22c55e',
    'Moderate': '#eab308',
    'Unhealthy for Sensitive Groups': '#f97316',
    'Unhealthy': '#ef4444',
    'Very Unhealthy': '#8b5cf6',
    'Hazardous': '#7f1d1d',
  }
  return map[category]
}

// ─── Fetch air quality — network boundary with Zod validation ─────────────────
export async function fetchAirQuality(
  lat: number,
  lon: number
): Promise<AqiReading[]> {
  const backendUrl = `/api/air-quality?lat=${lat}&lon=${lon}`
  const directUrl = `${BASE_URL}?latitude=${lat}&longitude=${lon}&hourly=${HOURLY_VARS}&timezone=auto&forecast_days=7`

  let raw: unknown
  // 1. Try backend API proxy first
  try {
    const res = await fetch(backendUrl)
    if (res.ok) raw = await res.json()
  } catch {
    // Backend offline — proceed to direct external API
  }

  // 2. Direct Open-Meteo API fallback
  if (!raw) {
    try {
      const res = await fetch(directUrl)
      if (res.ok) raw = await res.json()
    } catch {
      // Network unavailable — return hermetic mock data
      return generateMockReadings(lat, lon)
    }
  }

  const parsed = AirQualityResponseSchema.safeParse(raw)
  if (!parsed.success) return generateMockReadings(lat, lon)

  const h = parsed.data.hourly
  // O(n) where n ≤ 168 (7 days × 24 hours)
  return h.time.map((time, i) => ({
    time,
    pm2_5: h.pm2_5[i] ?? 0,
    pm10: h.pm10[i] ?? 0,
    no2: h.nitrogen_dioxide[i] ?? 0,
    so2: h.sulphur_dioxide[i] ?? 0,
    co: h.carbon_monoxide[i] ?? 0,
    usAqi: h.us_aqi[i] ?? 0,
    euAqi: h.european_aqi[i] ?? 0,
  }))
}

// ─── Hermetic mock — realistic winter smog pattern ───────────────────────────
// Used as fallback when network is unavailable; also injected in tests
export function generateMockReadings(lat: number, _lon: number): AqiReading[] {
  // Delhi-like winter smog baseline; slightly better for equatorial latitudes
  const baseline = lat > 15 && lat < 35 ? 180 : 80
  const now = new Date()
  now.setMinutes(0, 0, 0)

  return Array.from({ length: 168 }, (_, i) => {
    const t = new Date(now.getTime() + i * 3_600_000)
    const hour = t.getHours()
    // Temperature inversion: worse at night/early morning (6–10 AM)
    const inversionMultiplier = hour >= 6 && hour <= 10 ? 1.4 : hour >= 22 ? 1.2 : 0.8
    const usAqi = Math.round(baseline * inversionMultiplier + (Math.random() - 0.5) * 20)
    return {
      time: t.toISOString(),
      pm2_5: +(usAqi * 0.18).toFixed(1),
      pm10: +(usAqi * 0.3).toFixed(1),
      no2: +(usAqi * 0.4).toFixed(1),
      so2: +(usAqi * 0.08).toFixed(1),
      co: +(usAqi * 2).toFixed(1),
      usAqi,
      euAqi: Math.round(usAqi * 0.9),
    }
  })
}

// ─── Reverse geocode coordinates to human locality name ─────────────────────
export async function reverseGeocode(lat: number, lon: number): Promise<string> {
  // 1. Try backend proxy
  try {
    const res = await fetch(`/api/reverse-geocode?lat=${lat}&lon=${lon}`)
    if (res.ok) {
      const d = await res.json()
      const parts = [d.locality, d.city || d.principalSubdivision, d.countryName].filter(Boolean)
      const unique = parts.filter((item, index) => parts.indexOf(item) === index)
      if (unique.length > 0) return unique.join(', ')
    }
  } catch {
    // fallback
  }

  // 2. Direct client BigDataCloud reverse geocode
  try {
    const res = await fetch(`https://api.bigdatacloud.net/data/reverse-geocode-client?latitude=${lat}&longitude=${lon}&localityLanguage=en`)
    if (res.ok) {
      const d = await res.json()
      const parts = [d.locality, d.city || d.principalSubdivision, d.countryName].filter(Boolean)
      const unique = parts.filter((item, index) => parts.indexOf(item) === index)
      if (unique.length > 0) return unique.join(', ')
    }
  } catch {
    // fallback
  }

  return `${lat.toFixed(2)}°N, ${lon.toFixed(2)}°E`
}

// ─── IP Geolocation Fallback (Zero Permission Prompts) ───────────────────────
export async function detectLocationViaIp(): Promise<{ lat: number; lon: number; name: string } | null> {
  try {
    const res = await fetch('https://api.bigdatacloud.net/data/reverse-geocode-client?localityLanguage=en')
    if (res.ok) {
      const d = await res.json()
      if (typeof d.latitude === 'number' && typeof d.longitude === 'number') {
        const parts = [d.locality, d.city || d.principalSubdivision, d.countryName].filter(Boolean)
        const unique = parts.filter((item, index) => parts.indexOf(item) === index)
        const name = unique.length > 0 ? unique.join(', ') : `${d.latitude.toFixed(2)}°N, ${d.longitude.toFixed(2)}°E`
        return { lat: d.latitude, lon: d.longitude, name }
      }
    }
  } catch {
    // fallback
  }
  return null
}

// ─── 3-Tier Bulletproof Location Detector ─────────────────────────────────────
export async function getCurrentCoords(): Promise<{ lat: number; lon: number; name: string }> {
  // Tier 1: Browser GPS
  if (typeof navigator !== 'undefined' && navigator.geolocation) {
    try {
      const pos = await new Promise<GeolocationPosition>((resolve, reject) => {
        navigator.geolocation.getCurrentPosition(resolve, reject, {
          timeout: 4000,
          maximumAge: 60000,
          enableHighAccuracy: false,
        })
      })
      const { latitude, longitude } = pos.coords
      const name = await reverseGeocode(latitude, longitude)
      return { lat: latitude, lon: longitude, name }
    } catch {
      // User denied or timeout — proceed to Tier 2
    }
  }

  // Tier 2: IP Geolocation
  const ipLoc = await detectLocationViaIp()
  if (ipLoc) return ipLoc

  // Tier 3: Curated Baseline (New Delhi)
  return { lat: 28.6139, lon: 77.2090, name: 'New Delhi, India' }
}

// ─── Popular global cities with worldwide coverage ───────────────────────────
export const POPULAR_CITIES = [
  { name: 'New Delhi', country: 'India', lat: 28.6139, lon: 77.2090, population: 33800000 },
  { name: 'Lahore', country: 'Pakistan', lat: 31.5204, lon: 74.3587, population: 13500000 },
  { name: 'Beijing', country: 'China', lat: 39.9042, lon: 116.4074, population: 21500000 },
  { name: 'Dhaka', country: 'Bangladesh', lat: 23.8103, lon: 90.4125, population: 22000000 },
  { name: 'Mumbai', country: 'India', lat: 19.0760, lon: 72.8777, population: 21000000 },
  { name: 'New York', country: 'USA', lat: 40.7128, lon: -74.0060, population: 8800000 },
  { name: 'London', country: 'UK', lat: 51.5074, lon: -0.1278, population: 9000000 },
  { name: 'Tokyo', country: 'Japan', lat: 35.6762, lon: 139.6503, population: 14000000 },
  { name: 'Cairo', country: 'Egypt', lat: 30.0444, lon: 31.2357, population: 10000000 },
  { name: 'São Paulo', country: 'Brazil', lat: -23.5505, lon: -46.6333, population: 12300000 },
]

// ─── Get exact current-hour reading from hourly series ────────────────────────
export function getCurrentHourReading(readings: AqiReading[]): AqiReading | null {
  if (!readings || readings.length === 0) return null
  const now = Date.now()
  let closest = readings[0]
  let minDiff = Infinity
  for (const r of readings) {
    const diff = Math.abs(new Date(r.time).getTime() - now)
    if (diff < minDiff) {
      minDiff = diff
      closest = r
    }
  }
  return closest
}

// ─── Worldwide City Search & Geocoding — Open-Meteo ──────────────────────────
export async function searchGlobalCities(query: string): Promise<Array<{
  name: string
  country: string
  admin1?: string
  lat: number
  lon: number
  population?: number
}>> {
  const trimmed = query.trim()
  if (!trimmed || trimmed.length < 2) return []

  let rawList: Array<{ name: string; country?: string; admin1?: string; latitude: number; longitude: number; population?: number }> = []

  // 1. Try backend proxy
  try {
    const res = await fetch(`/api/geocoding?name=${encodeURIComponent(trimmed)}`)
    if (res.ok) {
      const data = await res.json()
      if (Array.isArray(data.results)) {
        rawList = data.results
      }
    }
  } catch {
    // fallback
  }

  // 2. Direct Open-Meteo Geocoding
  if (rawList.length === 0) {
    try {
      const directUrl = `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(trimmed)}&count=10&language=en&format=json`
      const res = await fetch(directUrl)
      if (res.ok) {
        const data = await res.json()
        if (Array.isArray(data.results)) {
          rawList = data.results
        }
      }
    } catch {
      return []
    }
  }

  // Sort by population descending so major, relevant cities appear first
  const sorted = rawList.sort((a, b) => (b.population || 0) - (a.population || 0))

  return sorted.slice(0, 8).map((r) => ({
    name: r.name,
    country: r.country || '',
    admin1: r.admin1 || '',
    lat: r.latitude,
    lon: r.longitude,
    population: r.population,
  }))
}
