import { fileURLToPath, URL } from 'node:url'

import { defineConfig } from 'vitest/config'

// Plain TypeScript, run in Node: the core (plan 0001, Decision 8) and the app's logic without Vue or
// DOM (plan 0005, Q41).
export default defineConfig({
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url))
    }
  },
  test: {
    include: ['src/**/*.test.ts'],
    environment: 'node'
  }
})
