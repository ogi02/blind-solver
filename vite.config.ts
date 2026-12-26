import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { VitePWA } from 'vite-plugin-pwa'
import { loadEnv } from 'vite'
import { defineConfig } from 'vitest/config'
import { licenses, workerLicenses } from './scripts/licenses.ts'

// The account service. CI sets the real address and key (scripts/supabase.mjs); a local
// .env.local can too. Without them the app works, but logging in does not.
const ACCOUNT_SERVICE = { VITE_SUPABASE_URL: 'http://localhost:54321', VITE_SUPABASE_KEY: 'not-configured' }

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), 'VITE_')
  for (const [name, value] of Object.entries(ACCOUNT_SERVICE)) process.env[name] = env[name] || value
  return {
    plugins: [
      react(),
      tailwindcss(),
      licenses(),
      VitePWA({
        registerType: 'prompt',
        // Registered by src/pwa/useAppUpdate.ts.
        injectRegister: false,
        includeAssets: ['favicon.svg', 'apple-touch-icon.png'],
        manifest: {
          id: '/',
          name: 'Blind Learner',
          short_name: 'Blind Learner',
          description: "Learn and practise blindfolded Rubik's cube solving.",
          start_url: '/',
          scope: '/',
          display: 'standalone',
          background_color: '#0E1116',
          theme_color: '#0E1116',
          icons: [
            { src: '/icon-192.png', sizes: '192x192', type: 'image/png' },
            { src: '/icon-512.png', sizes: '512x512', type: 'image/png' },
            { src: '/icon-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
            { src: '/icon-monochrome-512.png', sizes: '512x512', type: 'image/png', purpose: 'monochrome' },
          ],
        },
        workbox: {
          globPatterns: ['**/*.{js,css,html,svg,png,woff2}', 'licenses.txt'],
          globIgnores: [
            'assets/404.html',
            // Parts of cubing.js for other puzzles, 5x5 and drawing, which the scrambler never loads.
            'assets/{twips,twips_wasm_bg,search-dynamic-sgs,search-dynamic-solve-{fto,kilominx,master_tetraminx},puzzles-dynamic,big-puzzle-orientation,puzzle-geometry}-*.js',
          ],
          navigateFallback: '/index.html',
          navigateFallbackDenylist: [/^\/licenses\.txt$/],
          cleanupOutdatedCaches: true,
        },
      }),
    ],
    // Lets the scramble worker load its parts when it needs them.
    worker: { format: 'es', plugins: () => [workerLicenses()] },
    test: {
      environment: 'jsdom',
      include: ['src/**/*.test.{ts,tsx}'],
      setupFiles: ['src/test/setup.ts'],
      // For the test that reads the colours.
      css: true,
    },
  }
})
