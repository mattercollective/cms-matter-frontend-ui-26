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
    rollupOptions: {
      output: {
        manualChunks(id) {
          // Vendor chunks for large libraries
          if (id.includes('node_modules')) {
            if (id.includes('react-router-dom') || id.includes('react-dom') || id.includes('react')) {
              return 'react-vendor';
            }
            if (id.includes('lucide-react')) {
              return 'ui-vendor';
            }
            // Other large dependencies
            return 'vendor';
          }
          
          // Separate large page components
          if (id.includes('/pages/Releases.')) {
            return 'releases';
          }
          if (id.includes('/pages/ContentLibrary.')) {
            return 'content-library';
          }
          if (id.includes('/pages/')) {
            return 'pages';
          }
        },
      },
    },
    // Increase chunk size warning limit to 1MB since we're now code splitting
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
