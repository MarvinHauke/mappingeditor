import { fileURLToPath, URL } from 'node:url'

import { defineConfig } from 'vitest/config'

// Tests cover the core only (plan 0001, Decision 8): plain TypeScript, run in Node.
export default defineConfig({
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url))
    }
  },
  test: {
    include: ['src/core/**/*.test.ts'],
    environment: 'node'
  }
})
