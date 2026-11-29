import type { GoogleGenAI } from '@google/genai'
import type { AqiReading, FamilyPersona, PersonaScore } from '../api/types'
import { categorizeUsAqi } from '../api/airQuality'

// ─── Safety-first system prompt — no medical diagnosis ───────────────────────
const SYSTEM_PROMPT = `You are AeroVane, a conversational air quality safety assistant for families and communities.

Your role:
- Directly answer the user's specific question or respond naturally to what they just said.
- Only reference their AQI, housing, or risk profile when relevant to their question—do NOT repeat the same AQI summary on every turn, especially if already covered in conversation history.
- If the user sends a casual, frustrated, or unclear message, respond naturally and briefly offer specific topics they can ask about (masks, outdoor timing, or indoor filtration).
- Suggest practical, evidence-based steps to reduce PM2.5 exposure when asked.

Your boundaries (always enforce):
- Never diagnose medical conditions or prescribe treatments; recommend consulting a doctor if they mention symptoms.
- Base advice on EPA, WHO, and established air quality science.
- Be concise — 2–4 sentences per response unless asked for more detail.`

// ─── Advisor context builder — O(1) ──────────────────────────────────────────
function buildUserContext(
  currentReading: AqiReading,
  persona: FamilyPersona,
  personaScore: PersonaScore
): string {
  const category = categorizeUsAqi(currentReading.usAqi)
  const risks = personaScore.primaryRisks.join(', ') || 'general public'
  const housing = `${persona.housingType}${persona.housingType === 'apartment' ? ` (floor ${persona.floorLevel})` : ''}`
  return `Current conditions: AQI ${currentReading.usAqi} (${category}), PM2.5 ${currentReading.pm2_5} μg/m³. Family risk factors: ${risks}. Housing: ${housing}. Vulnerability: ${personaScore.riskLevel}.`
}

// ─── Advisor class — lazy @google/genai client initialization ────────────────
export class AirQualityAdvisor {
  private aiClient: GoogleGenAI | null = null
  private readonly apiKey: string | undefined

  constructor() {
    this.apiKey = import.meta.env['VITE_GEMINI_API_KEY'] as string | undefined
  }

  get isAvailable(): boolean {
    return Boolean(this.apiKey && this.apiKey !== 'your_gemini_api_key_here')
  }

  private async getClient(): Promise<GoogleGenAI> {
    if (!this.aiClient) {
      if (!this.apiKey) throw new Error('API key not configured')
      const { GoogleGenAI: GenAIClient } = await import('@google/genai')
      this.aiClient = new GenAIClient({ apiKey: this.apiKey })
    }
    return this.aiClient
  }

  // ─── Send a user message with current context — O(h) history turns ────────
  async chat(
    userMessage: string,
    currentReading: AqiReading,
    persona: FamilyPersona,
    personaScore: PersonaScore,
    history: { role: 'user' | 'model'; parts: { text: string }[] }[],
    signal?: AbortSignal
  ): Promise<string> {
    // 1. Prefer server proxy (/api/chat) so API keys stay server-side
    try {
      const res = await fetch('/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          message: userMessage,
          currentReading,
          persona,
          personaScore,
          history,
        }),
        signal,
      })
      if (res.ok) {
        const data = await res.json()
        if (data.reply) return data.reply
      } else {
        const errData = await res.json().catch(() => ({}))
        console.warn('[Advisor] Backend error:', res.status, errData)
        if (errData.reply) return errData.reply
        if (errData.error) return `Backend error (${res.status}): ${typeof errData.error === 'string' ? errData.error : JSON.stringify(errData.error)}`
      }
    } catch (err) {
      if (err instanceof Error && err.name === 'AbortError') throw err
      console.warn('[Advisor] Backend unreachable, trying client SDK:', err)
    }

    // 2. Direct @google/genai client fallback (only if configured)
    if (!this.isAvailable) {
      return 'The backend server was unable to contact the AI model. Please verify your GEMINI_API_KEY configuration.'
    }

    try {
      const ai = await this.getClient()
      const context = buildUserContext(currentReading, persona, personaScore)
      const contents = [
        ...history,
        { role: 'user' as const, parts: [{ text: `${context}\n\nUser question: ${userMessage}` }] },
      ]
      const result = await ai.models.generateContent({
        model: 'gemini-3.5-flash',
        contents,
        config: { systemInstruction: SYSTEM_PROMPT },
      })
      return result.text?.trim() || 'No guidance returned. Please rephrase your question.'
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Unknown error'
      if (message.includes('API_KEY_INVALID') || message.includes('403')) {
        return 'Invalid API key. Please verify your Gemini API key configuration.'
      }
      return 'Unable to reach the AI advisor right now. Please try again in a moment.'
    }
  }
}

export const advisor = new AirQualityAdvisor()
