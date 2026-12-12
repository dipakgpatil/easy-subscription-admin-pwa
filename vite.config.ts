import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// https://vite.dev/config/
// `vite --mode e2e` (see /.claude/launch.json) proxies /api to the backend
// running on this machine, so the local walk-through needs no CORS setup.
export default defineConfig(({ mode }) => ({
  plugins: [react()],
  server:
    mode === 'e2e'
      ? { proxy: { '/api': { target: 'http://127.0.0.1:8000', changeOrigin: true } } }
      : undefined,
}))
