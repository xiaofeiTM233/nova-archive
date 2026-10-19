import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter } from 'react-router-dom'

import { ErrorBoundary } from '@/app/ErrorBoundary'
import { AppShell } from '@/app/AppShell'
import { FontAutoLoader } from '@/app/FontAutoLoader'
import { AppProviders } from '@/app/providers'
import { AppRoutes } from '@/app/routes'
import { SourceAutoLoader } from '@/app/SourceAutoLoader'
import { registerSW } from 'virtual:pwa-register'
import './index.css'

// ⚠️ 必须**调用** registerSW，光 `import 'virtual:pwa-register'` 是空引用，
// 会被 tree-shaking 整段删掉，Service Worker 永远不注册（曾在这项目上真发生过：
// dist/ 里生成了 sw.js，但浏览器 getRegistrations() 一直是空的，
// 于是所有运行时缓存——素材 PNG、数据包 JSON、MiSans 字体——都没生效）。
// `registerType: 'autoUpdate'` 下它自己会在发现新版本时刷新页面，这里不用管返回值。
registerSW({ immediate: true })

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <AppProviders>
      <ErrorBoundary>
      <BrowserRouter>
        <AppShell>
          <AppRoutes />
        </AppShell>
        <SourceAutoLoader />
        <FontAutoLoader />
      </BrowserRouter>
      </ErrorBoundary>
    </AppProviders>
  </StrictMode>,
)

