
import { defineConfig } from 'vitest/config'
import react from '@vitejs/plugin-react'

export default defineConfig({
  envDir: '..',
  server: { proxy: { '/api': { target: 'http://localhost:8080', changeOrigin: true } } },
  build: { outDir: '.build', assetsDir: 'static', emptyOutDir: true, sourcemap: true },
  plugins: [react()],
  test: {
    environment: 'jsdom',
    globals: true,
    setupFiles: ['./src/setupTests.ts'],
    clearMocks: true,
    coverage: {
      provider: 'v8',
      include: ['src/**/*.{ts,tsx}'],
      exclude: ['src/**/*.test.*', 'src/schema.d.ts', 'src/main.tsx', 'src/setupTests.ts', 'src/testing.tsx', 'src/env.d.ts'],
      thresholds: { statements: 90, lines: 90, functions: 80 },
    },
  },
})
