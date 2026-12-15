import { fileURLToPath, URL } from 'node:url'

import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'

// https://vitejs.dev/config/
export default defineConfig({
  // Relative, so one build works under any address (GitHub Pages, a sub-folder, preview).
  base: './',
  plugins: [
    vue(),
  ],
  // Dev only: `npm run dev` starts the documentation's own server too (package.json, `dev:docs`,
  // port 5175), and /documentation/ is passed on to it, its reload socket included (plan 0016
  // Decision 21). This expects the documentation's default base: no DOCS_BASE in the shell.
  server: {
    proxy: {
      '/documentation': { target: 'http://localhost:5175', ws: true },
    },
  },
  // The documentation's server prints into the same terminal: neither clears it.
  clearScreen: false,
  // Preview would take `server.proxy` over; it serves the built documentation itself.
  preview: { proxy: {} },
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url))
    }
  }
})
