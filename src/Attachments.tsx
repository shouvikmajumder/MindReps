import { useState } from 'react'
import { checkFiles, type Attachment, type DocumentInfo } from './materials'

type Props = {
  files: Attachment[]
  documents: DocumentInfo[]
  onFiles: (files: Attachment[]) => void
  remove: (doc: DocumentInfo) => void
  download: (doc: DocumentInfo) => void
  progress: string
  busy: boolean
}

function size(bytes: number) {
  return bytes < 1000000 ? Math.ceil(bytes / 1000) + ' KB' : (bytes / 1000000).toFixed(1) + ' MB'
}

export function Attachments({files, documents, onFiles, remove, download, progress, busy}: Props) {
  const [error, setError] = useState('')
  const [over, setOver] = useState(false)

  function add(list: FileList | null) {
    if (!list?.length || busy) return
    const selected = Array.from(list)
    const issue = checkFiles([...files.map(f => f.file), ...selected], documents.length,
      documents.reduce((sum, d) => sum + d.file_size, 0))
    setError(issue ?? '')
    if (!issue) onFiles([...files, ...selected.map(file => ({id: crypto.randomUUID(), file}))])
  }

  return (
    <div>
      <label className={'drop-zone' + (over ? ' over' : '')}
        onDragOver={e => { e.preventDefault(); setOver(true) }}
        onDragLeave={() => setOver(false)}
        onDrop={e => {
          e.preventDefault()
          setOver(false)
          add(e.dataTransfer.files)
        }}>
        <input type="file" multiple accept=".pdf,.docx,.pptx,.txt" disabled={busy}
          aria-label="Attach files" aria-describedby="limits"
          onChange={e => { add(e.target.files); e.target.value = '' }} />
        <svg width="30" height="30" viewBox="0 0 24 24" fill="none" stroke="currentColor"
          strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M12 16V3m-5 5 5-5 5 5M4 15v4a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-4"/>
        </svg>
        <span>Drop files here or <u>browse</u></span>
        <small id="limits">PDF, DOCX, PPTX, TXT · 25 MB each<br/>10 files · 100 MB total</small>
      </label>
      {error && <p role="alert">{error}</p>}
      {documents.map(doc => (
        <div className="file-row" key={doc.id}>
          <button type="button" disabled={doc.status !== 'ready'} onClick={() => download(doc)}>
            {doc.original_filename}
          </button>
          <small>{doc.status === 'ready' ? size(doc.file_size) : 'Incomplete'}</small>
          <button type="button" aria-label={'Remove ' + doc.original_filename}
            onClick={() => remove(doc)}>×</button>
        </div>
      ))}
      {files.map(({file, id}) => (
        <div className="file-row" key={id}>
          <span>{file.name}</span><small>{size(file.size)}</small>
          <button type="button" aria-label={'Remove ' + file.name}
            onClick={() => { setError(''); onFiles(files.filter(f => f.id !== id)) }}>×</button>
        </div>
      ))}
      <div role="status">{progress}</div>
    </div>
  )
}
