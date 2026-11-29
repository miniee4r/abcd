import { describe, it, expect } from 'vitest'
import {
  parseCoordinates,
  ChatRequestSchema,
  BoundedTtlCache,
  safeStaticPath,
} from '../../server/security.js'

describe('parseCoordinates (ASVS v5.0 input boundary)', () => {
  it('accepts valid latitude and longitude strings', () => {
    expect(parseCoordinates('18.6778', '73.8969')).toEqual({ ok: true, lat: 18.6778, lon: 73.8969 })
    expect(parseCoordinates('-90', '180')).toEqual({ ok: true, lat: -90, lon: 180 })
  })

  it('rejects out-of-range coordinates', () => {
    expect(parseCoordinates('91', '73.8').ok).toBe(false)
    expect(parseCoordinates('-91', '73.8').ok).toBe(false)
    expect(parseCoordinates('18.6', '181').ok).toBe(false)
    expect(parseCoordinates('18.6', '-181').ok).toBe(false)
  })

  it('rejects injection strings, NaN, null, and empty values', () => {
    expect(parseCoordinates('18.6&evil=1', '73.8').ok).toBe(false)
    expect(parseCoordinates('NaN', '73.8').ok).toBe(false)
    expect(parseCoordinates(null, '73.8').ok).toBe(false)
    expect(parseCoordinates('', '').ok).toBe(false)
    expect(parseCoordinates('<script>alert(1)</script>', '0').ok).toBe(false)
  })
})

describe('ChatRequestSchema', () => {
  it('accepts valid chat request payload', () => {
    const res = ChatRequestSchema.safeParse({
      message: 'Is it safe to walk outside?',
      currentReading: { usAqi: 95 },
      history: [{ role: 'user', parts: [{ text: 'Hello' }] }],
    })
    expect(res.success).toBe(true)
  })

  it('rejects empty or oversized messages and unbounded history', () => {
    expect(ChatRequestSchema.safeParse({ message: '   ' }).success).toBe(false)
    expect(ChatRequestSchema.safeParse({ message: 'a'.repeat(2500) }).success).toBe(false)
    const hugeHistory = Array.from({ length: 25 }, () => ({ role: 'user', parts: [{ text: 'hi' }] }))
    expect(ChatRequestSchema.safeParse({ message: 'hi', history: hugeHistory }).success).toBe(false)
  })
})

describe('BoundedTtlCache (O(1) bounded memory)', () => {
  it('stores and retrieves values before TTL expiration', () => {
    let now = 1000
    const cache = new BoundedTtlCache<string>(2, 500, () => now)
    cache.set('a', 'one')
    expect(cache.get('a')).toBe('one')
    now += 600
    expect(cache.get('a')).toBeNull()
  })

  it('evicts oldest key when max capacity is exceeded', () => {
    const cache = new BoundedTtlCache<string>(2, 5000, () => 1000)
    cache.set('a', '1')
    cache.set('b', '2')
    cache.set('c', '3')
    expect(cache.get('a')).toBeNull()
    expect(cache.get('b')).toBe('2')
    expect(cache.get('c')).toBe('3')
  })
})

describe('safeStaticPath (path traversal prevention)', () => {
  const root = 'C:\\app\\dist'

  it('allows normal relative paths inside root', () => {
    const resolved = safeStaticPath(root, '/assets/app.js')
    expect(resolved).toContain('assets')
  })

  it('blocks directory traversal attempts', () => {
    expect(safeStaticPath(root, '/../.env')).toBeNull()
    expect(safeStaticPath(root, '/%2e%2e/.env')).toBeNull()
    expect(safeStaticPath(root, '/../../Windows/System32/drivers/etc/hosts')).toBeNull()
  })
})
