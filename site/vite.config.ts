import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// Relative base, so the built site works from any folder.
export default defineConfig({
  base: './',
  plugins: [react()],
  // Keep fonts as separate files. Small ones would otherwise be built into the CSS, so
  // everyone would download every piece of the Korean font.
  build: { assetsInlineLimit: (file) => (/\.woff2?$/.test(file) ? false : undefined) },
  server: { port: 5178, strictPort: true, host: '127.0.0.1' },
})
