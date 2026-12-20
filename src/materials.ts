import { supabase } from './supabase'

export type DocumentInfo = {
  id: string
  original_filename: string
  file_size: number
  status: 'ready' | 'uploading' | 'failed'
}

export type StudySet = {
  id: string
  title: string
  coverage_instructions: string
  documents: DocumentInfo[]
}

export type Attachment = { id: string, file: File }

export function checkFiles(files: File[], count: number, bytes: number) {
  if (files.length + count > 10) return 'Choose up to 10 files per set.'
  for (const file of files) {
    if (!/\.(pdf|pptx|docx|txt)$/i.test(file.name)) return 'Choose PDF, DOCX, PPTX or TXT files.'
    if (!file.size || file.size > 25_000_000) return 'Each file must be nonempty and at most 25 MB.'
    bytes += file.size
  }
  if (bytes > 100_000_000) return 'Choose up to 100 MB per set.'
}

export function materials(userId: string) {
  async function headers() {
    const session = (await supabase?.auth.getSession())?.data.session
    if (!session || session.user.id !== userId) throw new Error('Please sign in again.')
    return { Authorization: 'Bearer ' + session.access_token }
  }

  async function request(path: string, method = 'GET', body?: object) {
    const response = await fetch('/api/v1/' + path, {
      method, headers: { ...await headers(), 'Content-Type': 'application/json' },
      body: JSON.stringify(body), redirect: 'error', cache: 'no-store',
    })
    if (!response.ok) throw new Error('Could not access study materials. Please retry.')
    return response
  }

  return {
    async list(): Promise<StudySet[]> {
      return (await request('study-sets')).json()
    },
    async save(id: string, title: string, coverage_instructions: string): Promise<StudySet> {
      return (await request(id ? 'study-sets/' + id : 'study-sets', id ? 'PATCH' : 'POST',
        { title, coverage_instructions })).json()
    },
    remove: (path: string) => request(path, 'DELETE'),
    async download(doc: DocumentInfo) {
      const data = await (await request('documents/' + doc.id + '/download')).blob()
      const link = document.createElement('a')
      link.href = URL.createObjectURL(data)
      link.download = doc.original_filename
      link.click()
      setTimeout(() => URL.revokeObjectURL(link.href), 60000)
    },
    async upload(setId: string, attachment: Attachment, progress: (value: number) => void) {
      const auth = await headers()
      // XHR exposes upload progress while the browser sends the multipart body.
      return new Promise<DocumentInfo>((resolve, reject) => {
        const xhr = new XMLHttpRequest()
        xhr.open('POST', '/api/v1/study-sets/' + setId + '/documents?upload_id=' + attachment.id)
        xhr.setRequestHeader('Authorization', auth.Authorization)
        xhr.responseType = 'json'
        xhr.timeout = 120000
        xhr.upload.onprogress = e => {
          if (e.lengthComputable) progress(Math.floor(e.loaded * 100 / e.total))
        }
        xhr.onload = () => {
          if (xhr.status === 201 && xhr.response?.id) resolve(xhr.response)
          else reject(new Error(xhr.response?.detail || 'Upload failed. Try again.'))
        }
        xhr.onerror = xhr.ontimeout = () => reject(new Error('Upload interrupted. Try again.'))
        const data = new FormData()
        data.append('file', attachment.file)
        xhr.send(data)
      })
    },
  }
}
