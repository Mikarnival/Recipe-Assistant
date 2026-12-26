import react from '@vitejs/plugin-react'
import { loadEnv } from 'vite'
import { defineConfig } from 'vitest/config'
import { VitePWA } from 'vite-plugin-pwa'

export default defineConfig(({ mode }) => {
  const { API_PROXY_TARGET } = loadEnv(mode, process.cwd(), 'API_')
  const proxy = {
    '/api': {
      target: API_PROXY_TARGET || 'http://127.0.0.1:8000',
      changeOrigin: true,
    },
  }

  return {
    plugins: [
      react(),
      VitePWA({
        strategies: 'generateSW',
        registerType: 'prompt',
        injectRegister: false,
        includeManifestIcons: false,
        manifest: {
          id: '/',
          name: 'Recipe Assistant',
          short_name: 'Recipes',
          start_url: '/',
          scope: '/',
          display: 'standalone',
          theme_color: '#f6f5ee',
          background_color: '#f6f5ee',
          icons: [
            { src: '/icons/recipe-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
            { src: '/icons/recipe-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
            { src: '/icons/recipe-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
          ],
        },
        workbox: {
          globPatterns: ['**/*.{html,js,css,jpg,png}'],
          // Only browser navigations to the frontend routes receive the app shell.
          navigateFallback: '/index.html',
          navigateFallbackAllowlist: [
            /^\/(?:\?|$)/, /^\/recipes\/[^/?]+(?:\/edit)?\/?(?:\?|$)/,
            /^\/(?:import|menus|shopping)\/?(?:\?|$)/,
          ],
          navigateFallbackDenylist: [/^\/api(?:[/?]|$)/],
          cleanupOutdatedCaches: true,
        },
      }),
    ],
    server: { host: '127.0.0.1', proxy },
    preview: { host: '127.0.0.1', proxy },
    test: { include: ['src/**/*.test.{ts,tsx}'], environment: 'jsdom', setupFiles: './src/test/setup.ts' },
  }
})
