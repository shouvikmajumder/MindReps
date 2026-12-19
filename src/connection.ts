export const SAMPLE_KEY = 'demo-mindreps'
export const FAILURE_KEY = 'demo-retry'

export interface ConnectionService {
  getStatus(): boolean
  connect(key: string): Promise<'connected' | 'invalid' | 'unavailable'>
  disconnect(): void
}

// Each mounted dashboard owns its preview. Only the outcome survives a check.
export function createPreviewConnection(): ConnectionService {
  let connected = false
  let retryPending = false

  return {
    getStatus: () => connected,
    async connect(key) {
      const sample = key.trim()
      if (sample !== SAMPLE_KEY && sample !== FAILURE_KEY) {
        retryPending = false
        return 'invalid'
      }
      await new Promise(resolve => setTimeout(resolve, 600))
      if (sample === FAILURE_KEY && !retryPending) {
        retryPending = true
        return 'unavailable'
      }
      retryPending = false
      connected = true
      return 'connected'
    },
    disconnect() {
      connected = false
      retryPending = false
    },
  }
}
