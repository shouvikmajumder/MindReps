import { spawn } from 'node:child_process'
import { existsSync } from 'node:fs'
import { project } from './project.mjs'

const python = process.platform === 'win32'
  ? 'backend/.venv/Scripts/python.exe'
  : 'backend/.venv/bin/python'
if (!existsSync(python)) {
  console.error('Missing backend/.venv. Follow the Python setup in README.md.')
  process.exit(1)
}

const settings = project('development')
if (!settings.SUPABASE_URL || !settings.SUPABASE_PUBLISHABLE_KEY) {
  console.warn('Supabase settings missing. Configure both values from .env.example to sign in.')
}

const children = new Set()
let stopping = false
function stop(code) {
  if (stopping) return
  stopping = true
  process.exitCode = code
  for (const child of children) child.kill('SIGTERM')
}
process.on('SIGINT', () => stop(0))
process.on('SIGTERM', () => stop(0))

function start(command, args, env) {
  const child = spawn(command, args, { stdio: 'inherit', env })
  children.add(child)
  child.on('error', error => {
    console.error('Failed to run', command, error.code)
    stop(1)
  })
  child.on('close', code => {
    children.delete(child)
    if (!stopping) stop(code || 1)
  })
}

start(python, ['-m', 'uvicorn', 'main:app', '--app-dir', 'backend',
  '--host', '127.0.0.1', '--port', '8000', '--workers', '1'], {
  ...process.env,
  ...settings,
})

if (!process.argv.includes('--backend-only')) {
  start(process.execPath, ['node_modules/vite/bin/vite.js'], process.env)
}
