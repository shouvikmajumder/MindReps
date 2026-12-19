import { useRef, useState, type FormEvent } from 'react'
import { useConnection } from './useConnection'
import './OpenAIConnection.css'

export function SessionConnection({ userId }: { userId: string }) {
  const { connected, checking, message, update } = useConnection(userId)
  const [visible, setVisible] = useState(false)
  const [hasKey, setHasKey] = useState(false)
  const input = useRef<HTMLInputElement>(null)

  function connect(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!input.current || checking || !hasKey) return
    const value = input.current.value.trim()
    input.current.value = ''
    setHasKey(false)
    setVisible(false)
    void update(value)
  }

  return (
    <details>
      <summary>OpenAI connection{connected ? ' · Connected' : ''}</summary>
      <div className="connection">
        <span className="connection-tag">Session only</span>
        <h2 aria-live="polite">{connected ? 'OpenAI connected' : 'Connect your OpenAI account'}</h2>
        {message && <p role="alert">{message}</p>}
        {connected === undefined ? (
          !message && <p role="status">Checking connection…</p>
        ) : (
          <>
            <p id="key-note">Your key stays in server memory for up to 8 hours and expires after 60 minutes of inactivity.</p>
            <form onSubmit={connect} autoComplete="off">
              <div>
                <label htmlFor="openai-key">OpenAI API key</label>
                <div className="study-password">
                  <input id="openai-key" ref={input} type={visible ? 'text' : 'password'}
                    placeholder="Enter your API key" autoComplete="off" autoCapitalize="none"
                    spellCheck={false} readOnly={checking}
                    aria-describedby="key-note"
                    onChange={event => {
                      setHasKey(Boolean(event.currentTarget.value.trim()))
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
              </div>
              <button className="study-action" type="submit" disabled={checking || !hasKey} aria-busy={checking} aria-live="polite">
                {checking ? 'Updating…' : connected ? 'Replace key' : 'Connect OpenAI'}
              </button>
            </form>
            {connected && (
              <button className="study-action" disabled={checking} onClick={() => void update()}>
                Disconnect
              </button>
            )}
            <p className="connection-billing">Live API usage is billed to your OpenAI account.{' '}
              <a href="https://platform.openai.com/api-keys" target="_blank" rel="noopener noreferrer">OpenAI API keys<span className="sr-only"> (opens in a new tab)</span></a>
            </p>
          </>
        )}
      </div>
    </details>
  )
}
