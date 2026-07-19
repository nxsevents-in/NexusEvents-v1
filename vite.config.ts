import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react-swc';
import path from 'path';

// https://vitejs.dev/config/
export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: {
      '@': path.resolve(__dirname, './src'),
    },
  },
  server: {
    host: true, // Listen on 0.0.0.0 so you can open the app on your phone (same Wi‑Fi)
    allowedHosts: true,
    proxy: {
      // Proxy API requests to Netlify Functions during development
      '/.netlify/functions/': {
        target: 'http://localhost:8888/.netlify/functions/',
        changeOrigin: true,
        rewrite: (path) => path.replace(/^\/.netlify\/functions/, ''),
      },
    },
  },
  build: {
    // Generate source maps for production bundles so Lighthouse can find them
    sourcemap: true,
  },
});
