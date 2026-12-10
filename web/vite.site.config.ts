import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import path from 'node:path'

// The standalone landing page: a static site in ../site, deployable to any static host (Vercel, GitHub Pages).
export default defineConfig({
  plugins: [react(), tailwindcss()],
  resolve: { alias: { '@': path.resolve(__dirname, './src') } },
  base: './',
  build: { outDir: '../site', emptyOutDir: true, chunkSizeWarningLimit: 1200, rollupOptions: { input: path.resolve(__dirname, 'site.html') } },
})
