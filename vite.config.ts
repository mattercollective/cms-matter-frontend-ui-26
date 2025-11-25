import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  resolve: {
      alias: {
          '@': '/src', // This maps '@' to the 'src' directory
      },
  },
  build: {
    chunkSizeWarningLimit: 1000,
  },
  server: {
    port: 5173,              // or whatever you use
    host: 'localhost',
    proxy: {
      '/api': {
        target: 'https://dev-cms-matter-781883759589.us-central1.run.app', // your backend
        changeOrigin: true,              // sets Host header to target
        // If your backend expects the /api prefix, remove the rewrite. If it expects root, uncomment the next line.
        rewrite: p => p.replace(/^\/api/, ''),
      },
    },
  },
})
