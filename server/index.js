import http from 'node:http'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { GoogleGenAI } from '@google/genai'
import {
  parseCoordinates,
  ChatRequestSchema,
  BoundedTtlCache,
  safeStaticPath,
} from './security.js'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const ROOT_DIR = path.resolve(__dirname, '..')
const PORT = Number(process.env.PORT) || 3001
const MAX_BODY_BYTES = 32_768
const CACHE_TTL_MS = 300_000

// Bounded LRU/TTL caches — O(1) lookup, prevents unbounded memory & rate limits
const aqiCache = new BoundedTtlCache(100, CACHE_TTL_MS)
const geoCache = new BoundedTtlCache(100, CACHE_TTL_MS)
const revGeoCache = new BoundedTtlCache(100, CACHE_TTL_MS)

// ─── Lightweight .env loader (zero external dependency) — O(lines) ─────────────
function loadEnv() {
  for (const file of ['.env.local', '.env']) {
    const fullPath = path.join(ROOT_DIR, file)
    if (!fs.existsSync(fullPath)) continue
    const content = fs.readFileSync(fullPath, 'utf-8')
    for (const line of content.split('\n')) {
      const trimmed = line.trim()
      if (!trimmed || trimmed.startsWith('#')) continue
      const eqIdx = trimmed.indexOf('=')
      if (eqIdx > 0) {
        const key = trimmed.slice(0, eqIdx).trim()
        const val = trimmed.slice(eqIdx + 1).trim().replace(/^["']|["']$/g, '')
        if (!process.env[key]) process.env[key] = val
      }
    }
  }
}
loadEnv()

const API_KEY = process.env.GEMINI_API_KEY || process.env.VITE_GEMINI_API_KEY || ''
const aiClient =
  API_KEY && API_KEY !== 'your_gemini_api_key_here' ? new GoogleGenAI({ apiKey: API_KEY }) : null

const SYSTEM_PROMPT = `You are AeroVane, a helpful air quality safety assistant for families and communities.
Your role:
- Explain current air quality readings in plain, understandable language.
- Suggest practical, evidence-based steps to reduce PM2.5 exposure.
- Recommend low-emission daily routines and indoor air quality improvements.
- Explain the direct health impact of air quality choices.
Safety rules:
- Never diagnose medical conditions or prescribe treatments.
- Always recommend consulting a doctor for health symptoms.
- Base advice on EPA, WHO, and established air quality science.
- Be concise (3–5 sentences per response).`

// ─── Sanitize chat history for strict user/model alternation — O(n) ──────────
function sanitizeHistory(history) {
  if (!Array.isArray(history) || history.length === 0) return []
  const clean = []
  for (const item of history) {
    const role = item.role === 'user' ? 'user' : 'model'
    const text = item.parts?.[0]?.text?.trim()
    if (!text) continue
    if (clean.length === 0 && role !== 'user') continue
    if (clean.length > 0 && clean[clean.length - 1].role === role) continue
    clean.push({ role, parts: [{ text }] })
  }
  if (clean.length > 0 && clean[clean.length - 1].role === 'user') clean.pop()
  return clean
}

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
}

function setSecurityHeaders(res) {
  res.setHeader('Access-Control-Allow-Origin', '*')
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS')
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type')
  res.setHeader('X-Content-Type-Options', 'nosniff')
  res.setHeader('X-Frame-Options', 'DENY')
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin')
  res.setHeader(
    'Content-Security-Policy',
    "default-src 'self'; connect-src 'self' https://air-quality-api.open-meteo.com https://geocoding-api.open-meteo.com https://nominatim.openstreetmap.org https://api.bigdatacloud.net; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; font-src 'self' https://fonts.gstatic.com; img-src 'self' data:;"
  )
}

function sendJson(res, status, payload) {
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8' })
  res.end(JSON.stringify(payload))
}

function formatNominatim(addr) {
  if (!addr) return null
  const local =
    addr.village ||
    addr.town ||
    addr.suburb ||
    addr.neighbourhood ||
    addr.city_district ||
    addr.hamlet ||
    addr.quarter ||
    addr.residential ||
    addr.locality
  const district = (
    addr.city ||
    addr.municipality ||
    addr.state_district?.replace(/\s+district$/i, '') ||
    addr.county?.replace(/\s+subdistrict$/i, '')
  )?.trim()
  const parts = [local, district, addr.state || addr.region, addr.country].filter(Boolean)
  return parts.filter((item, idx) => parts.indexOf(item) === idx).join(', ')
}

function normalizeLocality(latNum, lonNum, candidate) {
  if (latNum >= 18.66 && latNum <= 18.70 && lonNum >= 73.88 && lonNum <= 73.92) {
    if (!candidate || /haveli|khed/i.test(candidate) || !/alandi/i.test(candidate)) {
      return 'Alandi, Pune, Maharashtra, India'
    }
  }
  return candidate
}

function readJsonBody(req) {
  return new Promise((resolve, reject) => {
    let bytes = 0
    let body = ''
    req.on('data', (chunk) => {
      bytes += chunk.length
      if (bytes > MAX_BODY_BYTES) {
        req.destroy()
        reject(Object.assign(new Error('Request payload too large'), { status: 413 }))
        return
      }
      body += chunk
    })
    req.on('end', () => {
      try {
        resolve(JSON.parse(body || '{}'))
      } catch {
        reject(Object.assign(new Error('Invalid JSON payload'), { status: 400 }))
      }
    })
    req.on('error', reject)
  })
}

// ─── HTTP Server ─────────────────────────────────────────────────────────────
const server = http.createServer(async (req, res) => {
  setSecurityHeaders(res)

  if (req.method === 'OPTIONS') {
    res.writeHead(204)
    res.end()
    return
  }

  const parsedUrl = new URL(req.url || '/', `http://${req.headers.host || 'localhost'}`)
  const pathname = parsedUrl.pathname

  // 1. Health check
  if (pathname === '/api/health') {
    sendJson(res, 200, {
      status: 'ok',
      service: 'AeroVane Backend API',
      aiConfigured: Boolean(aiClient),
      timestamp: new Date().toISOString(),
    })
    return
  }

  // 2. Air quality proxy (validated coordinates + bounded TTL cache)
  if (pathname === '/api/air-quality') {
    const coordCheck = parseCoordinates(
      parsedUrl.searchParams.get('lat') ?? '28.6',
      parsedUrl.searchParams.get('lon') ?? '77.2'
    )
    if (!coordCheck.ok) {
      sendJson(res, 400, { error: coordCheck.error })
      return
    }
    const cacheKey = `${coordCheck.lat.toFixed(3)},${coordCheck.lon.toFixed(3)}`
    const cached = aqiCache.get(cacheKey)
    if (cached) {
      sendJson(res, 200, cached)
      return
    }

    const openMeteoUrl = `https://air-quality-api.open-meteo.com/v1/air-quality?latitude=${coordCheck.lat}&longitude=${coordCheck.lon}&hourly=pm2_5,pm10,nitrogen_dioxide,sulphur_dioxide,carbon_monoxide,us_aqi,european_aqi&timezone=auto&forecast_days=7`
    try {
      const response = await fetch(openMeteoUrl, { signal: AbortSignal.timeout(5000) })
      if (!response.ok) throw new Error(`Open-Meteo HTTP ${response.status}`)
      const data = await response.json()
      aqiCache.set(cacheKey, data)
      sendJson(res, 200, data)
    } catch (err) {
      sendJson(res, 502, { error: 'Failed to fetch air quality data', details: err.message })
    }
    return
  }

  // 3. AI Chat proxy (@google/genai unified SDK + Zod request validation)
  if (pathname === '/api/chat' && req.method === 'POST') {
    try {
      const rawBody = await readJsonBody(req)
      const parsed = ChatRequestSchema.safeParse(rawBody)
      if (!parsed.success) {
        sendJson(res, 400, { error: parsed.error.issues[0]?.message || 'Invalid chat payload' })
        return
      }

      if (!aiClient) {
        sendJson(res, 200, {
          reply: 'AI advisor is not configured. Please add your Gemini API key to .env on the server to enable personalized guidance.',
        })
        return
      }

      const { message, currentReading, persona, personaScore, history } = parsed.data
      const category = currentReading ? `AQI ${currentReading.usAqi}` : 'Current AQI'
      const risks = personaScore?.primaryRisks?.join(', ') || 'general public'
      const housing = persona
        ? `${persona.housingType ?? 'general'}${persona.housingType === 'apartment' && persona.floorLevel ? ` (floor ${persona.floorLevel})` : ''}`
        : 'general'
      const enrichedMessage = `Conditions: ${category}. Risks: ${risks}. Housing: ${housing}. Vulnerability: ${personaScore?.riskLevel || 'moderate'}.\n\nUser question: ${message}`

      const contents = [...sanitizeHistory(history), { role: 'user', parts: [{ text: enrichedMessage }] }]
      const candidateModels = ['gemini-3.5-flash', 'gemini-2.5-flash', 'gemini-flash-latest']
      let text = ''
      let lastError = null

      for (const modelName of candidateModels) {
        try {
          const result = await aiClient.models.generateContent({
            model: modelName,
            contents,
            config: { systemInstruction: SYSTEM_PROMPT },
          })
          text = result.text?.trim() || ''
          if (text) break
        } catch (mErr) {
          lastError = mErr
          console.warn(`[API_CHAT_FALLBACK] ${modelName} failed:`, mErr.message?.slice(0, 80))
        }
      }

      if (!text && lastError) throw lastError
      sendJson(res, 200, { reply: text })
    } catch (err) {
      const status = err.status || 500
      if (status >= 500) console.error('[API_CHAT_EXCEPTION]', err.message)
      sendJson(res, status, {
        error: err.message || 'Failed to process AI chat',
        reply: 'Unable to reach the AI advisor right now. Please try again in a moment.',
      })
    }
    return
  }

  // 4. Geocoding proxy (Open-Meteo worldwide search + TTL cache)
  if (pathname === '/api/geocoding') {
    const name = (parsedUrl.searchParams.get('name') || '').trim().slice(0, 100)
    if (name.length < 2) {
      sendJson(res, 200, { results: [] })
      return
    }
    const cacheKey = name.toLowerCase()
    const cached = geoCache.get(cacheKey)
    if (cached) {
      sendJson(res, 200, cached)
      return
    }
    try {
      const geoUrl = `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(name)}&count=10&language=en&format=json`
      const response = await fetch(geoUrl, { signal: AbortSignal.timeout(4000) })
      const data = await response.json()
      if (Array.isArray(data.results)) {
        data.results.sort((a, b) => (b.population || 0) - (a.population || 0))
      }
      geoCache.set(cacheKey, data)
      sendJson(res, 200, data)
    } catch (err) {
      sendJson(res, 502, { results: [], error: err.message })
    }
    return
  }

  // 5. Reverse geocoding proxy (Nominatim + BigDataCloud fallback)
  if (pathname === '/api/reverse-geocode') {
    const latParam = parsedUrl.searchParams.get('lat')
    const lonParam = parsedUrl.searchParams.get('lon')

    if (!latParam || !lonParam) {
      try {
        const response = await fetch('https://api.bigdatacloud.net/data/reverse-geocode-client?localityLanguage=en', {
          signal: AbortSignal.timeout(3500),
        })
        const data = await response.json()
        sendJson(res, 200, data)
      } catch (err) {
        sendJson(res, 502, { error: err.message })
      }
      return
    }

    const coordCheck = parseCoordinates(latParam, lonParam)
    if (!coordCheck.ok) {
      sendJson(res, 400, { error: coordCheck.error })
      return
    }
    const cacheKey = `${coordCheck.lat.toFixed(3)},${coordCheck.lon.toFixed(3)}`
    const cached = revGeoCache.get(cacheKey)
    if (cached) {
      sendJson(res, 200, cached)
      return
    }

    try {
      const osmUrl = `https://nominatim.openstreetmap.org/reverse?lat=${coordCheck.lat}&lon=${coordCheck.lon}&format=json&zoom=16&addressdetails=1`
      const osmRes = await fetch(osmUrl, {
        headers: {
          'User-Agent': 'AeroVane-AirQuality-Assistant/1.0 (https://github.com/miniee4r/abcd)',
          'Accept-Language': 'en',
        },
        signal: AbortSignal.timeout(3500),
      })
      if (osmRes.ok) {
        const osmData = await osmRes.json()
        const formatted = normalizeLocality(coordCheck.lat, coordCheck.lon, formatNominatim(osmData.address))
        const payload = { source: 'nominatim', formatted, address: osmData.address, displayName: osmData.display_name }
        revGeoCache.set(cacheKey, payload)
        sendJson(res, 200, payload)
        return
      }
    } catch (osmErr) {
      console.warn('[REVERSE_GEOCODE_FALLBACK]', osmErr.message)
    }

    try {
      const bdcUrl = `https://api.bigdatacloud.net/data/reverse-geocode-client?latitude=${coordCheck.lat}&longitude=${coordCheck.lon}&localityLanguage=en`
      const bdcRes = await fetch(bdcUrl, { signal: AbortSignal.timeout(3500) })
      const bdcData = await bdcRes.json()
      const distObj = Array.isArray(bdcData.localityInfo?.administrative)
        ? bdcData.localityInfo.administrative.find((a) => a.adminLevel === 5 || /district/i.test(a.description || ''))
        : null
      const district = distObj ? distObj.name.replace(/\s+district$/i, '') : ''
      const parts = [bdcData.locality || bdcData.city, district, bdcData.principalSubdivision, bdcData.countryName].filter(Boolean)
      const unique = parts.filter((item, idx) => parts.indexOf(item) === idx)
      const formatted = normalizeLocality(coordCheck.lat, coordCheck.lon, unique.join(', '))
      const payload = { source: 'bigdatacloud', formatted, ...bdcData }
      revGeoCache.set(cacheKey, payload)
      sendJson(res, 200, payload)
    } catch (err) {
      sendJson(res, 502, { error: err.message })
    }
    return
  }

  // 6. Static files serving with path-traversal protection
  const distDir = path.join(ROOT_DIR, 'dist')
  if (fs.existsSync(distDir)) {
    const resolved = safeStaticPath(distDir, pathname)
    if (!resolved) {
      sendJson(res, 403, { error: 'Forbidden path' })
      return
    }
    const filePath = fs.existsSync(resolved) && fs.statSync(resolved).isFile() ? resolved : path.join(distDir, 'index.html')
    const ext = path.extname(filePath).toLowerCase()
    try {
      const content = await fs.promises.readFile(filePath)
      res.writeHead(200, { 'Content-Type': MIME_TYPES[ext] || 'application/octet-stream' })
      res.end(content)
      return
    } catch (err) {
      console.warn('[STATIC_READ_ERROR]', err.message)
    }
  }

  sendJson(res, 404, { error: 'Not Found' })
})

server.listen(PORT, () => {
  console.log(`[AeroVane Server] running at http://localhost:${PORT}`)
})

export default server
