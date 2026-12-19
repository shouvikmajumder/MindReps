import { useRef, useState, type FormEvent } from 'react'
import { FAILURE_KEY, SAMPLE_KEY, type ConnectionService } from './connection'
import './OpenAIConnection.css'

type Phase = 'idle' | 'checking' | 'invalid' | 'unavailable' | 'connected'

export function OpenAIConnection({ service }: { service: ConnectionService }) {
  const [phase, setPhase] = useState<Phase>(() => service.getStatus() ? 'connected' : 'idle')
  const [visible, setVisible] = useState(false)
  const [hasKey, setHasKey] = useState(false)
  const input = useRef<HTMLInputElement>(null)
  const checking = phase === 'checking'
  const connected = phase === 'connected'
  const invalid = phase === 'invalid'

  function fillSample(value: string) {
    if (!input.current || checking) return
    input.current.value = value
    setHasKey(true)
    input.current.focus()
    setPhase('idle')
  }

  async function connect(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (checking || !input.current) return
    const value = input.current.value.trim()
    if (value !== SAMPLE_KEY && value !== FAILURE_KEY) {
      input.current.value = ''
      setHasKey(false)
      input.current.focus()
      setVisible(false)
      setPhase('invalid')
      return
    }
    setPhase('checking')
    setVisible(false)
    try {
      const result = await service.connect(value)
      if (result === 'invalid' && input.current) {
        input.current.value = ''
        setHasKey(false)
        input.current.focus()
      }
      setPhase(result)
    } catch {
      setPhase('unavailable')
    }
  }

  return (
    <div className="connection">
      <span className="connection-tag">Preview</span>
      <h1 aria-live="polite">{connected ? 'OpenAI connected' : 'Connect your OpenAI account'}</h1>
      {connected ? (
        <>
          <p>This sample connection is active for this session. No requests are sent to OpenAI.</p>
          <button className="study-action" type="button" onClick={() => {
            service.disconnect()
            setHasKey(false)
            setPhase('idle')
          }}>Disconnect</button>
        </>
      ) : (
        <>
          <p>Your API key will let MindReps generate practice questions from your notes.</p>
          <p id="preview-note"><strong>Use a sample key only.</strong> Don’t enter a real API key. This preview makes no OpenAI requests or charges.</p>
          <form onSubmit={connect} autoComplete="off">
            <div>
              <label htmlFor="openai-key">OpenAI API key</label>
              <div className="study-password">
                <input id="openai-key" ref={input} type={visible ? 'text' : 'password'}
                  placeholder="Enter a sample key" autoComplete="off" autoCapitalize="none"
                  spellCheck={false} readOnly={checking} aria-invalid={invalid}
                  aria-describedby={invalid ? 'preview-note key-error' : 'preview-note'}
                  onChange={event => {
                    setHasKey(Boolean(event.currentTarget.value.trim()))
                    setPhase('idle')
                  }} />
                <button type="button" disabled={checking} onClick={() => setVisible(!visible)}
                  aria-label={visible ? 'Hide API key' : 'Show API key'}>
                  <svg viewBox="0 0 24 24" width="21" height="21" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" aria-hidden="true">
                    <path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12Z" />
                    <circle cx="12" cy="12" r="3" />
                    {visible && <path d="M3 3l18 18" />}
                  </svg>
                </button>
              </div>
              <div className="connection-samples">
                <button type="button" disabled={checking} onClick={() => fillSample(SAMPLE_KEY)}>Use sample key</button>
                <button type="button" disabled={checking} onClick={() => fillSample(FAILURE_KEY)}>Try a temporary error</button>
              </div>
            </div>
            {invalid && <p role="alert" id="key-error">Invalid sample key. Choose “Use sample key” and try again.</p>}
            {phase === 'unavailable' && <p role="alert">The sample service is temporarily unavailable. Retry with the same key.</p>}
            <button className="study-action" type="submit" disabled={checking || !hasKey} aria-busy={checking} aria-live="polite">
              {checking ? 'Checking…' : phase === 'unavailable' ? 'Retry' : 'Connect OpenAI'}
            </button>
          </form>
          <p className="connection-billing">Live API usage is billed to your OpenAI account.{' '}
            <a href="https://platform.openai.com/api-keys" target="_blank" rel="noopener noreferrer">OpenAI API keys<span className="sr-only"> (opens in a new tab)</span></a>
          </p>
        </>
      )}
    </div>
  )
}
