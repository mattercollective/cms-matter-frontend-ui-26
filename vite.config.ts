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
  server: {
    port: 5173,              // or whatever you use
    host: 'localhost',
    proxy: {
      '/api2': {
        target: 'https://dev-cms-matter-781883759589.us-central1.run.app', // your backend
        changeOrigin: true,              // sets Host header to target
        rewrite: p => p.replace(/^\/api2/, ''),        // If your backend expects /api prefix, remove the rewrite line.
      },
    },
  },
})
