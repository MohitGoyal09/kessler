import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

// The FastAPI server serves the built app from app/static, so judges only need Python to run it.
export default defineConfig({
  plugins: [react(), tailwindcss()],
  base: '/static/',
  build: { outDir: '../app/static', emptyOutDir: true, chunkSizeWarningLimit: 900 },
  server: { proxy: { '/api': 'http://localhost:8766', '/mcp': 'http://localhost:8766' } },
})
