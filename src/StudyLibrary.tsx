import { useEffect, useMemo, useState } from 'react'
import { materials, type StudySet } from './materials'
import { SetEditor } from './SetEditor'
import './library.css'

export function StudyLibrary({ userId }: { userId: string }) {
  const api = useMemo(() => materials(userId), [userId])
  const [sets, setSets] = useState<StudySet[]>()
  const [current, select] = useState<StudySet>()
  const [version, refresh] = useState(0)
  const [dirty, mark] = useState(false)
  const [busy, lock] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    let active = true
    setError('')
    api.list().then(result => {
      if (active) setSets(result)
    }).catch(() => {
      if (active) setError('Could not load study sets.')
    })
    return () => { active = false }
  }, [api, version])

  function reset() {
    mark(false)
    select(undefined)
    setSets(undefined)
    refresh(v => v + 1)
  }

  function discard() {
    return !dirty || confirm('Discard unsaved changes and selected files?')
  }

  async function remove(set: StudySet) {
    if (!confirm('Delete “' + set.title + '” and all its files?')) return
    lock(true)
    try {
      await api.remove('study-sets/' + set.id)
      setSets(sets?.filter(s => s.id !== set.id))
      if (set.id === current?.id) reset()
    } catch {
      setError('Could not delete this set.')
    } finally {
      lock(false)
    }
  }

  return (
    <div className="library">
      <section>
        <h1>{current ? 'Edit study set' : 'What are we studying today?'}</h1>
        <SetEditor key={current?.id ?? version} api={api} initial={current} done={reset} locked={lock} mark={mark} />
      </section>
      <aside>
        <h2>My study sets</h2>
        {error ? <p role="alert">{error} <button onClick={() => { if (discard()) reset() }}>Retry</button></p>
          : !sets ? <p role="status">Loading…</p>
          : !sets.length ? <p>Your private study sets will appear here.</p>
          : sets.map(set => (
            <div className="set-row" key={set.id}>
              <button disabled={busy || set === current} onClick={() => {
                if (!discard()) return
                mark(false)
                select(set)
                requestAnimationFrame(() => document.getElementById('title')?.focus())
              }}>
                <strong>{set.title}</strong>
                <small>{set.documents.length} {set.documents.length === 1 ? 'file' : 'files'}</small>
              </button>
              <button disabled={busy} aria-label={'Delete ' + set.title}
                onClick={() => remove(set)}>Delete</button>
            </div>
          ))}
      </aside>
    </div>
  )
}
