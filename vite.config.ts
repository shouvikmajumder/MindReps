import { defineConfig } from 'vitest/config'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { project } from './scripts/project.mjs'

export default defineConfig(({ mode }) => {
  // Check browser settings even when Vite runs without the combined launcher.
  project(mode)
  return {
    plugins: [react(), tailwindcss()],
    server: {
      host: 'localhost', port: 5173, strictPort: true,
      proxy: { '/api': 'http://127.0.0.1:8000' },
    },
    test: { environment: 'jsdom' },
  }
})
