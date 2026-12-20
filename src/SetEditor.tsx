import { useEffect, useState, type FormEvent } from 'react'
import { Attachments } from './Attachments'
import { materials, type StudySet, type Attachment } from './materials'

type Props = {
  api: ReturnType<typeof materials>
  initial?: StudySet
  done: () => void
  mark: (dirty: boolean) => void
  locked: (busy: boolean) => void
}

export function SetEditor({ api, initial, done, locked, mark }: Props) {
  const [id, setId] = useState(initial?.id ?? '')
  const [title, setTitle] = useState(initial?.title ?? '')
  const [coverage, setCoverage] = useState(initial?.coverage_instructions ?? '')
  const [documents, setDocuments] = useState(initial?.documents ?? [])
  const [files, setFiles] = useState<Attachment[]>([])
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [progress, setProgress] = useState('')

  const dirty = files.length > 0 || title !== (initial?.title ?? '') ||
    coverage !== (initial?.coverage_instructions ?? '')
  useEffect(() => mark(dirty), [dirty, mark])

  async function run(action: () => Promise<void>) {
    setBusy(true)
    locked(true)
    setError('')
    try {
      await action()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Please try again.')
    } finally {
      setBusy(false)
      locked(false)
      setProgress('')
    }
  }

  function submit(event: FormEvent) {
    event.preventDefault()
    void run(async () => {
      const saved = await api.save(id, title.trim(), coverage.trim())
      setId(saved.id)
      // Remove only completed files so a retry resumes at the first failure.
      for (const file of files) {
        setProgress(file.file.name + ' · Starting…')
        const doc = await api.upload(saved.id, file, n => setProgress(file.file.name + ' · ' + n + '%'))
          .catch(reason => { throw new Error(file.file.name + ' — ' + reason.message) })
        setDocuments(previous => [...previous, doc])
        setFiles(previous => previous.filter(f => f.id !== file.id))
      }
      done()
    })
  }

  return (
    <form className="set-editor" onSubmit={submit}>
      <fieldset disabled={busy}>
        <div>
          <label htmlFor="title">Study set name</label>
          <input id="title" required maxLength={150} value={title} placeholder="American History — Midterm"
            onChange={e => setTitle(e.target.value)} />
        </div>
        <Attachments {...{files, documents, progress, busy}} onFiles={setFiles}
          download={doc => run(() => api.download(doc))}
          remove={doc => {
            if (confirm('Permanently remove ' + doc.original_filename + '?')) void run(async () => {
              await api.remove('documents/' + doc.id)
              setDocuments(documents.filter(d => d.id !== doc.id))
            })
          }} />
        <div>
          <label htmlFor="coverage">What would you like to cover? <small>(optional)</small></label>
          <textarea id="coverage" rows={3} maxLength={4000} value={coverage}
            placeholder="Chapters 3–5, focusing on the causes of the American Revolution"
            onChange={e => setCoverage(e.target.value)} />
        </div>
        {error && <p role="alert">{error}</p>}
        <button className="study-action" disabled={!title.trim() || !(files.length + documents.length)}>
          {busy ? 'Working…' : id ? 'Save changes' : 'Create study set'}
        </button>
        {id && <button type="button" onClick={() => {
          if (!dirty || confirm('Discard unsaved changes and selected files?')) done()
        }}>Back to library</button>}
      </fieldset>
    </form>
  )
}
