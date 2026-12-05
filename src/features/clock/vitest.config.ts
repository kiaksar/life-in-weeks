import { defineConfig } from 'vitest/config'
export default defineConfig({ test: { include: ['src/features/clock/*.test.ts'], environment: 'jsdom' } })
