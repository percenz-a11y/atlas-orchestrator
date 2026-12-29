import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';

// NOTE: the service worker (and therefore real offline support) only activates
// on a secure context — https:// or http://localhost. Opening dist/index.html
// directly via file:// will NOT register a service worker. Use `npm run preview`
// (serves on localhost) or deploy the built `dist/` folder to GitHub Pages (https).
export default defineConfig({
  base: './',
  plugins: [
    react(),
    VitePWA({
      // 'prompt' (not 'autoUpdate') so a waiting service worker is never
      // activated/reloaded automatically — src/offline/useOfflineReady.ts only
      // calls updateServiceWorker() when the user clicks the in-app "Update
      // available" banner. 'autoUpdate' would apply updates (and reload the
      // page) in the background regardless of that banner.
      registerType: 'prompt',
      injectRegister: 'auto',
      includeAssets: ['icons/icon-192.png', 'icons/icon-512.png', 'icons/maskable-512.png'],
      manifest: {
        name: 'Atlas Expense Tracker',
        short_name: 'Expenses',
        description: 'Offline-first, zero-cost personal expense and budget tracker.',
        start_url: '.',
        display: 'standalone',
        background_color: '#0b1220',
        theme_color: '#0b1220',
        icons: [
          { src: 'icons/icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icons/icon-512.png', sizes: '512x512', type: 'image/png' },
          { src: 'icons/maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,svg,png,ico,woff2}'],
        cleanupOutdatedCaches: true,
        clientsClaim: true,
        // Updates are applied only when the user explicitly confirms via the
        // in-app "Update available" banner, never silently mid-session.
        skipWaiting: false,
      },
      // Service worker is only built/registered for production builds, matching
      // the documented "build + preview, or deploy" serving story.
      devOptions: { enabled: false },
    }),
  ],
});
