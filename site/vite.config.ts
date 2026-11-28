import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// Relative base, so the built site works from any folder.
export default defineConfig({
  base: './',
  plugins: [react()],
  server: { port: 5178, strictPort: true, host: '127.0.0.1' },
})
