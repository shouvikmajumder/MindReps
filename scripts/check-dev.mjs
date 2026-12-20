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
function legacyKey(role) {
  return 'test.' + Buffer.from(JSON.stringify({ role })).toString('base64url') + '.test'
}

for (const script of ['dev', 'dev:frontend']) {
  await fails(script, { VITE_SUPABASE_PUBLISHABLE_KEY: legacyKey('service_role') })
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

// Use a separate process group to reproduce terminal Ctrl+C without signaling this test.
const child = spawn('npm', ['run', 'dev'], {
  detached: true, stdio: 'inherit',
  env: { ...env, VITE_SUPABASE_PUBLISHABLE_KEY: legacyKey('anon') },
})
const closed = once(child, 'close')
try {
  for (let i = 0; i < 100 && child.exitCode === null; i++) {
    if (await status(health) === 200 && await status(library) === 401) break
    await delay(100)
  }
  assert.equal(await status(health), 200)
  assert.equal(await status(library), 401)
} finally {
  if (child.exitCode === null) process.kill(-child.pid, 'SIGINT')
  const timeout = setTimeout(() => child.kill('SIGKILL'), 10000)
  const [code, signal] = await closed
  clearTimeout(timeout)
  assert.ok(code === 0 || signal === 'SIGINT' || code === 130)
  for (let i = 0; i < 50 && (await status(health) || await status(library)); i++) {
    await delay(100)
  }
}
assert.equal(await status(health), 0)
assert.equal(await status(library), 0)
