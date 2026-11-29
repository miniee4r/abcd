import type { z } from 'zod'

export function parseCoordinates(
  latRaw: string | null | undefined,
  lonRaw: string | null | undefined
): { ok: true; lat: number; lon: number } | { ok: false; error: string }

export const ChatRequestSchema: z.ZodObject<z.ZodRawShape>

export class BoundedTtlCache<T = unknown> {
  constructor(maxSize?: number, ttlMs?: number, nowFn?: () => number)
  get(key: string): T | null
  set(key: string, value: T): void
}

export function safeStaticPath(rootDir: string, requestPath: string): string | null
