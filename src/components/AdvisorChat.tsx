import { useState, useRef, useEffect } from 'react'
import type { AqiReading, FamilyPersona, PersonaScore } from '../api/types'
import { advisor } from '../ai/advisor'
import { SparklesIcon, SendIcon, InfoIcon } from './Icons'

interface Message {
  role: 'user' | 'assistant'
  text: string
}

interface Props {
  currentReading: AqiReading
  persona: FamilyPersona
  personaScore: PersonaScore
}

const SUGGESTIONS = [
  'Is it safe to take my child outside right now?',
  'What mask rating does my family need today?',
  'How do I build a cheap DIY air filter?',
  'Why does winter smog spike in the morning?',
  'What indoor precautions should asthma patients take?',
]

export default function AdvisorChat({ currentReading, persona, personaScore }: Props) {
  const [messages, setMessages] = useState<Message[]>([])
  const [input, setInput] = useState('')
  const [loading, setLoading] = useState(false)
  const [aiOnline, setAiOnline] = useState<boolean>(true)
  const bottomRef = useRef<HTMLDivElement>(null)
  const inputRef = useRef<HTMLInputElement>(null)
  const activeReqRef = useRef<AbortController | null>(null)

  useEffect(() => {
    const controller = new AbortController()
    fetch('/api/health', { signal: controller.signal })
      .then((res) => res.json())
      .then((data) => {
        setAiOnline(Boolean(data.aiConfigured || advisor.isAvailable))
      })
      .catch((err) => {
        if (!(err instanceof Error && err.name === 'AbortError')) {
          setAiOnline(advisor.isAvailable)
        }
      })
    return () => {
      controller.abort()
      activeReqRef.current?.abort()
    }
  }, [])

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [messages])

  async function sendMessage(text: string) {
    if (!text.trim() || loading) return
    const trimmed = text.trim()
    setInput('')
    setMessages((prev) => [...prev, { role: 'user', text: trimmed }])
    setLoading(true)

    const history: Array<{ role: 'user' | 'model'; parts: Array<{ text: string }> }> = []
    for (const m of messages) {
      const role = m.role === 'user' ? 'user' : 'model'
      if (!m.text.trim()) continue
      if (history.length === 0 && role !== 'user') continue
      if (history.length > 0 && history[history.length - 1].role === role) continue
      history.push({ role, parts: [{ text: m.text.trim() }] })
    }
    if (history.length > 0 && history[history.length - 1].role === 'user') history.pop()

    activeReqRef.current?.abort()
    const controller = new AbortController()
    activeReqRef.current = controller

    try {
      const reply = await advisor.chat(trimmed, currentReading, persona, personaScore, history, controller.signal)
      if (!controller.signal.aborted) {
        setMessages((prev) => [...prev, { role: 'assistant', text: reply }])
      }
    } catch (err) {
      if (!(err instanceof Error && err.name === 'AbortError')) {
        console.error('[AdvisorChat Error]', err)
        setMessages((prev) => [
          ...prev,
          { role: 'assistant', text: 'I encountered an issue processing your request. Please try asking again.' },
        ])
      }
    } finally {
      if (!controller.signal.aborted) {
        setLoading(false)
        inputRef.current?.focus()
      }
    }
  }

  function handleKey(e: React.KeyboardEvent<HTMLInputElement>) {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault()
      sendMessage(input)
    }
  }

  return (
    <section aria-label="AI Advisor chat" className="panel-enter" style={{ display: 'flex', flexDirection: 'column', height: '65vh', minHeight: 420 }}>
      {/* AI Status Header */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem', flexWrap: 'wrap', gap: '0.5rem' }}>
        <h2 style={{ margin: 0, display: 'flex', alignItems: 'center', gap: 8 }}>
          <SparklesIcon style={{ color: 'var(--accent-bright)' }} />
          GenAI Air Quality Advisor
        </h2>
        <span
          style={{
            fontSize: '0.75rem',
            fontWeight: 600,
            padding: '0.22rem 0.7rem',
            borderRadius: 20,
            background: aiOnline ? 'rgba(34, 197, 94, 0.12)' : 'rgba(234, 179, 8, 0.12)',
            color: aiOnline ? 'var(--good)' : 'var(--moderate)',
            border: `1px solid ${aiOnline ? 'rgba(34, 197, 94, 0.35)' : 'rgba(234, 179, 8, 0.35)'}`,
            display: 'inline-flex',
            alignItems: 'center',
            gap: 6,
          }}
        >
          <span
            aria-hidden="true"
            style={{
              width: 7,
              height: 7,
              borderRadius: '50%',
              background: aiOnline ? 'var(--good)' : 'var(--moderate)',
            }}
          />
          {aiOnline ? 'Gemini 3.5 Flash Online' : 'Standby / Offline Mode'}
        </span>
      </div>

      {!aiOnline && (
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: '0.6rem',
            background: 'rgba(234, 179, 8, 0.12)',
            border: '1px solid rgba(234, 179, 8, 0.3)',
            borderRadius: 'var(--radius-sm)',
            padding: '0.75rem 1rem',
            marginBottom: '1rem',
            fontSize: '0.84rem',
            color: '#fde047',
          }}
        >
          <InfoIcon style={{ flexShrink: 0 }} />
          <span>
            AI advisor is running in standby mode. Start the backend server with <code>GEMINI_API_KEY</code> set in <code>.env</code>.
          </span>
        </div>
      )}

      {/* Suggestions */}
      {messages.length === 0 && (
        <div style={{ marginBottom: '1rem' }}>
          <p className="label" style={{ marginBottom: '0.5rem' }}>Suggested prompts</p>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.5rem' }}>
            {SUGGESTIONS.map((s) => (
              <button
                key={s}
                type="button"
                className="btn btn-ghost"
                style={{ fontSize: '0.8rem', padding: '0.35rem 0.8rem' }}
                onClick={() => sendMessage(s)}
              >
                {s}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Messages */}
      <div
        style={{ flex: 1, overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: '0.75rem', marginBottom: '1rem', paddingRight: 4 }}
        role="log"
        aria-live="polite"
        aria-label="Conversation"
      >
        {messages.map((m, i) => (
          <div
            key={i}
            className="prose"
            style={{
              alignSelf: m.role === 'user' ? 'flex-end' : 'flex-start',
              maxWidth: '82%',
              background: m.role === 'user' ? 'var(--accent)' : 'var(--bg-card)',
              color: m.role === 'user' ? '#ffffff' : 'var(--text-primary)',
              border: m.role === 'assistant' ? '1px solid var(--border)' : 'none',
              borderRadius: m.role === 'user' ? '14px 14px 4px 14px' : '14px 14px 14px 4px',
              padding: '0.75rem 1rem',
              fontSize: '0.9rem',
              lineHeight: 1.55,
            }}
          >
            {m.text}
          </div>
        ))}
        {loading && (
          <div
            style={{
              alignSelf: 'flex-start',
              background: 'var(--bg-card)',
              border: '1px solid var(--border)',
              borderRadius: '14px 14px 14px 4px',
              padding: '0.75rem 1rem',
              color: 'var(--text-secondary)',
              fontSize: '0.85rem',
            }}
          >
            AeroVane is analyzing local conditions…
          </div>
        )}
        <div ref={bottomRef} />
      </div>

      {/* Input */}
      <div style={{ display: 'flex', gap: '0.5rem' }}>
        <input
          ref={inputRef}
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={handleKey}
          placeholder="Ask AeroVane about air safety, masks, or routines…"
          disabled={loading}
          aria-label="Message to AI advisor"
          style={{
            flex: 1,
            minHeight: 40,
            background: 'var(--bg-card)',
            border: '1px solid var(--border)',
            borderRadius: 'var(--radius-sm)',
            padding: '0.55rem 0.9rem',
            color: 'var(--text-primary)',
            fontFamily: 'var(--font)',
            fontSize: '0.9rem',
          }}
        />
        <button
          type="button"
          className="btn btn-primary"
          onClick={() => sendMessage(input)}
          disabled={loading || !input.trim()}
          aria-label="Send message"
        >
          <SendIcon />
          Send
        </button>
      </div>
    </section>
  )
}
