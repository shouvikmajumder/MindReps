import { useEffect, useState } from 'react'
import { connectionRequest } from './api'

export function useConnection(userId: string) {
  const [connected, setConnected] = useState<boolean>()
  const [checking, setChecking] = useState(false)
  const [message, setMessage] = useState('')

  useEffect(() => {
    if (checking) return
    let active = true
    async function refresh() {
      try {
        const status = await connectionRequest(userId, 'GET')
        if (active) setConnected(status)
      } catch {
        if (active) {
          setConnected(undefined)
          setMessage('Unable to check connection. Refresh to retry or sign in again.')
        }
      }
    }
    if (connected === undefined && !message) void refresh()
    const interval = connected ? setInterval(refresh, 60000) : undefined
    return () => {
      active = false
      clearInterval(interval)
    }
  }, [checking, connected, message, userId])

  async function update(key?: string) {
    setChecking(true)
    setMessage('')
    try {
      setConnected(await connectionRequest(userId, key ? 'PUT' : 'DELETE', key))
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'Connection failed.')
    } finally {
      setChecking(false)
    }
  }

  return { connected, checking, message, update }
}
