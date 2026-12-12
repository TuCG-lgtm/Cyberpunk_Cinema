import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: {
    // own port, so it doesn't clash with other projects on Vite's default 5173
    port: 5180,
    strictPort: true, // fail loudly instead of silently moving to another port
    proxy: {
      // forward API calls to the Express backend during development
      '/api': 'http://localhost:4000',
    },
  },
})
