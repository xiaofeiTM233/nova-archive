import { fileURLToPath, URL } from 'node:url'

import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'
import { VitePWA } from 'vite-plugin-pwa'

import { MISANS_MIRRORS } from './src/core/fonts/mirrors.ts'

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
          '星塔旅人（Stella Sora）粉丝剧情阅读器与心链短信模拟器。软件不内置任何游戏数据，数据完全外置。',
        lang: 'zh-CN',
        dir: 'ltr',
        theme_color: '#0b0e1a',
        background_color: '#0b0e1a',
        display: 'standalone',
        start_url: '/',
        icons: [
          // 安装到桌面/首屏时用的图标仍是仓库自绘 SVG：Chrome 的可安装性要求至少一张
          // 144px+ 的图标，而 ennead 的 zs 素材只有 100×100；且本仓库不内置任何游戏图片，
          // 不能把素材文件落进 public/。浏览器标签页图标另走 index.html 的 ennead 直链。
          { src: '/icons/icon.svg', sizes: 'any', type: 'image/svg+xml', purpose: 'any' },
          { src: '/icons/icon-maskable.svg', sizes: 'any', type: 'image/svg+xml', purpose: 'maskable' },
        ],
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,svg,woff2}'],
        // 数据包完全外置，运行时按需缓存（远程源），预缓存只覆盖应用壳
        navigateFallbackDenylist: [/^\/api\//],
        // 素材图体积大，允许较大文件进运行时缓存（默认 2MB 上限会把贴图挡在外面）
        maximumFileSizeToCacheInBytes: 6 * 1024 * 1024,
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
          {
            // ennead 素材 PNG（线路图底图 / 节点卡 / 头像 / 表情贴纸）：
            // 素材内容几乎不变，但源站没配缓存头，每次访问都会重新下载。
            // 这里自行 CacheFirst 落到客户端，命中后不再请求网络。
            urlPattern: ({ request, url }) =>
              request.method === 'GET' &&
              (url.hostname === 'api.ennead.cc' || url.hostname.endsWith('.ennead.cc')) &&
              url.pathname.endsWith('.png'),
            handler: 'CacheFirst',
            options: {
              cacheName: 'nova-assets',
              expiration: { maxEntries: 512, maxAgeSeconds: 60 * 60 * 24 * 365 },
              // 跨域 no-cors 的 opaque 响应 status 为 0，需一并放行才能入库
              cacheableResponse: { statuses: [0, 200] },
            },
          },
          {
            // MiSans 网页字体（粗体族用）：CSS 与 56 个 woff2 分片都从 CDN 拉。
            // 上游已经给了 `immutable` 的一年缓存头，但那只覆盖 HTTP 缓存——
            // 断网 / 换镜像 / 用户清了 HTTP 缓存时还是会回落到系统字体，
            // 所以这里再用 CacheFirst 落到 Cache Storage，让 PWA 离线也能拿到字体。
            // 分片名里带内容哈希，URL 变了就是新资源，不会读到旧字形。
            //
            // ⚠️ 这里必须用 RegExp，不能写 `urlPattern: ({url}) => ...MISANS_MIRRORS...`：
            // vite-plugin-pwa 是把函数 `toString()` 后原样塞进 sw.js 的（见 dist/sw.js），
            // 函数体里引用的外层常量会变成自由变量，SW 里求值时直接 ReferenceError，
            // 整条规则静默失效。RegExp 会被序列化成字面量，不依赖任何作用域。
            urlPattern: new RegExp(
              `^https://(?:${MISANS_MIRRORS.map((m) => m.replaceAll('.', '\\.')).join('|')})/.*\\.(?:woff2|css)$`,
            ),
            handler: 'CacheFirst',
            options: {
              cacheName: 'nova-fonts',
              // 两档字重 × 56 分片 ≈ 112，留一倍余量给换镜像时的旧条目
              expiration: { maxEntries: 256, maxAgeSeconds: 60 * 60 * 24 * 365 },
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
