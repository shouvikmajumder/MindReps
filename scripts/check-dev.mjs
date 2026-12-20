// Run with both development ports free. Only exercise unauthenticated endpoints.
import assert from 'node:assert/strict'
import { spawn } from 'node:child_process'
import { once } from 'node:events'
import { createServer } from 'node:net'
import { setTimeout as delay } from 'node:timers/promises'

const health = 'http://127.0.0.1:8000/health'
const library = 'http://localhost:5173/api/v1/study-sets'
const status = url => fetch(url, { signal: AbortSignal.timeout(1000) })
  .then(response => response.status, () => 0)
const env = { ...process.env, VITE_SUPABASE_URL: '', VITE_SUPABASE_PUBLISHABLE_KEY: '' }

async function fails(script, overrides = {}) {
  const child = spawn('npm', ['run', script], {
    env: { ...env, ...overrides }, timeout: 10000, stdio: 'ignore',
  })
  const [code] = await once(child, 'close')
  assert.ok(code > 0, script + ' should reject invalid startup')
}

assert.equal(await status(health), 0, 'Stop FastAPI before testing')
assert.equal(await status(library), 0, 'Stop Vite before testing')
for (const script of ['dev', 'dev:frontend']) {
  await fails(script, { VITE_SUPABASE_PUBLISHABLE_KEY: 'sb_secret_test' })
}
for (const [host, port, other] of [['localhost', 5173, health], ['127.0.0.1', 8000, library]]) {
  const listener = createServer(socket => socket.destroy()).listen(port, host)
  await once(listener, 'listening')
  try {
    await fails('dev')
    assert.ok(listener.listening)
    assert.equal(await status(other), 0)
  } finally {
    listener.close()
  }
}

const child = spawn(process.execPath, ['scripts/dev.mjs'], { env, stdio: 'inherit' })
const closed = once(child, 'close')
try {
  for (let i = 0; i < 100 && child.exitCode === null; i++) {
    if (await status(health) === 200 && await status(library) === 401) break
    await delay(100)
  }
  assert.equal(await status(health), 200)
  assert.equal(await status(library), 401)
} finally {
  child.kill('SIGINT')
  const timeout = setTimeout(() => child.kill('SIGKILL'), 10000)
  const [code] = await closed
  clearTimeout(timeout)
  assert.equal(code, 0)
}
assert.equal(await status(health), 0)
assert.equal(await status(library), 0)
