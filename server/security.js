import path from 'node:path'
import { z } from 'zod'

const STRICT_FLOAT_RE = /^-?\d+(?:\.\d+)?$/

/**
 * Validate and parse geographic coordinates at trust boundaries — O(1)
 * Rejects injection strings, NaN, Infinity, and out-of-range coordinates.
 */
export function parseCoordinates(latRaw, lonRaw) {
  if (typeof latRaw !== 'string' || typeof lonRaw !== 'string') {
    return { ok: false, error: 'Missing lat or lon parameter' }
  }
  const latStr = latRaw.trim()
  const lonStr = lonRaw.trim()
  if (!STRICT_FLOAT_RE.test(latStr) || !STRICT_FLOAT_RE.test(lonStr)) {
    return { ok: false, error: 'Coordinates must be numeric decimal values' }
  }
  const lat = Number(latStr)
  const lon = Number(lonStr)
  if (!Number.isFinite(lat) || !Number.isFinite(lon) || lat < -90 || lat > 90 || lon < -180 || lon > 180) {
    return { ok: false, error: 'Coordinates out of geographic range (-90..90, -180..180)' }
  }
  return { ok: true, lat, lon }
}

/** Zod schema for POST /api/chat — strict bounds against oversized payloads */
export const ChatRequestSchema = z.object({
  message: z.string().trim().min(1, 'Message is required').max(2000, 'Message too long'),
  currentReading: z
    .object({
      usAqi: z.number().min(0).max(1000),
      pm2_5: z.number().min(0).max(5000).optional(),
    })
    .passthrough()
    .nullable()
    .optional(),
  persona: z
    .object({
      housingType: z.enum(['apartment', 'house']).optional(),
      floorLevel: z.number().int().min(1).max(100).optional(),
    })
    .passthrough()
    .nullable()
    .optional(),
  personaScore: z
    .object({
      riskLevel: z.enum(['low', 'moderate', 'high', 'critical']).optional(),
      primaryRisks: z.array(z.string().max(120)).max(10).optional(),
    })
    .passthrough()
    .nullable()
    .optional(),
  history: z
    .array(
      z.object({
        role: z.enum(['user', 'model']),
        parts: z.array(z.object({ text: z.string().max(4000) })).max(4),
      })
    )
    .max(20)
    .optional(),
})

/**
 * Bounded FIFO/TTL in-memory cache — O(1) get/set/evict.
 * Prevents unbounded heap growth and protects upstream API rate limits.
 */
export class BoundedTtlCache {
  constructor(maxSize = 100, ttlMs = 300_000, nowFn = () => Date.now()) {
    this.maxSize = maxSize
    this.ttlMs = ttlMs
    this.nowFn = nowFn
    this.store = new Map()
  }

  get(key) {
    const entry = this.store.get(key)
    if (!entry) return null
    if (this.nowFn() - entry.createdAt > this.ttlMs) {
      this.store.delete(key)
      return null
    }
    return entry.value
  }

  set(key, value) {
    if (this.store.has(key)) this.store.delete(key)
    else if (this.store.size >= this.maxSize) {
      const oldestKey = this.store.keys().next().value
      if (oldestKey !== undefined) this.store.delete(oldestKey)
    }
    this.store.set(key, { value, createdAt: this.nowFn() })
  }
}

/**
 * Resolve static asset path safely inside distDir — O(1)
 * Prevents directory traversal (../ or URL-encoded %2e%2e).
 */
export function safeStaticPath(rootDir, requestPath) {
  let decoded
  try {
    decoded = decodeURIComponent(requestPath)
  } catch {
    return null
  }
  const cleanRel = (decoded === '/' ? 'index.html' : decoded).replace(/^[/\\]+/, '')
  const baseResolved = path.resolve(rootDir)
  const targetResolved = path.resolve(baseResolved, cleanRel)
  if (targetResolved !== baseResolved && !targetResolved.startsWith(baseResolved + path.sep)) {
    return null
  }
  return targetResolved
}
