import { fileURLToPath, URL } from 'node:url'

import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'
import { VitePWA } from 'vite-plugin-pwa'

// https://vite.dev/config/
export default defineConfig({
  plugins: [
    react(),
    tailwindcss(),
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['icons/icon.svg', 'icons/icon-maskable.svg'],
      manifest: {
        name: '星塔旅人 剧情档案',
        short_name: '星塔档案',
        description:
          '星塔旅人（Stella Sora）粉丝剧情阅读器与 Heartlink 短信模拟器。软件不内置任何游戏数据，数据完全外置。',
        lang: 'zh-CN',
        dir: 'ltr',
        theme_color: '#0b0e1a',
        background_color: '#0b0e1a',
        display: 'standalone',
        start_url: '/',
        icons: [
          { src: '/icons/icon.svg', sizes: 'any', type: 'image/svg+xml', purpose: 'any' },
          { src: '/icons/icon-maskable.svg', sizes: 'any', type: 'image/svg+xml', purpose: 'maskable' },
        ],
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,svg,woff2}'],
        // 数据包完全外置，运行时按需缓存（远程源），预缓存只覆盖应用壳
        navigateFallbackDenylist: [/^\/api\//],
        runtimeCaching: [
          {
            // 数据包 JSON（远程源跨域 + 本站静态）：先缓存后更新，断网可读已浏览内容
            urlPattern: ({ request, url }) => request.method === 'GET' && url.pathname.endsWith('.json'),
            handler: 'StaleWhileRevalidate',
            options: {
              cacheName: 'nova-data',
              expiration: { maxEntries: 128, maxAgeSeconds: 60 * 60 * 24 * 30 },
              cacheableResponse: { statuses: [0, 200] },
            },
          },
        ],
      },
    }),
  ],
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url)),
    },
  },
})
